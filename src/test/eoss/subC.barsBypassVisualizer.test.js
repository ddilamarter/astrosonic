/**
 * Sub-C EOSS regression: Main Deck Phrase Waveform must never flat-line when totalBars changes
 * while all 10 C2 modules are muted (FX ACTIVE -> BYPASS / RAW). Drives the generateCosmicData
 * path used on bar changes and asserts the channel buffer + telemetry profile stay live.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { useAppStore } from '../../store/useAppStore.js';
import { loopSecondsForBars } from '../../dsp/raw-renderer.js';
import { measureRmsDb, columnEnvelope, windowFrequencyHz, pearson } from '../utils/dspAnalyzer.js';
import {
  installAudioStub, removeAudioStub, createEossSynth, makeTrack,
  EOSS_SR, EOSS_BPM, EOSS_SCALE, C2_MODULE_KEYS
} from '../utils/eossHarness.js';

const VIS_COLUMNS = 500;
const ALL_C2_MUTED = Object.freeze(Object.fromEntries(C2_MODULE_KEYS.map((k) => [k, { enabled: false }])));
const PITCH_UNMUTED = Object.freeze({ pitch: { enabled: true, register: 0, snap: 0, depth: 50, glide: 0, coarse: 0, fine: 0 } });

/** Mirrors the useSynthEngine bar-change transport sync (phrase length + buffer sample count). */
function syncBarsTransport(synth, bars) {
  const loop = loopSecondsForBars(bars, EOSS_BPM);
  synth.totalBars = bars;
  synth.currentBpm = EOSS_BPM;
  synth.phraseDurationSec = loop;
  synth.barDuration = loop / bars;
  synth.audioDataSize = Math.round(loop * EOSS_SR);
  return Math.round(loop * EOSS_SR);
}

/** Re-renders the track at the given bar count / RAW state; returns the strip buffer + telemetry profile. */
async function renderAt(synth, track, { bars, rackBypassed }) {
  syncBarsTransport(synth, bars);
  useAppStore.setState({ rackBypassed });
  await synth.generateCosmicData([track], {
    rackBypassed, scale: EOSS_SCALE, tempo: EOSS_BPM, timeStretch: bars, selectedTrackId: track.id
  });
  return {
    buffer: synth.trackVoices.get(track.id).buffer.getChannelData(0),
    telemetry: synth._renderStates.get(track.id).telemetryData
  };
}

/** Counts Phrase Waveform columns whose source envelope is zero (a flat-lined column). */
function flatColumnCount(telemetry, w = VIS_COLUMNS) {
  let flat = 0;
  for (let i = 0; i < w; i++) {
    const lo = Math.floor((i / w) * telemetry.length);
    const hi = Math.max(lo, Math.min(telemetry.length - 1, Math.floor(((i + 1) / w) * telemetry.length) - 1));
    let env = 0;
    for (let j = lo; j <= hi; j++) if (telemetry[j] > env) env = telemetry[j];
    if (!(env > 0)) flat++;
  }
  return flat;
}

/** Asserts the visualizer source is live: exact length, finite, peak > 0, rms > -60 dB, no flat columns. */
function assertLiveWaveform({ buffer, telemetry }, expectedLength) {
  expect(buffer.length).toBe(expectedLength);
  expect(telemetry.length).toBe(expectedLength);
  let peak = 0;
  let nonFinite = 0;
  for (let i = 0; i < buffer.length; i++) {
    if (!Number.isFinite(buffer[i])) nonFinite++;
    peak = Math.max(peak, Math.abs(buffer[i]));
  }
  expect(nonFinite).toBe(0);
  expect(peak).toBeGreaterThan(0);
  expect(measureRmsDb(buffer)).toBeGreaterThan(-60);
  expect(flatColumnCount(telemetry)).toBe(0);
}

