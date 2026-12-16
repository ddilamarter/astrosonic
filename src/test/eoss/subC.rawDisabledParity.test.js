/**
 * Sub-C EOSS: RAW (rackBypassed) zero-bleed parity. With every C2 insert effect enabled, rackBypassed = true must
 * render identically (maxDiff < 1e-6) to the same track with all 8 insert modules individually disabled.
 */
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { useAppStore } from '../../store/useAppStore.js';

// In-memory Vault payload for a custom_* sanitized asset (no IndexedDB needed).
const CUSTOM_ID = 'custom_eoss_parity';
const CUSTOM_SAMPLES = Float32Array.from({ length: 1024 }, (_, i) => 0.5 + 0.45 * Math.sin((i / 1024) * Math.PI * 6));
vi.mock('../../store/customDatasetDb.js', async (importOriginal) => ({
  ...(await importOriginal()),
  getCustomDataset: vi.fn(async () => ({
    metadata: { isCustom: true, archetype: 'pulse-train', periodMs: 250 },
    samples: CUSTOM_SAMPLES
  }))
}));
import {
  installAudioStub, removeAudioStub, createEossSynth, makeTrack, renderStereo, C2_MODULE_KEYS
} from '../utils/eossHarness.js';

const RACK_MODULES = Object.freeze({
  pitch: { enabled: true, register: 1, snap: 0, depth: 60, glide: 0, coarse: 0, fine: 0 },
  reverb: { enabled: true, mode: 'room', irId: 'observatory', preDelay: 12, decay: 1.4, size: 35, lowCut: 150, mix: 60 },
  filter: { enabled: true, cutoff: 2500, resonance: 1.5, mix: 100 },
  overdrive: { enabled: true, mode: 'silicon', drive: 15, tone: 800, warmth: 5, mix: 50 },
  pan: { enabled: true, spread: 50, offset: 40, mix: 100 },
  density: { enabled: true, rate: 4, mix: 100 },
  delay: { enabled: true, time: '1/8', feedback: 30, mix: 30 },
  arpeggiator: { enabled: true, direction: 'up', division: '1/16', steps: 4, cascade: 35, shimmer: 0, mix: 100 },
});

// Baseline = all 8 faceplate C2 modules individually disabled (C2_MODULE_KEYS, the same set the harness exposes).
const allDisabled = () => Object.fromEntries(
  C2_MODULE_KEYS.map((k) => [k, { ...(RACK_MODULES[k] || {}), enabled: false }])
);

const maxAbsDiff = (a, b) => {
  let m = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(a[i] - b[i]));
  return m;
};

describe('Sub-C EOSS: RAW zero-bleed parity (rackBypassed vs 8 C2 modules disabled)', () => {
  beforeAll(() => installAudioStub());
  afterAll(() => {
    removeAudioStub();
    useAppStore.setState({ rackBypassed: false });
  });

  it('stock psr-vela: rackBypassed: true matches all 8 C2 insert modules individually disabled (maxDiff < 1e-6)', async () => {
    const { synth: rawSynth } = createEossSynth();
    const rawTrack = makeTrack({ id: 'raw-parity-bypass', mappingModules: { ...RACK_MODULES } });
    const [rawL, rawR] = await renderStereo(rawSynth, rawTrack, { rackBypassed: true });

    const { synth: offSynth } = createEossSynth();
    const offTrack = makeTrack({ id: 'raw-parity-off', mappingModules: allDisabled() });
    const [offL, offR] = await renderStereo(offSynth, offTrack, { rackBypassed: false });

    expect(maxAbsDiff(rawL, offL), 'left channel maxDiff').toBeLessThan(1e-6);
    expect(maxAbsDiff(rawR, offR), 'right channel maxDiff').toBeLessThan(1e-6);
  });

  it('Vault custom_* sanitized buffer: rackBypassed: true matches all C2 modules disabled (maxDiff < 1e-6)', async () => {
    const { synth: rawSynth } = createEossSynth();
    const rawTrack = makeTrack({ id: 'raw-parity-vault-bypass', dataType: CUSTOM_ID, mappingModules: { ...RACK_MODULES } });
    const [rawL, rawR] = await renderStereo(rawSynth, rawTrack, { rackBypassed: true });

    const { synth: offSynth } = createEossSynth();
    const offTrack = makeTrack({ id: 'raw-parity-vault-off', dataType: CUSTOM_ID, mappingModules: allDisabled() });
    const [offL, offR] = await renderStereo(offSynth, offTrack, { rackBypassed: false });

    expect(maxAbsDiff(rawL, offL), 'left channel maxDiff').toBeLessThan(1e-6);
    expect(maxAbsDiff(rawR, offR), 'right channel maxDiff').toBeLessThan(1e-6);
  });

  it('stock psr-vela all C2 off (FX ACTIVE): stockRawRoute holds the RAW 0.25 per-channel peak with L === R', async () => {
    const { synth } = createEossSynth();
    const track = makeTrack({ id: 'raw-parity-stock-peak', mappingModules: allDisabled() });
    const [L, R] = await renderStereo(synth, track, { rackBypassed: false });
    let peakL = 0;
    let peakR = 0;
    for (let i = 0; i < L.length; i++) {
      peakL = Math.max(peakL, Math.abs(L[i]));
      peakR = Math.max(peakR, Math.abs(R[i]));
    }
    expect(Math.abs(peakL - 0.25), 'left channel peak').toBeLessThan(1e-4);
    expect(Math.abs(peakR - 0.25), 'right channel peak').toBeLessThan(1e-4);
    expect(maxAbsDiff(L, R), 'L vs R (centre pan)').toBeLessThan(1e-9);
  });

  it('stock psr-vela all C2 off: C1 Tilt +50% is applied on the stock route (differs from 0%, stays finite)', async () => {
    const render = async (tilt) => {
      const { synth } = createEossSynth();
      const track = { ...makeTrack({ id: `raw-parity-stock-tilt-${tilt}`, mappingModules: allDisabled() }), mixer: { tilt } };
      const [left] = await renderStereo(synth, track, { rackBypassed: false });
      return left;
    };
    const flat = await render(0);
    const tilted = await render(50);
    expect(maxAbsDiff(flat, tilted), 'tilt 50 vs tilt 0 maxDiff').toBeGreaterThan(1e-3);
    for (let i = 0; i < tilted.length; i++) expect(Number.isFinite(tilted[i])).toBe(true);
  });

  it('Option 1: all C2 muted + toggling [ RAW ] / [ FX ACTIVE ] leaves the audio unchanged with C1 Tilt +50%', async () => {
    const render = async (rackBypassed) => {
      const { synth } = createEossSynth();
      const track = { ...makeTrack({ id: `raw-toggle-tilt-${rackBypassed}`, mappingModules: allDisabled() }), mixer: { tilt: 50 } };
      return renderStereo(synth, track, { rackBypassed });
    };
    const [fxL, fxR] = await render(false);
    const [rawL, rawR] = await render(true);
    expect(maxAbsDiff(rawL, fxL), 'left channel toggle maxDiff').toBeLessThan(1e-6);
    expect(maxAbsDiff(rawR, fxR), 'right channel toggle maxDiff').toBeLessThan(1e-6);
  });
});
