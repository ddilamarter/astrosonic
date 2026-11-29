/**
 * Chunk 3 drag / settle lifecycle: 02 PITCH and 09 RHYTHM (density) drawer faders plus Sound Shaper patches.
 * Offline PCM regen is deferred while the module gesture is held and committed once on release.
 * Discrete edits regenerate immediately.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useAppStore, createSoundShaper } from '../../store/useAppStore.js';
import { SynthEngine } from '../../dsp/synth-engine.js';
import * as irModule from '../../dsp/ir-engine.js';
import { useSynthEngine } from '../../hooks/useSynthEngine.js';
import { beginParamGesture, endParamGesture, isParamGestureActive } from '../../utils/paramGesture.js';

const settle = async () => {
  for (let i = 0; i < 6; i += 1) await new Promise((r) => setTimeout(r, 0));
};

describe('Chunk 3: Pitch / Rhythm / Sound Shaper drag / settle lifecycle', () => {
  let originalTracks;
  let regenerated;
  let spies;
  let id;
  let unmount = null;

  beforeEach(() => {
    originalTracks = useAppStore.getState().tracks;
    regenerated = [];
    spies = [
      vi.spyOn(irModule, 'getSharedIREngine').mockReturnValue({}),
      vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((cb) => setTimeout(() => cb(0), 0)),
      vi.spyOn(SynthEngine.prototype, 'initAudioContext').mockImplementation(() => {}),
      vi.spyOn(SynthEngine.prototype, 'generateCosmicData').mockResolvedValue(undefined),
      vi.spyOn(SynthEngine.prototype, 'regenerateTrackBuffer').mockImplementation(async (track) => { regenerated.push(track.id); }),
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
    endParamGesture('density');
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
          density: { enabled: true, rate: 4, subdivision: '1/16', depth: 75, grid: 8, gate: 50, thresh: 20, mix: 100, soundShaper: null },
        },
      }],
    });
    ({ unmount } = renderHook(() => useSynthEngine()));
    await settle();
    regenerated.length = 0;
  };
  const upd = (mod, key, val) => useAppStore.getState().updateTrackModule(id, mod, key, val);

  it('pitch depth / glide drag defers PCM regen, then exactly one regen on release', async () => {
    await mount();
    beginParamGesture('pitch');
    expect(isParamGestureActive('pitch')).toBe(true);
    upd('pitch', 'depth', 70);
    upd('pitch', 'glide', 60);
    await settle();
    expect(regenerated).toEqual([]);
    endParamGesture('pitch');
    await settle();
    expect(regenerated).toEqual([id]);
  });

  it('rhythm (density) gate / thresh drag defers PCM regen, then exactly one regen on release', async () => {
    await mount();
    beginParamGesture('density');
    upd('density', 'gate', 80);
    upd('density', 'thresh', 40);
    await settle();
    expect(regenerated).toEqual([]);
    endParamGesture('density');
    await settle();
    expect(regenerated).toEqual([id]);
  });

  it('Sound Shaper patch on pitch defers during the gesture and commits once on release', async () => {
    await mount();
    beginParamGesture('pitch');
    upd('pitch', 'soundShaper', { ...createSoundShaper(), depth: 0.5 });
    upd('pitch', 'soundShaper', { ...createSoundShaper(), depth: 0.6 });
    await settle();
    expect(regenerated).toEqual([]);
    endParamGesture('pitch');
    await settle();
    expect(regenerated).toEqual([id]);
  });

  it('discrete pitch change mid-gesture regenerates immediately and release adds no second regen', async () => {
    await mount();
    beginParamGesture('pitch');
    upd('pitch', 'glideMode', 'step');
    await settle();
    expect(regenerated).toEqual([id]);
    endParamGesture('pitch');
    await settle();
    expect(regenerated).toEqual([id]);
  });

  it('pitch edit outside a gesture regenerates immediately (baseline unchanged)', async () => {
    await mount();
    upd('pitch', 'depth', 55);
    await settle();
    expect(regenerated).toEqual([id]);
  });
});