describe('Sub-C EOSS regression: visualizer stays live on totalBars change in BYPASS', () => {
  beforeAll(() => { installAudioStub(); });
  afterAll(() => {
    removeAudioStub();
    useAppStore.setState({ rackBypassed: false });
  });

  it('4 bars FX ACTIVE (one C2 unmuted) renders a valid waveform', async () => {
    const { synth } = createEossSynth({ bars: 4 });
    const track = makeTrack({ id: 'vis-seq', mappingModules: { ...ALL_C2_MUTED, ...PITCH_UNMUTED } });
    const live = await renderAt(synth, track, { bars: 4, rackBypassed: false });
    assertLiveWaveform(live, syncBarsTransport(synth, 4));
  }, 120000);

  it('all 10 C2 muted (BYPASS) at 4 bars is non-flat', async () => {
    const { synth } = createEossSynth({ bars: 4 });
    const track = makeTrack({ id: 'vis-seq', mappingModules: { ...ALL_C2_MUTED } });
    const bypass = await renderAt(synth, track, { bars: 4, rackBypassed: true });
    assertLiveWaveform(bypass, syncBarsTransport(synth, 4));
  }, 120000);

  it('BYPASS: 4 -> 2 bars keeps a valid, non-flat waveform at the 2-bar length', async () => {
    const { synth } = createEossSynth({ bars: 4 });
    const track = makeTrack({ id: 'vis-seq', mappingModules: { ...ALL_C2_MUTED } });
    await renderAt(synth, track, { bars: 4, rackBypassed: true });
    const twoBar = await renderAt(synth, track, { bars: 2, rackBypassed: true });
    assertLiveWaveform(twoBar, syncBarsTransport(synth, 2));
  }, 120000);

  it('BYPASS: 2 -> 8 bars keeps a valid, non-flat waveform at the 8-bar length', async () => {
    const { synth } = createEossSynth({ bars: 2 });
    const track = makeTrack({ id: 'vis-seq', mappingModules: { ...ALL_C2_MUTED } });
    await renderAt(synth, track, { bars: 2, rackBypassed: true });
    const eightBar = await renderAt(synth, track, { bars: 8, rackBypassed: true });
    assertLiveWaveform(eightBar, syncBarsTransport(synth, 8));
  }, 120000);

  it('unmuting one C2 module restores the wet preview without flat-lining', async () => {
    const { synth } = createEossSynth({ bars: 8 });
    const track = makeTrack({ id: 'vis-seq', mappingModules: { ...ALL_C2_MUTED } });
    await renderAt(synth, track, { bars: 8, rackBypassed: true });
    const unmuted = makeTrack({ id: 'vis-seq', mappingModules: { ...ALL_C2_MUTED, ...PITCH_UNMUTED } });
    const wet = await renderAt(synth, unmuted, { bars: 8, rackBypassed: false });
    assertLiveWaveform(wet, syncBarsTransport(synth, 8));
  }, 120000);

  it('RAW Vela Pulsar: Phrase Waveform tracks the rendered repeating PCM across all 4 bars (first half not squashed)', async () => {
    const { synth } = createEossSynth({ bars: 4 });
    const track = makeTrack({ id: 'vis-vela-raw', dataType: 'psr-vela', mappingModules: { ...ALL_C2_MUTED } });
    const { buffer, telemetry } = await renderAt(synth, track, { bars: 4, rackBypassed: true });

    // Precondition: the rendered audio has active energy in every bar.
    const barSamples = Math.floor(buffer.length / 4);
    for (let b = 0; b < 4; b++) {
      expect(measureRmsDb(buffer.subarray(b * barSamples, (b + 1) * barSamples))).toBeGreaterThan(-60);
    }

    // Visualized column peaks per bar: the first half of the loop must not be squashed.
    const barCols = VIS_COLUMNS / 4;
    const cols = columnEnvelope(telemetry, VIS_COLUMNS, true);
    const barPeak = [0, 1, 2, 3].map((b) => Math.max(...cols.subarray(b * barCols, (b + 1) * barCols)));
    const peakBar = Math.max(...barPeak);
    expect(peakBar).toBeGreaterThan(0);
    expect(barPeak[0]).toBeGreaterThanOrEqual(0.1 * peakBar);
    expect(barPeak[1]).toBeGreaterThanOrEqual(0.1 * peakBar);

    // Column profile must correlate with the rendered audio's pitch contour across the whole loop and each quarter.
    // Measured at the real visualizer resolution (VIS_COLUMNS); coarser windows alias against the ~89 ms pulse.
    const visWin = columnEnvelope(telemetry, VIS_COLUMNS, false);
    const freqWin = windowFrequencyHz(buffer, VIS_COLUMNS);
    expect(pearson(visWin, freqWin)).toBeGreaterThan(0.8);
    const quarter = VIS_COLUMNS / 4;
    for (let q = 0; q < 4; q++) {
      const v = visWin.subarray(q * quarter, (q + 1) * quarter);
      const f = freqWin.subarray(q * quarter, (q + 1) * quarter);
      expect(pearson(v, f)).toBeGreaterThan(0.7);
    }
  }, 120000);

  it.each([1, 2, 4, 8])('%s bar(s): FX ACTIVE -> BYPASS -> FX ACTIVE toggle is never flat', async (bars) => {
    const { synth } = createEossSynth({ bars });
    const track = makeTrack({ id: `vis-toggle-${bars}`, mappingModules: { ...PITCH_UNMUTED } });
    const expected = syncBarsTransport(synth, bars);
    assertLiveWaveform(await renderAt(synth, track, { bars, rackBypassed: false }), expected);

    const muted = makeTrack({ id: `vis-toggle-${bars}`, mappingModules: { ...ALL_C2_MUTED } });
    assertLiveWaveform(await renderAt(synth, muted, { bars, rackBypassed: true }), expected);

    assertLiveWaveform(await renderAt(synth, track, { bars, rackBypassed: false }), expected);
  }, 120000);
});


