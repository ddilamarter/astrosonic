/**
 * Chunk 1 drag / settle lifecycle (05 FILTER + 08 PAN): live forwarding while a gesture is active,
 * PCM rebuild deferred until release, exactly one settled regen on release. Discrete keys regen immediately.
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

describe('Chunk 1: Filter + Stereo Field drag / settle lifecycle', () => {
  let originalTracks;
  let regenerated;
  let live;
  let spies;
  let id;
  let pendingFrames;

  beforeEach(() => {
    originalTracks = useAppStore.getState().tracks;
    regenerated = [];
    live = [];
    pendingFrames = new Set();
    spies = [
      vi.spyOn(irModule, 'getSharedIREngine').mockReturnValue({}),
      vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((cb) => {
        const handle = setTimeout(() => { pendingFrames.delete(handle); cb(0); }, 0);
        pendingFrames.add(handle);
        return handle;
      }),
      vi.spyOn(SynthEngine.prototype, 'initAudioContext').mockImplementation(() => {}),
      vi.spyOn(SynthEngine.prototype, 'generateCosmicData').mockResolvedValue(undefined),
      vi.spyOn(SynthEngine.prototype, 'regenerateTrackBuffer').mockImplementation(async (track) => { regenerated.push(track.id); }),
      vi.spyOn(SynthEngine.prototype, 'start').mockImplementation(() => {}),
      vi.spyOn(SynthEngine.prototype, 'syncMixer').mockImplementation(() => {}),
      vi.spyOn(SynthEngine.prototype, 'updateLiveParam').mockImplementation((tid, mod, key, val) => {
        live.push({ id: tid, mod, key, val });
        return true;
      }),
    ];
  });

  afterEach(async () => {
    endParamGesture('filter');
    endParamGesture('pan');
    // Drain pending mocked rAF callbacks (useSynthEngine's regen frame) while the spies are still installed, so no
    // callback can fire after initAudioContext / generateCosmicData are restored.
    await settle();
    for (const handle of pendingFrames) clearTimeout(handle);
    pendingFrames.clear();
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
          filter: { enabled: true, cutoff: 2500, cutoffHigh: 3400, resonance: 1.5, mode: 'lowpass', pipSnap: false, mix: 100 },
          pan: { enabled: true, panLeft: -50, panRight: 50, mode: 'data', mix: 100 },
        },
      }],
    });
    renderHook(() => useSynthEngine());
    await settle();
    regenerated.length = 0;
    live.length = 0;
  };
  const upd = (mod, key, val) => useAppStore.getState().updateTrackModule(id, mod, key, val);

  it('filter drag: cutoff / cutoffHigh / resonance go live with no PCM rebuild, then exactly one regen on release', async () => {
    await mount();
    beginParamGesture('filter');
    upd('filter', 'cutoff', 1200);
    upd('filter', 'cutoffHigh', 4200);
    upd('filter', 'resonance', 6);
    await settle();
    expect(live).toEqual(expect.arrayContaining([
      { id, mod: 'filter', key: 'cutoff', val: 1200 },
      { id, mod: 'filter', key: 'cutoffHigh', val: 4200 },
      { id, mod: 'filter', key: 'resonance', val: 6 },
    ]));
    expect(regenerated).toEqual([]);
    endParamGesture('filter');
    await settle();
    expect(regenerated).toEqual([id]);
  });

  it('filter discrete toggle (mode) regenerates immediately mid-gesture and release adds no second regen', async () => {
    await mount();
    beginParamGesture('filter');
    upd('filter', 'mode', 'bandpass');
    await settle();
    expect(regenerated).toEqual([id]);
    endParamGesture('filter');
    await settle();
    expect(regenerated).toEqual([id]);
  });

  it('filter edit outside a gesture regenerates immediately (baseline unchanged)', async () => {
    await mount();
    upd('filter', 'cutoff', 1500);
    await settle();
    expect(regenerated).toEqual([id]);
  });

  it('stereo drag: LEFT/RIGHT forward panCenter live with no PCM rebuild, then one regen on release', async () => {
    await mount();
    beginParamGesture('pan');
    upd('pan', 'panLeft', -80);
    upd('pan', 'panRight', 60);
    await settle();
    expect(live).toContainEqual({ id, mod: 'pan', key: 'panCenter', val: -15 });
    expect(live).toContainEqual({ id, mod: 'pan', key: 'panCenter', val: -10 });
    expect(regenerated).toEqual([]);
    endParamGesture('pan');
    await settle();
    expect(regenerated).toEqual([id]);
  });

  it('rack RAW keeps the stereo strip centred while the corridor is dragged', async () => {
    await mount();
    useAppStore.setState({ rackBypassed: true });
    await settle();
    live.length = 0;
    beginParamGesture('pan');
    upd('pan', 'panLeft', -80);
    await settle();
    expect(live).toContainEqual({ id, mod: 'pan', key: 'panCenter', val: 0 });
    endParamGesture('pan');
  });
});
