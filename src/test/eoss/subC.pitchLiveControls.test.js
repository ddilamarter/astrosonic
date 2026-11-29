/**
 * 02 PITCH live controls: depth / glide / glideMode stream live, octave / snap drag stays deferred to one settled regen,
 * DRY/WET release never restarts voices, and enable / shaper toggles coalesce into one hot-swap regen while playing.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useAppStore, createSoundShaper } from '../../store/useAppStore.js';
import { SynthEngine } from '../../dsp/synth-engine.js';
import * as irModule from '../../dsp/ir-engine.js';
import { useSynthEngine } from '../../hooks/useSynthEngine.js';
import { beginParamGesture, endParamGesture } from '../../utils/paramGesture.js';

const settle = async () => {
  for (let i = 0; i < 6; i += 1) await new Promise((r) => setTimeout(r, 0));
};
const settleMix = () => new Promise((r) => setTimeout(r, 160));

describe('02 PITCH live controls: drag streaming, mix release, shaper / enable coalescing', () => {
  let originalTracks;
  let regenerated;
  let starts;
  let liveCalls;
  let shaperSyncs;
  let spies;
  let playingDesc;
  let id;
  let unmount = null;

  beforeEach(() => {
    originalTracks = useAppStore.getState().tracks;
    regenerated = [];
    starts = 0;
    liveCalls = [];
    shaperSyncs = 0;
    spies = [
      vi.spyOn(irModule, 'getSharedIREngine').mockReturnValue({}),
      vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((cb) => setTimeout(() => cb(0), 0)),
      vi.spyOn(SynthEngine.prototype, 'initAudioContext').mockImplementation(() => {}),
      vi.spyOn(SynthEngine.prototype, 'generateCosmicData').mockResolvedValue(undefined),
      vi.spyOn(SynthEngine.prototype, 'regenerateTrackBuffer').mockImplementation(async (track) => { regenerated.push(track.id); }),
      vi.spyOn(SynthEngine.prototype, 'start').mockImplementation(() => { starts += 1; }),
      vi.spyOn(SynthEngine.prototype, 'syncMixer').mockImplementation(() => {}),
      vi.spyOn(SynthEngine.prototype, 'syncLiveShaperState').mockImplementation(() => { shaperSyncs += 1; }),
      vi.spyOn(SynthEngine.prototype, 'updateLiveParam').mockImplementation((tid, mod, key, val) => {
        liveCalls.push({ mod, key, val });
        return true;
      }),
    ];
    playingDesc = null;
  });

  afterEach(() => {
    unmount?.();
    unmount = null;
    endParamGesture('pitch');
    if (playingDesc) Object.defineProperty(SynthEngine.prototype, 'isPlaying', playingDesc);
    spies.forEach((s) => s.mockRestore());
    useAppStore.setState({ tracks: originalTracks, rackBypassed: false });
  });

  // Makes the engine report isPlaying=true (the hook gates the live path on the synth instance flag).
  const setPlaying = () => {
    playingDesc = Object.getOwnPropertyDescriptor(SynthEngine.prototype, 'isPlaying');
    Object.defineProperty(SynthEngine.prototype, 'isPlaying', { configurable: true, get: () => true, set: () => {} });
  };

  const mount = async (pitchOverrides = {}) => {
    const base = originalTracks[0];
    id = base.id;
    useAppStore.setState({
      rackBypassed: false,
      tracks: [{
        ...base,
        mappingModules: {
          ...base.mappingModules,
          pitch: { enabled: true, coarse: 0, fine: 0, snap: 0, register: 0, depth: 50, glide: 0, glideMode: 'glide', mix: 100, soundShaper: null, ...pitchOverrides },
        },
      }],
    });
    ({ unmount } = renderHook(() => useSynthEngine()));
    await settle();
    regenerated.length = 0;
    starts = 0;
    liveCalls.length = 0;
    shaperSyncs = 0;
  };
  const upd = (mod, key, val) => useAppStore.getState().updateTrackModule(id, mod, key, val);

  it('depth / glide drag streams the live detune target every tick (no PCM regen) and regens once on release', async () => {
    await mount();
    beginParamGesture('pitch');
    upd('pitch', 'depth', 70);
    upd('pitch', 'glide', 60);
    await settle();
    expect(shaperSyncs).toBeGreaterThanOrEqual(2);
    expect(regenerated).toEqual([]);
    endParamGesture('pitch');
    await settle();
    expect(regenerated).toEqual([id]);
  });

  it('octave / snap drag stays deferred to one settled regen', async () => {
    await mount();
    beginParamGesture('pitch');
    upd('pitch', 'register', 1);
    upd('pitch', 'snap', 40);
    await settle();
    expect(regenerated).toEqual([]);
    endParamGesture('pitch');
    await settle();
    expect(regenerated).toEqual([id]);
  });

  it('glideMode change re-captures the live detune immediately', async () => {
    await mount();
    upd('pitch', 'glideMode', 'step');
    await settle();
    expect(shaperSyncs).toBeGreaterThanOrEqual(1);
  });

  it('DRY/WET (mix) release commits one debounced regen and never restarts voices', async () => {
    setPlaying();
    await mount();
    beginParamGesture('pitch');
    upd('pitch', 'mix', 40);
    upd('pitch', 'mix', 35);
    endParamGesture('pitch');
    expect(liveCalls.some((c) => c.mod === 'pitch' && c.key === 'mix')).toBe(true);
    await settleMix();
    expect(regenerated).toEqual([id]);
    expect(starts).toBe(0);
  });

  it('PITCH enable toggles while playing coalesce into one hot-swap regen with no voice restart', async () => {
    setPlaying();
    await mount();
    upd('pitch', 'enabled', false);
    upd('pitch', 'enabled', true);
    await settle();
    expect(regenerated).toEqual([]);
    await settleMix();
    expect(regenerated).toEqual([id]);
    expect(starts).toBe(0);
  });

  it('PITCH shaper edits while playing coalesce into one regen after the debounce, not per click', async () => {
    setPlaying();
    await mount();
    const shaperOn = { ...createSoundShaper(), enabled: true };
    upd('pitch', 'soundShaper', shaperOn);
    upd('pitch', 'soundShaper', { ...shaperOn, rate: 0.5 });
    await settle();
    expect(regenerated).toEqual([]);
    await settleMix();
    expect(regenerated).toEqual([id]);
    expect(starts).toBe(0);
  });
});
