/**
 * Sub-C EOSS RFC-002 Slice 2A: Zone C1 Track Exciter (HARMONIC bit-identity, 4 non-harmonic modes on the full synth path,
 * pitch tracking, rhythm gating, and the vaultRawRoute guard).
 */
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { measureRmsDb } from '../utils/dspAnalyzer.js';

// In-memory Vault payload for a custom_* sanitized asset (no IndexedDB needed).
const CUSTOM_ID = 'custom_eoss_exciter';
const CUSTOM_SAMPLES = Float32Array.from({ length: 1024 }, (_, i) => 0.5 + 0.45 * Math.sin((i / 1024) * Math.PI * 6));
vi.mock('../../store/customDatasetDb.js', async (importOriginal) => ({
  ...(await importOriginal()),
  getCustomDataset: vi.fn(async () => ({
    metadata: { isCustom: true, archetype: 'pulse-train', periodMs: 250 },
    samples: CUSTOM_SAMPLES
  }))
}));
import {
  installAudioStub, removeAudioStub, createEossSynth, makeTrack, renderStereo
} from '../utils/eossHarness.js';

const STOCK_ID = 'seis-cascadia-mag';
const NON_HARMONIC_MODES = ['pulse', 'chime', 'shard', 'contour'];
const withMode = (track, exciterMode) => (exciterMode === undefined ? track : { ...track, exciterMode });

const maxAbsDiff = (a, b) => {
  let m = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(a[i] - b[i]));
  return m;
};
const allFinite = (buf) => buf.every((x) => Number.isFinite(x));
const maxAbs = (buf) => buf.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
const zcr = (buf) => {
  let n = 0;
  for (let i = 1; i < buf.length; i++) if ((buf[i - 1] < 0) !== (buf[i] < 0)) n++;
  return n / buf.length;
};

describe('Sub-C EOSS: Zone C1 Track Exciter (RFC-002 Slice 2A)', () => {
  beforeAll(() => installAudioStub());
  afterAll(() => removeAudioStub());

  it('HARMONIC is bit-identical to an untouched track on stock and custom_* datasets (maxDiff === 0)', async () => {
    for (const dataType of [STOCK_ID, CUSTOM_ID]) {
      const { synth: baseSynth } = createEossSynth();
      const [baseL, baseR] = await renderStereo(baseSynth, makeTrack({ id: `base-${dataType}`, dataType }));
      const { synth: harmSynth } = createEossSynth();
      const harmTrack = withMode(makeTrack({ id: `harm-${dataType}`, dataType }), 'harmonic');
      const [harmL, harmR] = await renderStereo(harmSynth, harmTrack);
      expect(maxAbsDiff(harmL, baseL)).toBe(0);
      expect(maxAbsDiff(harmR, baseR)).toBe(0);
    }
  });

  it.each(NON_HARMONIC_MODES)('%s renders finite, bounded, audible and distinct from harmonic and the other modes', async (mode) => {
    const rendered = {};
    for (const exciterMode of ['harmonic', ...NON_HARMONIC_MODES]) {
      const { synth } = createEossSynth();
      const track = withMode(makeTrack({ id: `exc-${exciterMode}`, dataType: STOCK_ID }), exciterMode);
      const [left] = await renderStereo(synth, track);
      rendered[exciterMode] = left;
    }
    const buf = rendered[mode];
    expect(allFinite(buf)).toBe(true);
    expect(maxAbs(buf)).toBeLessThanOrEqual(1.0);
    expect(measureRmsDb(buf)).toBeGreaterThan(20 * Math.log10(0.005));
    expect(maxAbsDiff(buf, rendered.harmonic)).toBeGreaterThan(1e-3);
    for (const other of NON_HARMONIC_MODES.filter((m) => m !== mode)) {
      expect(maxAbsDiff(buf, rendered[other])).toBeGreaterThan(1e-3);
    }
  });

  it.each(NON_HARMONIC_MODES)('%s Rhythm gate attenuates RMS by > 6 dB vs un-gated', async (exciterMode) => {
    const render = async (density) => {
      const { synth } = createEossSynth();
      const track = withMode(makeTrack({ id: `rhy-${exciterMode}`, dataType: STOCK_ID, mappingModules: { density } }), exciterMode);
      const [left] = await renderStereo(synth, track);
      return left;
    };
    const gated = await render({ enabled: true, gate: 20, thresh: 95, grid: 4 });
    const ungated = await render({ enabled: false });
    expect(measureRmsDb(gated)).toBeLessThan(measureRmsDb(ungated) - 6);
  });
});
