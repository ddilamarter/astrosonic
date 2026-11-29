/**
 * Chunk A flush / release lifecycle: an in-flight render parks queued regen flushes (no per-frame RAF re-queue)
 * and resumes them once. A DRY/WET (mix) debounce is committed on its own module's gesture release only.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useAppStore } from '../../store/useAppStore.js';
import { SynthEngine } from '../../dsp/synth-engine.js';
import * as irModule from '../../dsp/ir-engine.js';
import { useSynthEngine } from '../../hooks/useSynthEngine.js';
import { beginParamGesture, endParamGesture } from '../../utils/paramGesture.js';

const settle = async () => {
  for (let i = 0; i < 6; i += 1) await new Promise((r) => setTimeout(r, 0));
};
const settleMix = () => new Promise((r) => setTimeout(r, 160));

describe('Chunk A: regen flush coalescing and mix release', () => {
  let originalTracks;
  let regenerated;
  let rafSpy;
  let regenSpy;
  let spies;
  let id;
  let unmount = null;

  beforeEach(() => {
    originalTracks = useAppStore.getState().tracks;
    regenerated = [];
    rafSpy = vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((cb) => setTimeout(() => cb(0), 0));
    regenSpy = vi.spyOn(SynthEngine.prototype, 'regenerateTrackBuffer').mockImplementation(async (track) => { regenerated.push(track.id); });
    spies = [
      vi.spyOn(irModule, 'getSharedIREngine').mockReturnValue({}),
      vi.spyOn(SynthEngine.prototype, 'initAudioContext').mockImplementation(() => {}),
      vi.spyOn(SynthEngine.prototype, 'generateCosmicData').mockResolvedValue(undefined),
      vi.spyOn(SynthEngine.prototype, 'start').mockImplementation(() => {}),
      vi.spyOn(SynthEngine.prototype, 'syncMixer').mockImplementation(() => {}),
      vi.spyOn(SynthEngine.prototype, 'syncLiveShaperState').mockImplementation(() => {}),
      vi.spyOn(SynthEngine.prototype, 'updateLiveParam').mockImplementation(() => true),
    ];
  });

  afterEach(() => {
    unmount?.();
    unmount = null;
    endParamGesture('pitch');
    endParamGesture('overdrive');
    rafSpy.mockRestore();
    regenSpy.mockRestore();
    spies.forEach((s) => s.mockRestore());
    useAppStore.setState({ tracks: originalTracks, rackBypassed: false });
  });

  const mount = async () => {
    const base = originalTracks[0];
    id = base.id;
    useAppStore.setState({
      rackBypassed: false,
      tracks: [{
        ...base,
        mappingModules: {
          ...base.mappingModules,
          pitch: { enabled: true, coarse: 0, fine: 0, snap: 0, register: 0, depth: 50, glide: 0, glideMode: 'glide', mix: 100, soundShaper: null },
          overdrive: { enabled: true, mode: 'octal', driveMin: 15, driveMax: 85, tone: 800, warmth: 5, mix: 50, soundShaper: null },
          delay: { enabled: true, time: 0.25, feedback: 30, mix: 30 },
        },
      }],
    });
    ({ unmount } = renderHook(() => useSynthEngine()));
    await settle();
    regenerated.length = 0;
    regenSpy.mockClear();
  };
  const upd = (mod, key, val) => useAppStore.getState().updateTrackModule(id, mod, key, val);

  it('an in-flight render parks queued flushes: no per-frame RAF spin, one kicked regen afterwards', async () => {
    await mount();
    let openGate;
    const gate = new Promise((r) => { openGate = r; });
    regenSpy.mockImplementationOnce(async (track) => { await gate; regenerated.push(track.id); });
    upd('pitch', 'depth', 70);
    await settle();
    expect(regenSpy).toHaveBeenCalledTimes(1);
    rafSpy.mockClear();
    upd('pitch', 'depth', 80);
    upd('pitch', 'depth', 90);
    for (let i = 0; i < 12; i += 1) await new Promise((r) => setTimeout(r, 0));
    expect(rafSpy.mock.calls.length).toBeLessThanOrEqual(2);
    expect(regenSpy).toHaveBeenCalledTimes(1);
    openGate();
    await settle();
    await settle();
    expect(regenSpy).toHaveBeenCalledTimes(2);
    expect(regenerated).toEqual([id, id]);
  });

  it('overdrive DRY/WET released mid-debounce commits immediately, not after the 120 ms window', async () => {
    await mount();
    beginParamGesture('overdrive');
    upd('overdrive', 'mix', 30);
    await settle();
    expect(regenerated).toEqual([]);
    endParamGesture('overdrive');
    await settle();
    expect(regenerated).toEqual([id]);
    await settleMix();
    expect(regenerated).toEqual([id]);
  });

  it('releasing one module gesture does not flush another module pending mix debounce', async () => {
    await mount();
    beginParamGesture('pitch');
    upd('overdrive', 'mix', 30);
    // Synchronous check: the pitch release must not touch the overdrive debounce (no macrotask can run it yet).
    endParamGesture('pitch');
    expect(regenerated).toEqual([]);
    await settle();
    expect(regenerated).toEqual([]);
    await settleMix();
    expect(regenerated).toEqual([id]);
  });
});
