/**
 * Sub-C EOSS RFC-002 Slice 2A: Zone C1 Track Exciter routing. Pitch register tracking, HARMONIC/non-harmonic
 * sample-rate invariance, the single-gate density guard, and the vaultRawRoute guard (mirrors TerraSonic).
 */
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { createPhysicalExciterState, renderExciterSample } from '../../dsp/physicalExciter.js';
import { measureRmsDb } from '../utils/dspAnalyzer.js';

const CUSTOM_ID = 'custom_eoss_exciter_route';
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
const zcr = (buf) => {
  let n = 0;
  for (let i = 1; i < buf.length; i++) if ((buf[i - 1] < 0) !== (buf[i] < 0)) n++;
  return n / buf.length;
};
const telemetryAt = (sr) => Float32Array.from({ length: sr * 2 }, (_, i) => 0.5 + 0.45 * Math.sin((2 * Math.PI * 1.5 * i) / sr));
const renderAtFreq = (mode, freq) => {
  const state = createPhysicalExciterState(44100, mode);
  const t = telemetryAt(44100);
  const out = new Float32Array(t.length);
  for (let i = 0; i < t.length; i++) out[i] = renderExciterSample(state, { val: t[i], freq, velGain: 1 });
  return out;
};

describe('Sub-C EOSS: Zone C1 Track Exciter routing (RFC-002 Slice 2A)', () => {
  beforeAll(() => installAudioStub());
  afterAll(() => removeAudioStub());

  it.each(NON_HARMONIC_MODES)('%s Pitch octave +2 raises zero-crossing register vs octave 0', async (exciterMode) => {
    const render = async (register) => {
      const { synth } = createEossSynth();
      const pitch = { enabled: true, register, depth: 50, snap: 0, glide: 0, coarse: 0, fine: 0 };
      const track = withMode(makeTrack({ id: `oct-${exciterMode}-${register}`, dataType: STOCK_ID, mappingModules: { pitch } }), exciterMode);
      const [left] = await renderStereo(synth, track);
      return left;
    };
    expect(zcr(await render(2))).toBeGreaterThan(zcr(await render(0)));
  });

  it.each(NON_HARMONIC_MODES)('%s tracks the played frequency at the exciter stage (higher freq -> higher ZCR, deterministic)', (mode) => {
    const low = renderAtFreq(mode, 130.81);
    const high = renderAtFreq(mode, 523.25);
    expect(zcr(high)).toBeGreaterThan(zcr(low));
    const again = renderAtFreq(mode, 130.81);
    let maxDiff = 0;
    for (let i = 0; i < low.length; i++) maxDiff = Math.max(maxDiff, Math.abs(low[i] - again[i]));
    expect(maxDiff).toBe(0);
  });

  it.each(NON_HARMONIC_MODES)('%s keeps RMS within 1.5 dB between 44.1 kHz and 48 kHz on the exciter stage', (mode) => {
    const at = (sr) => {
      const state = createPhysicalExciterState(sr, mode);
      const t = telemetryAt(sr);
      const out = new Float32Array(t.length);
      for (let i = 0; i < t.length; i++) out[i] = renderExciterSample(state, { val: t[i], freq: 110, velGain: 1 });
      return out;
    };
    expect(Math.abs(measureRmsDb(at(44100)) - measureRmsDb(at(48000)))).toBeLessThanOrEqual(1.5);
  });

  it('vaultRawRoute: custom_* + non-harmonic exciter bypasses the Vault RAW preview; HARMONIC keeps it', () => {
    const { synth } = createEossSynth();
    // vaultRawRoute is defined as "every Zone C2 module idle": switch the default-enabled pitch module off.
    const idleMm = { pitch: { enabled: false } };
    const base = makeTrack({ id: 'vault-route', dataType: CUSTOM_ID, mappingModules: idleMm });
    const cfgFor = (exciterMode) => synth._buildTrackConfig(withMode(base, exciterMode), {});
    expect(cfgFor('harmonic').vaultRawRoute).toBe(true);
    for (const mode of NON_HARMONIC_MODES) {
      const cfg = cfgFor(mode);
      expect(cfg.vaultRawRoute).toBe(false);
      expect(cfg.exciterMode).toBe(mode);
    }
    expect(cfgFor(undefined).vaultRawRoute).toBe(true);
    expect(cfgFor('bogus').exciterMode).toBe('harmonic');
  });

  it('stockRawRoute: stock psr-vela with every C2 idle is harmonic-only and never sets isBypassed', () => {
    const { synth } = createEossSynth();
    const base = makeTrack({ id: 'stock-route', dataType: STOCK_ID, mappingModules: { pitch: { enabled: false } } });
    const cfgFor = (exciterMode) => synth._buildTrackConfig(withMode(base, exciterMode), { rackBypassed: false });
    const harmonic = cfgFor('harmonic');
    expect(harmonic.stockRawRoute).toBe(true);
    expect(harmonic.isBypassed).toBe(false);
    expect(harmonic.vaultRawRoute).toBe(false);
    for (const mode of NON_HARMONIC_MODES) {
      const cfg = cfgFor(mode);
      expect(cfg.stockRawRoute).toBe(false);
      expect(cfg.isBypassed).toBe(false);
    }
  });

  it.each(NON_HARMONIC_MODES)('%s stock all-C2-off: exciter renders distinct from the RAW route (not the stock RAW calibration)', async (exciterMode) => {
    const idle = { pitch: { enabled: false } };
    const { synth: rawSynth } = createEossSynth();
    const [rawL] = await renderStereo(rawSynth, makeTrack({ id: `stock-raw-${exciterMode}`, dataType: STOCK_ID, mappingModules: idle }), { rackBypassed: true });
    const { synth: excSynth } = createEossSynth();
    const [excL] = await renderStereo(excSynth, withMode(makeTrack({ id: `stock-exc-${exciterMode}`, dataType: STOCK_ID, mappingModules: idle }), exciterMode), { rackBypassed: false });
    let maxDiff = 0;
    for (let i = 0; i < Math.min(rawL.length, excL.length); i++) maxDiff = Math.max(maxDiff, Math.abs(rawL[i] - excL[i]));
    expect(maxDiff).toBeGreaterThan(1e-3);
  });
});
