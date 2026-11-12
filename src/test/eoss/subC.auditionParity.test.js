/**
 * Sub-C EOSS: 1:1 parity between Ingest Lab [ A: Raw ] audition and Main Deck Track 1 [ RAW ]
 * across all 24 stock datasets. Both paths resolve through resolveRawRenderParams (single source of truth).
 * Asserts: sample-length equality, waveform polarity (Pearson r > 0.999), fundamental (< 0.5 Hz), RMS (< 0.05 dB).
 */
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { renderRawLoopBuffer, resolveRawRenderParams, loopSecondsForBars } from '../../dsp/raw-renderer.js';
import { ScratchpadSynthPlayer } from '../../dsp/scratchpad-synth.js';
import { STOCK_TARGETS, loadStockDataset } from '../../data/telemetryLoader.js';
import { measureRmsDb, estimateFundamentalHz } from '../utils/dspAnalyzer.js';
import {
  installAudioStub, removeAudioStub, createEossSynth, makeTrack, renderStereo, EOSS_SR, EOSS_BARS
} from '../utils/eossHarness.js';

const PARITY_BPM = 118;
const PARITY_SCALES = ['cMinorPent', 'eMinor', 'gMinorPent'];
const RMS_TOLERANCE_DB = 0.05;
const HZ_TOLERANCE = 0.5;
const CORR_MIN = 0.999;
const SUITE_TIMEOUT_MS = 180000;

const CASES = STOCK_TARGETS.flatMap((t) => PARITY_SCALES.map((scale) => ({ id: t.id, scale })));

// Pearson correlation (+1 = same polarity, -1 = inverted, 0 = unrelated).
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

const key = (id, scale) => `${id}@${scale}`;
const fixtures = new Map();

describe('Sub-C EOSS audition parity: Ingest Raw Audition [A] vs Track 1 [ RAW ] across all 24 stock datasets', () => {
  beforeAll(async () => {
    installAudioStub();
    const { synth } = createEossSynth({ bpm: PARITY_BPM, bars: EOSS_BARS });
    for (const { id, scale } of CASES) {
      const track = makeTrack({ id: `eoss-${id}`, dataType: id });
      const [trackL] = await renderStereo(synth, track, { rackBypassed: true, scale, bpm: PARITY_BPM, bars: EOSS_BARS });
      // Ingest Lab [ A: Raw ] transport opts for a stock target: same resolver, same transport.
      const params = resolveRawRenderParams({
        datasetId: id, scale, bpm: PARITY_BPM, totalBars: EOSS_BARS, sampleRate: EOSS_SR
      });
      fixtures.set(key(id, scale), { audition: renderRawLoopBuffer(params), track: trackL });
    }
  }, SUITE_TIMEOUT_MS);

  afterAll(() => {
    removeAudioStub();
    fixtures.clear();
  });

  it('registry exposes exactly 24 stock datasets', () => {
    expect(STOCK_TARGETS).toHaveLength(24);
  });

  it('shared loop length matches transport at 118 BPM / 4 bars', () => {
    expect(loopSecondsForBars(EOSS_BARS, PARITY_BPM)).toBeCloseTo((60 / PARITY_BPM) * 16, 9);
  });

  it.each(CASES)('$id @ $scale: buffer length parity (0 sample difference)', ({ id, scale }) => {
    const { audition, track } = fixtures.get(key(id, scale));
    expect(audition.length - track.length).toBe(0);
  });

  it.each(CASES)('$id @ $scale: waveform polarity parity (Pearson r > 0.999)', ({ id, scale }) => {
    const { audition, track } = fixtures.get(key(id, scale));
    const r = pearson(audition, track);
    expect(r).toBeGreaterThan(CORR_MIN);
  });

  it.each(CASES)('$id @ $scale: fundamental parity within 0.5 Hz', ({ id, scale }) => {
    const { audition, track } = fixtures.get(key(id, scale));
    const delta = estimateFundamentalHz(track, EOSS_SR) - estimateFundamentalHz(audition, EOSS_SR);
    expect(Math.abs(delta)).toBeLessThan(HZ_TOLERANCE);
  });

  it.each(CASES)('$id @ $scale: RMS parity within 0.05 dB', ({ id, scale }) => {
    const { audition, track } = fixtures.get(key(id, scale));
    const delta = measureRmsDb(track) - measureRmsDb(audition);
    expect(Math.abs(delta)).toBeLessThan(RMS_TOLERANCE_DB);
  });
});

