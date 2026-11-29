/**
 * Chunk 3 C2 DRY/WET (mix) lifecycle: while the module gesture is held the live tap streams every tick and the
 * offline regen is deferred; release commits exactly one regen. 10 DELAY DRY/WET stays live-only.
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
// Mix regens are trailing-debounced (MIX_REGEN_DEBOUNCE_MS = 120); wait past the window.
const settleMix = () => new Promise((r) => setTimeout(r, 160));

describe('Chunk 3: C2 DRY/WET gesture deferral and release commit', () => {
  let originalTracks;
  let regenerated;
  let live;
  let spies;
  let id;
  let unmount = null;

  beforeEach(() => {
    originalTracks = useAppStore.getState().tracks;
    regenerated = [];
    live = [];
    spies = [
      vi.spyOn(irModule, 'getSharedIREngine').mockReturnValue({}),
      vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((cb) => setTimeout(() => cb(0), 0)),
      vi.spyOn(SynthEngine.prototype, 'initAudioContext').mockImplementation(() => {}),
      vi.spyOn(SynthEngine.prototype, 'generateCosmicData').mockResolvedValue(undefined),
      vi.spyOn(SynthEngine.prototype, 'regenerateTrackBuffer').mockImplementation(async (track) => { regenerated.push(track.id); }),
      vi.spyOn(SynthEngine.prototype, 'start').mockImplementation(() => {}),
      vi.spyOn(SynthEngine.prototype, 'syncMixer').mockImplementation(() => {}),
      vi.spyOn(SynthEngine.prototype, 'syncLiveShaperState').mockImplementation(() => {}),
      vi.spyOn(SynthEngine.prototype, 'updateLiveDelay').mockImplementation((tid, next) => {
        live.push({ id: tid, mod: 'delay', key: 'mix', val: next.mix });
      }),
      vi.spyOn(SynthEngine.prototype, 'updateLiveParam').mockImplementation((tid, mod, key, val) => {
        live.push({ id: tid, mod, key, val });
        return true;
      }),
    ];
  });

  afterEach(() => {
    unmount?.();
    unmount = null;
    endParamGesture('pitch');
    endParamGesture('overdrive');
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
    live.length = 0;
  };
  const upd = (mod, key, val) => useAppStore.getState().updateTrackModule(id, mod, key, val);

  it('overdrive DRY/WET drag: live tap streams per tick, offline regen deferred until release', async () => {
    await mount();
    beginParamGesture('overdrive');
    upd('overdrive', 'mix', 30);
    upd('overdrive', 'mix', 25);
    expect(live).toEqual(expect.arrayContaining([
      { id, mod: 'overdrive', key: 'mix', val: 30 },
      { id, mod: 'overdrive', key: 'mix', val: 25 },
    ]));
    await settleMix();
    expect(regenerated).toEqual([]);
    endParamGesture('overdrive');
    await settle();
    expect(regenerated).toEqual([id]);
    await settleMix();
    expect(regenerated).toEqual([id]);
  });

  it('pitch DRY/WET drag regenerates nothing mid-drag and exactly once after release', async () => {
    await mount();
    beginParamGesture('pitch');
    upd('pitch', 'mix', 60);
    await settleMix();
    expect(regenerated).toEqual([]);
    endParamGesture('pitch');
    await settle();
    expect(regenerated).toEqual([id]);
  });

  it('DRY/WET edit outside a gesture still regenerates after the trailing debounce (baseline)', async () => {
    await mount();
    upd('pitch', 'mix', 40);
    await settleMix();
    expect(regenerated).toEqual([id]);
  });

  it('10 DELAY DRY/WET stays live-only: live tap updates and no offline regen', async () => {
    await mount();
    upd('delay', 'mix', 55);
    await settleMix();
    expect(live).toContainEqual({ id, mod: 'delay', key: 'mix', val: 55 });
    expect(regenerated).toEqual([]);
  });
});
