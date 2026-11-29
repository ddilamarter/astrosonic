/**
 * Chunk 2 drag / settle lifecycle (06 OVERDRIVE): DRIVE CORRIDOR MIN / MAX, Mid Focus (tone) and
 * Harmonic Warmth stay live-only during the gesture (no per-tick PCM regen), then commit exactly one
 * settled regen on release. Edits outside a gesture regenerate immediately.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useAppStore } from '../../store/useAppStore.js';
import { SynthEngine } from '../../dsp/synth-engine.js';
import * as irModule from '../../dsp/ir-engine.js';
import { useSynthEngine } from '../../hooks/useSynthEngine.js';
import { beginParamGesture, endParamGesture, isParamGestureActive } from '../../utils/paramGesture.js';

const settle = async () => {
  for (let i = 0; i < 6; i += 1) await new Promise((r) => setTimeout(r, 0));
};

describe('Chunk 2: Overdrive drag / settle lifecycle', () => {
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
    ];
  });

  afterEach(() => {
    unmount?.();
    unmount = null;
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
          overdrive: { enabled: true, mode: 'octal', driveMin: 15, driveMax: 85, tone: 800, warmth: 5, mix: 50, soundShaper: null },
        },
      }],
    });
    ({ unmount } = renderHook(() => useSynthEngine()));
    await settle();
    regenerated.length = 0;
  };
  const upd = (key, val) => useAppStore.getState().updateTrackModule(id, 'overdrive', key, val);

  it('corridor MIN / MAX / tone / warmth drag defers PCM regen, then exactly one regen on release', async () => {
    await mount();
    beginParamGesture('overdrive');
    expect(isParamGestureActive('overdrive')).toBe(true);
    upd('driveMin', 25);
    upd('driveMax', 70);
    upd('tone', 1400);
    upd('warmth', 9);
    await settle();
    expect(regenerated).toEqual([]);
    endParamGesture('overdrive');
    await settle();
    expect(regenerated).toEqual([id]);
  });

  it('a discrete mode change mid-gesture regenerates immediately, and release adds no second regen', async () => {
    await mount();
    beginParamGesture('overdrive');
    upd('mode', 'fuzz');
    await settle();
    expect(regenerated).toEqual([id]);
    endParamGesture('overdrive');
    await settle();
    expect(regenerated).toEqual([id]);
  });

  it('overdrive edit outside a gesture regenerates immediately (baseline unchanged)', async () => {
    await mount();
    upd('tone', 1500);
    await settle();
    expect(regenerated).toEqual([id]);
  });
});
