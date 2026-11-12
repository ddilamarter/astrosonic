/**
 * Sub-C EOSS: StagingBay Factory Stock audition (vault resolver -> StagingAudio.startRaw) vs Main Deck [ RAW ]
 * (all 10 C2 modules muted, Amalgamation muted, rackBypassed) across all 24 stock datasets.
 * Asserts: exact buffer length, identical polarity sign, RMS/peak parity, max |sample delta| < 1e-5.
 */
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { STOCK_TARGETS } from '../../data/telemetryLoader.js';
import { tonicFreqForScale } from '../../dsp/conditioning.js';
import { loopSecondsForBars } from '../../dsp/raw-renderer.js';
import { FACTORY_STOCK_ASSETS, resolveRawAuditionParams } from '../../components/archetypes/StagingBay/useLiveVault.js';
import { StagingAudio } from '../../components/archetypes/StagingBay/stagingAudio.js';
import { useAppStore } from '../../store/useAppStore.js';
import { measureRmsDb } from '../utils/dspAnalyzer.js';
import {
  installAudioStub, removeAudioStub, createEossSynth, makeTrack, renderStereo, C2_MODULE_KEYS, CapturingCtx
} from '../utils/eossHarness.js';

// C0 Conductor configurations. Default preset is the canonical 24-dataset baseline; the non-default
// configs transpose the Key/scale, change bars and tempo. (The store has no beats/time-signature field:
// loopSecondsForBars is fixed at 4 beats per bar, so beats cannot be varied without a new C0 field.)
const DEFAULT_C0 = Object.freeze({ name: 'default', bpm: 118, totalBars: 4, scale: 'cMinorPent' });
const C0_MATRIX = Object.freeze([
  DEFAULT_C0,
  Object.freeze({ name: 'transposed-dDorian-2bar', bpm: 96, totalBars: 2, scale: 'dDorian' }),
  Object.freeze({ name: 'transposed-eMinor-8bar', bpm: 140, totalBars: 8, scale: 'eMinor' })
]);
const TRANSPORT = DEFAULT_C0;
const MAX_SAMPLE_DELTA = 1e-5;
const RMS_TOLERANCE_DB = 0.05;
const SUITE_TIMEOUT_MS = 900000;

const ALL_MODULES_MUTED = Object.freeze(
  Object.fromEntries(C2_MODULE_KEYS.map((k) => [k, { enabled: false }]))
);

const peakOf = (buf) => buf.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

// key: `${config.name}::${datasetId}` -> { staging, mainDeck, expected }
const fixtures = new Map();
const keyOf = (cfg, id) => `${cfg.name}::${id}`;

async function captureConfig(cfg) {
  useAppStore.setState({ bpm: cfg.bpm, totalBars: cfg.totalBars, scale: cfg.scale, amalgamationEnabled: false });
  const { synth } = createEossSynth({ bpm: cfg.bpm, bars: cfg.totalBars });
  for (const target of STOCK_TARGETS) {
    const track = makeTrack({ id: `staging-${cfg.name}-${target.id}`, dataType: target.id, mappingModules: ALL_MODULES_MUTED });
    const [mainDeckRaw] = await renderStereo(synth, track, { rackBypassed: true, ...cfg, bars: cfg.totalBars });

    const asset = FACTORY_STOCK_ASSETS.find((a) => a.id === target.id);
    const params = resolveRawAuditionParams(asset, cfg);
    const ctx = new CapturingCtx();
    vi.stubGlobal('AudioContext', function () { return ctx; });
    window.AudioContext = globalThis.AudioContext;
    const audio = new StagingAudio();
    audio.startRaw(params);
    audio.dispose();
    vi.unstubAllGlobals();
    installAudioStub();

    fixtures.set(keyOf(cfg, target.id), { staging: ctx.captured, mainDeck: mainDeckRaw, params });
  }
}

const expectParity = (id, cfg) => {
  const { staging, mainDeck, params } = fixtures.get(keyOf(cfg, id));
  expect(staging).toBeTruthy();
  // C0 must have actually been applied to the audition params (non-vacuous multi-C0 check).
  expect(params.loopSeconds).toBeCloseTo(loopSecondsForBars(cfg.totalBars, cfg.bpm), 10);
  expect(params.tonicFreq).toBeCloseTo(tonicFreqForScale(cfg.scale), 10);
  expect(staging.length).toBe(mainDeck.length);

  let dot = 0;
  let maxDelta = 0;
  for (let i = 0; i < staging.length; i++) {
    dot += staging[i] * mainDeck[i];
    maxDelta = Math.max(maxDelta, Math.abs(staging[i] - mainDeck[i]));
  }
  expect(Math.sign(dot)).toBe(1);
  expect(Math.abs(measureRmsDb(staging) - measureRmsDb(mainDeck))).toBeLessThan(RMS_TOLERANCE_DB);
  expect(Math.abs(peakOf(staging) - peakOf(mainDeck))).toBeLessThan(MAX_SAMPLE_DELTA);
  expect(maxDelta).toBeLessThan(MAX_SAMPLE_DELTA);
};

describe('Sub-C EOSS StagingBay Factory audition vs Main Deck [ RAW ]: 24 stock datasets (default C0)', () => {
  beforeAll(async () => {
    installAudioStub();
    await captureConfig(DEFAULT_C0);
    removeAudioStub();
    useAppStore.setState({ rackBypassed: false, amalgamationEnabled: true });
  }, SUITE_TIMEOUT_MS);

  afterAll(() => {
    fixtures.clear();
    vi.unstubAllGlobals();
  });

  it('covers exactly the 24 factory stock datasets', () => {
    expect(STOCK_TARGETS).toHaveLength(24);
    expect(FACTORY_STOCK_ASSETS).toHaveLength(24);
  });

  it.each(STOCK_TARGETS.map((t) => t.id))('%s: exact length, polarity, RMS/peak and sample parity', (id) => {
    expectParity(id, DEFAULT_C0);
  });
});

describe('Sub-C EOSS Multi-C0 matrix: 24 stock datasets x non-default C0 configs', () => {
  const MATRIX = C0_MATRIX.slice(1).flatMap((cfg) => STOCK_TARGETS.map((t) => [cfg.name, t.id]));
  const byName = Object.fromEntries(C0_MATRIX.map((c) => [c.name, c]));

  beforeAll(async () => {
    installAudioStub();
    for (const cfg of C0_MATRIX.slice(1)) await captureConfig(cfg);
    removeAudioStub();
    useAppStore.setState({ rackBypassed: false, amalgamationEnabled: true });
  }, SUITE_TIMEOUT_MS);

  afterAll(() => {
    fixtures.clear();
    vi.unstubAllGlobals();
  });

  it('defines at least two non-default C0 configurations', () => {
    expect(C0_MATRIX.length - 1).toBeGreaterThanOrEqual(2);
  });

  it.each(MATRIX)('%s / %s: exact length, polarity, RMS/peak and sample parity', (cfgName, id) => {
    expectParity(id, byName[cfgName]);
  });
});
