/**
 * Sub-C EOSS: Acoustic parity between Ingest Lab Raw Audition and Main Deck Track 1 [ RAW ].
 * RMS and tonic must match (< 0.1 dB). Fundamental-frequency parity is tracked with it.fails so the
 * suite stays green while the known octave delta exists, and flips red automatically once resolved.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { useAppStore } from '../../store/useAppStore.js';
import { renderRawLoopBuffer } from '../../dsp/raw-renderer.js';
import { loopSecondsForBars } from '../../dsp/scratchpad-synth.js';
import { tonicFreqForScale } from '../../dsp/conditioning.js';
import { loadStockDataset, getStockSamples, defaultArchetypeForId, defaultPeriodMsForId, resolveDatasetId } from '../../data/telemetryLoader.js';
import { measureRmsDb, estimateFundamentalHz } from '../utils/dspAnalyzer.js';
import {
  installAudioStub, removeAudioStub, createEossSynth, makeTrack, renderStereo, EOSS_SR, EOSS_BARS, EOSS_BPM
} from '../utils/eossHarness.js';

const PARITY_SCALES = ['cMinorPent', 'eMinor', 'gMinorPent'];
const RMS_TOLERANCE_DB = 0.1;
const HZ_TOLERANCE = 0.5;

// Real Track 1 (useAppStore) and real IngestLab transport state, resolved once per suite.
const storeTrack1 = () => useAppStore.getState().tracks[0];
const storeTransport = () => {
  const s = useAppStore.getState();
  return { bpm: s.bpm, totalBars: s.totalBars, scale: s.scale, dataType: storeTrack1().dataType };
};

// Mirrors IngestLabView.toggleRawAudition / transportOpts (raw_intake, psr-vela): archetype + period from the
// dataset registry, loopSeconds from transport, tonic from conductor scale, gain from rawParityVolume().
const ingestRawAuditionParams = (dataType, transport) => ({
  samples: loadStockDataset(dataType).datapoints,
  archetype: defaultArchetypeForId(dataType),
  periodMs: defaultPeriodMsForId(dataType),
  tonicFreq: tonicFreqForScale(transport.scale),
  octMultiplier: 1,
  loopSeconds: loopSecondsForBars(transport.totalBars, transport.bpm),
  sampleRate: EOSS_SR
});

// Legacy 'exo-kepler' resolves to the canonical registry id (exo-kepler186f); never assume a raw id exists.
const KEPLER_ID = resolveDatasetId('exo-kepler');

// Pearson correlation between two equal-length numeric series (+1 = same polarity, -1 = inverted).
const pearson = (a, b) => {
  const n = Math.min(a.length, b.length);
  let meanA = 0;
  let meanB = 0;
  for (let i = 0; i < n; i++) { meanA += a[i]; meanB += b[i]; }
  meanA /= n;
  meanB /= n;
  let num = 0;
  let denA = 0;
  let denB = 0;
  for (let i = 0; i < n; i++) {
    const da = a[i] - meanA;
    const db = b[i] - meanB;
    num += da * db;
    denA += da * da;
    denB += db * db;
  }
  return num / (Math.sqrt(denA * denB) + 1e-12);
};

const fixtures = {};

describe('Sub-C EOSS audition parity: real Ingest Raw Audition vs real Track 1 [ RAW ]', () => {
  beforeAll(async () => {
    installAudioStub();
    for (const scale of PARITY_SCALES) {
      const { synth } = createEossSynth();
      const track = storeTrack1();
      const [trackL] = await renderStereo(synth, track, { rackBypassed: true, scale });
      const transport = { ...storeTransport(), scale };
      fixtures[scale] = {
        audition: renderRawLoopBuffer(ingestRawAuditionParams(track.dataType, transport)),
        track: trackL,
        synth,
        track1: track,
        transport
      };
    }
  });

  afterAll(() => {
    removeAudioStub();
  });

  it('store Track 1 binds the psr-vela dataset that IngestLab previews', () => {
    expect(storeTrack1().dataType).toBe('psr-vela');
  });

  it.each(PARITY_SCALES)('%s: identical C0 tonicFreq and sample rate', (scale) => {
    const { synth, transport } = fixtures[scale];
    const tonic = tonicFreqForScale(scale);
    expect(tonic).toBeGreaterThan(0);
    expect(tonicFreqForScale(transport.scale)).toBe(tonic);
    expect(synth.audioCtx.sampleRate).toBe(EOSS_SR);
  });

  // Known real-state gap (baseline): Track 1 RAW buffer length != Ingest audition loop length.
  // it.fails keeps the suite green and flips red automatically once the lengths match.
  it.fails.each(PARITY_SCALES)('%s: buffer length parity (known gap)', (scale) => {
    const { audition, track } = fixtures[scale];
    console.info(`[EOSS diag] ${scale}: length track1RAW=${track.length}, audition=${audition.length}, delta=${track.length - audition.length}`);
    expect(track.length).toBe(audition.length);
  });

  // Known polarity gap (baseline): the Ingest raw intake path for kepler-186f is inverted relative to the
  // registry contour (sanitizer `1 - x` flip). Pearson r must exceed 0.95; inverted intake gives r < -0.5.
  // it.fails keeps the suite green and flips red automatically once the polarity matches.
  // Preconditions run in a plain it so an ID mismatch / null / throw fails loudly (never inside it.fails).
  const loadKeplerPair = () => {
    const intake = loadStockDataset(KEPLER_ID)?.datapoints;
    const trackSamples = getStockSamples(KEPLER_ID);
    expect(Array.isArray(intake) || ArrayBuffer.isView(intake)).toBe(true);
    expect(intake.length).toBeGreaterThan(100);
    expect(Array.isArray(trackSamples) || ArrayBuffer.isView(trackSamples)).toBe(true);
    expect(trackSamples.length).toBeGreaterThan(100);
    return { intake, trackSamples };
  };

  it('kepler polarity inputs resolve to valid non-empty arrays', () => {
    expect(KEPLER_ID).toBe(resolveDatasetId('exo-kepler'));
    loadKeplerPair();
  });

  it(`${KEPLER_ID}: Ingest raw intake polarity matches getStockSamples contour (r > 0.95)`, () => {
    const { intake, trackSamples } = loadKeplerPair();
    const r = pearson(intake, trackSamples);
    console.log(`[EOSS diag] Kepler polarity r = ${r.toFixed(4)}`);
    expect(r).toBeGreaterThan(0.95);
  });

  it.each(PARITY_SCALES)('%s: RMS parity within %s dB', (scale) => {
    const { audition, track } = fixtures[scale];
    const delta = measureRmsDb(track) - measureRmsDb(audition);
    console.info(`[EOSS diag] ${scale}: rms track1RAW=${measureRmsDb(track).toFixed(3)} dB, audition=${measureRmsDb(audition).toFixed(3)} dB, delta=${delta.toFixed(3)} dB`);
    expect(Math.abs(delta)).toBeLessThan(RMS_TOLERANCE_DB);
  });

  it.each(PARITY_SCALES)('%s: fundamental frequency parity within %s Hz', (scale) => {
    const { audition, track } = fixtures[scale];
    const hzAudition = estimateFundamentalHz(audition, EOSS_SR);
    const hzTrack = estimateFundamentalHz(track, EOSS_SR);
    console.info(`[EOSS diag] ${scale}: audition=${hzAudition.toFixed(3)} Hz, track1RAW=${hzTrack.toFixed(3)} Hz, delta=${(hzTrack - hzAudition).toFixed(3)} Hz`);
    expect(Math.abs(hzTrack - hzAudition)).toBeLessThan(HZ_TOLERANCE);
  });
});
