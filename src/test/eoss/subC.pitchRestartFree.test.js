/**
 * 02 PITCH live-first while playing: discrete depth / glide / glideMode edits apply live and coalesce into one
 * hot-swap regen (no synth.start() voice restart). Register / snap remain restart keys (playback rate).
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useAppStore } from '../../store/useAppStore.js';
import { SynthEngine } from '../../dsp/synth-engine.js';
import * as irModule from '../../dsp/ir-engine.js';
import { useSynthEngine } from '../../hooks/useSynthEngine.js';

const settle = async () => {
  for (let i = 0; i < 6; i += 1) await new Promise((r) => setTimeout(r, 0));
};
const settleMix = () => new Promise((r) => setTimeout(r, 160));

describe('02 PITCH live-first while playing: discrete edits never restart voices', () => {
  let originalTracks;
  let regenerated;
  let starts;
  let spies;
  let playingDesc;
  let id;
  let unmount = null;

  beforeEach(() => {
    originalTracks = useAppStore.getState().tracks;
    regenerated = [];
    starts = 0;
    spies = [
      vi.spyOn(irModule, 'getSharedIREngine').mockReturnValue({}),
      vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((cb) => setTimeout(() => cb(0), 0)),
      vi.spyOn(SynthEngine.prototype, 'initAudioContext').mockImplementation(() => {}),
      vi.spyOn(SynthEngine.prototype, 'generateCosmicData').mockResolvedValue(undefined),
      vi.spyOn(SynthEngine.prototype, 'regenerateTrackBuffer').mockImplementation(async (track) => { regenerated.push(track.id); }),
      vi.spyOn(SynthEngine.prototype, 'start').mockImplementation(() => { starts += 1; }),
      vi.spyOn(SynthEngine.prototype, 'syncMixer').mockImplementation(() => {}),
      vi.spyOn(SynthEngine.prototype, 'syncLiveShaperState').mockImplementation(() => {}),
      vi.spyOn(SynthEngine.prototype, 'updateLiveParam').mockImplementation(() => true),
    ];
    playingDesc = Object.getOwnPropertyDescriptor(SynthEngine.prototype, 'isPlaying');
    Object.defineProperty(SynthEngine.prototype, 'isPlaying', { configurable: true, get: () => true, set: () => {} });
  });

  afterEach(() => {
    unmount?.();
    unmount = null;
    if (playingDesc) Object.defineProperty(SynthEngine.prototype, 'isPlaying', playingDesc);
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
        },
      }],
    });
    ({ unmount } = renderHook(() => useSynthEngine()));
    await settle();
    regenerated.length = 0;
    starts = 0;
  };
  const upd = (mod, key, val) => useAppStore.getState().updateTrackModule(id, mod, key, val);

  it('discrete glideMode toggle while playing coalesces into one hot-swap regen with zero restarts', async () => {
    await mount();
    upd('pitch', 'glideMode', 'step');
    await settle();
    expect(regenerated).toEqual([]);
    await settleMix();
    expect(regenerated).toEqual([id]);
    expect(starts).toBe(0);
  });

  it('discrete depth edit while playing coalesces into one hot-swap regen with zero restarts', async () => {
    await mount();
    upd('pitch', 'depth', 80);
    await settleMix();
    expect(regenerated).toEqual([id]);
    expect(starts).toBe(0);
  });

  it('register (playback-rate) edit still restarts voices, preserving pitch structure', async () => {
    await mount();
    upd('pitch', 'register', 1);
    await settle();
    expect(regenerated).toEqual([id]);
    expect(starts).toBeGreaterThanOrEqual(1);
  });
});
