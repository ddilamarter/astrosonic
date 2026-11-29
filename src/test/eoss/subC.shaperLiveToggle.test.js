/**
 * Sound Shaper live toggle (SHAPER ON/OFF) on 05 FILTER, 06 OVERDRIVE, 02 PITCH and 09 DENSITY:
 * voice flags re-capture live on every toggle; while the transport plays, rapid toggles coalesce into one
 * trailing offline regen (parity). Stopped transport regenerates immediately.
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
// Shaper regens are trailing-debounced (MIX_REGEN_DEBOUNCE_MS = 120); wait past the window.
const settleMix = () => new Promise((r) => setTimeout(r, 160));

const SHAPER = { enabled: false, preset: '4/4', stepDiv: '1/4', steps: [1, 0, 1, 0, 1, 0, 1, 0], contour: 'pluck', rate: 0.35, depth: 0.65 };
const MODULE_BASE = {
  filter: { enabled: true, mode: 'lowpass', cutoff: 800, cutoffHigh: 3400, resonance: 2, mix: 100 },
  overdrive: { enabled: true, mode: 'octal', driveMin: 15, driveMax: 85, tone: 800, warmth: 5, mix: 50 },
  pitch: { enabled: true, coarse: 0, fine: 0, snap: 0, register: 0, depth: 50, glide: 0, glideMode: 'glide', mix: 100 },
  density: { enabled: true, depth: 75, gate: 50, thresh: 50, mix: 100 },
};
const MODULES = Object.keys(MODULE_BASE);

describe('Sub-C: Sound Shaper live toggle on filter / overdrive / pitch / density', () => {
  let originalTracks;
  let regenerated;
  let liveSync;
  let spies;
  let id;
  let unmount = null;

  beforeEach(() => {
    originalTracks = useAppStore.getState().tracks;
    regenerated = [];
    liveSync = [];
    spies = [
      vi.spyOn(irModule, 'getSharedIREngine').mockReturnValue({}),
      vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((cb) => setTimeout(() => cb(0), 0)),
      vi.spyOn(SynthEngine.prototype, 'initAudioContext').mockImplementation(() => {}),
      vi.spyOn(SynthEngine.prototype, 'generateCosmicData').mockResolvedValue(undefined),
      vi.spyOn(SynthEngine.prototype, 'regenerateTrackBuffer').mockImplementation(async (track) => { regenerated.push(track.id); }),
      vi.spyOn(SynthEngine.prototype, 'start').mockImplementation(() => {}),
      vi.spyOn(SynthEngine.prototype, 'syncMixer').mockImplementation(() => {}),
      vi.spyOn(SynthEngine.prototype, 'syncLiveShaperState').mockImplementation((track) => { liveSync.push(track.id); }),
      vi.spyOn(SynthEngine.prototype, 'updateLiveParam').mockImplementation(() => true),
    ];
  });

  afterEach(() => {
    unmount?.();
    unmount = null;
    spies.forEach((s) => s.mockRestore());
    useAppStore.setState({ tracks: originalTracks, rackBypassed: false, isPlaying: false });
  });

  const mount = async (playing) => {
    const base = originalTracks[0];
    id = base.id;
    const mappingModules = { ...base.mappingModules };
    MODULES.forEach((m) => { mappingModules[m] = { ...MODULE_BASE[m], soundShaper: { ...SHAPER } }; });
    useAppStore.setState({ rackBypassed: false, tracks: [{ ...base, mappingModules }] });
    const { result, unmount: un } = renderHook(() => useSynthEngine());
    unmount = un;
    await settle();
    // start() is mocked, so the engine transport flag is set directly to model a playing transport.
    result.current.synth.isPlaying = playing;
    regenerated.length = 0;
    liveSync.length = 0;
  };
  const toggle = (mod, on) => useAppStore.getState().updateTrackSoundShaper(id, mod, { enabled: on });

  it.each(MODULES)('%s: SHAPER toggle re-captures live shaper state immediately', async (mod) => {
    await mount(false);
    toggle(mod, true);
    await settle();
    expect(liveSync).toContain(id);
  });

  it.each(MODULES)('%s: toggle while playing never rebuilds PCM immediately, one coalesced regen after settle', async (mod) => {
    await mount(true);
    toggle(mod, true);
    toggle(mod, false);
    toggle(mod, true);
    await settle();
    expect(regenerated).toEqual([]);
    await settleMix();
    expect(regenerated).toEqual([id]);
  });

  it.each(MODULES)('%s: toggle while stopped regenerates immediately (offline parity path)', async (mod) => {
    await mount(false);
    toggle(mod, true);
    await settle();
    expect(regenerated).toEqual([id]);
  });
});