// Integration: drives ScratchpadSynthPlayer.playPreview in Mode A with the exact transportOpts shape
// IngestLabView passes for a stock target, then compares the captured buffer against Track 1 [ RAW ].
const INTEGRATION_IDS = ['gw-150914', 'psr-vela', 'psr-crab', 'exo-kepler186f'];
const INTEGRATION_SCALE = 'cMinorPent';

class CapturingAudioContext {
  constructor(options = {}) {
    this.sampleRate = options.sampleRate || EOSS_SR;
    this.currentTime = 0;
    this.state = 'running';
    this.destination = { maxChannelCount: 2, connect() {}, disconnect() {} };
    this.captured = null;
  }
  createGain() { return { gain: { value: 1, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {} }, connect() {}, disconnect() {} }; }
  createBuffer(channels, length) {
    const data = new Float32Array(length);
    this.captured = data;
    return { getChannelData: () => data };
  }
  createBufferSource() { return { connect() {}, disconnect() {}, start() {}, stop() {}, loop: false, buffer: null }; }
  resume() { return Promise.resolve(); }
}

// Mirrors IngestLabView transportOpts for deckMode 'raw_intake' on a stock target (no Lab UI overrides).
const labTransportOpts = (id, scale) => {
  const loopSeconds = loopSecondsForBars(EOSS_BARS, PARITY_BPM);
  return {
    loopSeconds,
    tonicFreq: null,
    cycles: 1,
    archetype: null,
    periodMs: null,
    datasetId: id,
    customSamples: null,
    scale,
    bpm: PARITY_BPM,
    totalBars: EOSS_BARS
  };
};

describe('Sub-C EOSS audition Mode A wiring: playPreview(auditionMode A) vs Track 1 [ RAW ]', () => {
  let trackFixtures = new Map();

  beforeAll(async () => {
    installAudioStub();
    const { synth } = createEossSynth({ bpm: PARITY_BPM, bars: EOSS_BARS });
    for (const id of INTEGRATION_IDS) {
      const track = makeTrack({ id: `eoss-mode-a-${id}`, dataType: id });
      const [trackL] = await renderStereo(synth, track, { rackBypassed: true, scale: INTEGRATION_SCALE, bpm: PARITY_BPM, bars: EOSS_BARS });
      trackFixtures.set(id, trackL);
    }
  }, SUITE_TIMEOUT_MS);

  afterAll(() => {
    removeAudioStub();
    trackFixtures.clear();
    vi.unstubAllGlobals();
  });

  it.each(INTEGRATION_IDS)('%s: Mode A playPreview buffer matches Track 1 [ RAW ] (r > 0.999, < 0.5 Hz, < 0.05 dB)', (id) => {
    const ctxRef = { current: null };
    vi.stubGlobal('AudioContext', class extends CapturingAudioContext {
      constructor(opts) { super(opts); ctxRef.current = this; }
    });
    window.AudioContext = globalThis.AudioContext;

    const player = new ScratchpadSynthPlayer();
    // Lab-side Raw state is deliberately stale (sine / sweep / 1 ms period); Mode A must ignore it for stock targets.
    player.playPreview(new Float32Array([0, 0.5, 1, 0.5]), {
      auditionMode: 'A', timbre: 'bell', recipe: { register: 'shimmer', quantize: 'chromatic' },
      archetype: 'event-sweep', periodMs: 1.0, ...labTransportOpts(id, INTEGRATION_SCALE)
    });
    const audition = ctxRef.current.captured;
    const track = trackFixtures.get(id);
    player.stopPreview();
    vi.unstubAllGlobals();

    expect(audition).toBeTruthy();
    expect(audition.length - track.length).toBe(0);
    expect(pearson(audition, track)).toBeGreaterThan(CORR_MIN);
    const delta = estimateFundamentalHz(track, EOSS_SR) - estimateFundamentalHz(audition, EOSS_SR);
    expect(Math.abs(delta)).toBeLessThan(HZ_TOLERANCE);
    expect(Math.abs(measureRmsDb(track) - measureRmsDb(audition))).toBeLessThan(RMS_TOLERANCE_DB);
  }, SUITE_TIMEOUT_MS);

  it.each(INTEGRATION_IDS)('%s: stock archetype/period resolve from the canonical dataset, not Lab state', (id) => {
    const ds = loadStockDataset(id);
    expect(ds).toBeTruthy();
    const params = resolveRawRenderParams({ datasetId: id, customArchetype: null, customPeriodMs: null, scale: INTEGRATION_SCALE, bpm: PARITY_BPM, totalBars: EOSS_BARS });
    expect(params.archetype).toBe(ds.archetype);
  });
});
