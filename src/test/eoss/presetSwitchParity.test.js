/**
 * Live preset switch parity: applyGlobalPreset while isPlaying === true must land on the same track buffers,
 * transport phase and engine config as Stop -> applyGlobalPreset -> Play (both driven through useSynthEngine).
 */
import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useAppStore } from '../../store/useAppStore.js';
import * as irModule from '../../dsp/ir-engine.js';
import { useSynthEngine } from '../../hooks/useSynthEngine.js';
import { FACTORY_GLOBAL_PRESETS } from '../../constants/factoryPresets.js';
import { installAudioStub, removeAudioStub } from '../utils/eossHarness.js';

const TARGET_KEY = '10-galactic-whalesong';
// Shortest other preset (loop seconds = bars * 4 beats * 60 / bpm) keeps the stage-one render cheap.
const loopSec = (k) => (FACTORY_GLOBAL_PRESETS[k].globalTransport.totalBars * 4 * 60) / FACTORY_GLOBAL_PRESETS[k].globalTransport.bpm;
const START_KEY = Object.keys(FACTORY_GLOBAL_PRESETS)
  .filter((k) => k !== TARGET_KEY)
  .sort((a, b) => loopSec(a) - loopSec(b))[0];
const PCM_TOLERANCE = 1e-6;
const settle = (ms = 50) => act(() => new Promise((r) => setTimeout(r, ms)));
const maxAbsDiff = (a, b) => {
  if (a.length !== b.length) return Infinity;
  let m = 0;
  for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i]));
  return m;
};

const waitIdle = async (synth, playing) => {
  await waitFor(() => {
    expect(synth.isPlaying).toBe(playing);
    expect(synth._presetTransitioning).toBe(false);
    expect(synth._cosmicPending || 0).toBe(0);
    expect(synth._regenPending || 0).toBe(0);
  }, { timeout: 170000, interval: 50 });
  await settle(50);
};

const snapshot = (synth) => {
  const voices = [...synth.trackVoices.values()].filter((v) => v.buffer);
  return {
    voices: voices.map((v) => ({ id: v.trackId, L: v.buffer.getChannelData(0), R: v.buffer.getChannelData(1) })),
    liveLoopOnCurrentBuffer: voices.filter((v) => v.sourceNode).every((v) => v.sourceNode.buffer === v.buffer),
    transport: {
      isPlaying: synth.isPlaying,
      phaseSec: synth.playStartTime - synth.audioCtx.currentTime,
      gain: synth.masterGainNode.gain.value,
    },
    config: {
      bpm: synth.currentBpm,
      totalBars: synth.totalBars,
      barDuration: synth.barDuration,
      phraseDurationSec: synth.phraseDurationSec,
      audioDataSize: synth.audioDataSize,
      masterVolVal: synth.masterVolVal,
    },
  };
};

describe('Live preset switch === Stop -> load -> Play', () => {
  let spies = [];
  let unmount = null;

  beforeAll(() => installAudioStub());
  afterAll(() => removeAudioStub());
  afterEach(() => {
    unmount?.();
    unmount = null;
    spies.forEach((s) => s.mockRestore());
    spies = [];
    useAppStore.setState({ isPlaying: false });
  });

  it('switching presets while playing matches the stopped reload path (buffers, phase, config)', async () => {
    spies = [
      vi.spyOn(irModule, 'getSharedIREngine').mockReturnValue({}),
      vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((cb) => setTimeout(() => cb(0), 0)),
    ];
    useAppStore.setState({ isPlaying: false });
    useAppStore.getState().applyGlobalPreset(START_KEY);
    ({ unmount } = renderHook(() => useSynthEngine()));
    const synth = window.__astroSonicSynth;
    await settle();

    // Live path: start on the source preset, then switch to the target while the transport runs.
    act(() => useAppStore.setState({ isPlaying: true }));
    await waitIdle(synth, true);
    useAppStore.getState().applyGlobalPreset(TARGET_KEY);
    await waitIdle(synth, true);
    const live = snapshot(synth);

    // Reference path: Stop -> load target -> Play.
    act(() => useAppStore.setState({ isPlaying: false }));
    await waitIdle(synth, false);
    useAppStore.getState().applyGlobalPreset(TARGET_KEY);
    await settle(100);
    act(() => useAppStore.setState({ isPlaying: true }));
    await waitIdle(synth, true);
    const reference = snapshot(synth);

    expect(live.voices.map((v) => v.id)).toEqual(reference.voices.map((v) => v.id));
    expect(live.voices.length).toBeGreaterThan(0);
    live.voices.forEach((v, i) => {
      expect(maxAbsDiff(v.L, reference.voices[i].L), `track ${v.id} L`).toBeLessThan(PCM_TOLERANCE);
      expect(maxAbsDiff(v.R, reference.voices[i].R), `track ${v.id} R`).toBeLessThan(PCM_TOLERANCE);
    });
    expect(live.liveLoopOnCurrentBuffer).toBe(true);
    expect(live.transport).toEqual(reference.transport);
    expect(live.config).toEqual(reference.config);
    expect(useAppStore.getState().globalPresetKey).toBe(TARGET_KEY);
  }, 240000);
});
