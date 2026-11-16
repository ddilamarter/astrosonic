/**
 * Sub-C EOSS: User Vault custom assets keep their saved metadata.recipe under RAW bypass, while Factory
 * Stock stays on the neutral RAW recipe. Also covers the StagingBay save path (buildRecord).
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import { getCustomDataset } from '../../store/customDatasetDb.js';
import { renderRawLoopBuffer } from '../../dsp/raw-renderer.js';
import { measureRmsDb, estimateFundamentalHz } from '../utils/dspAnalyzer.js';
import { useAppStore } from '../../store/useAppStore.js';
import { buildRecord } from '../../components/archetypes/StagingBay/useLiveVault.js';
import { DEFAULT_PARAMS } from '../../components/archetypes/StagingBay/sanitizerDsp.js';
import {
  installAudioStub, removeAudioStub, createEossSynth, makeTrack, renderStereo
} from '../utils/eossHarness.js';

// Vault double (IndexedDB is unavailable in jsdom); each test sets the record it wants.
vi.mock('../../store/customDatasetDb.js', async (importOriginal) => ({
  ...(await importOriginal()),
  getCustomDataset: vi.fn(async () => null),
  saveCustomDataset: vi.fn(async () => true)
}));

// Spy on the shared RAW renderer so we can assert the recipe the bypass path hands it.
vi.mock('../../dsp/raw-renderer.js', async (importOriginal) => {
  const mod = await importOriginal();
  return { ...mod, renderRawLoopBuffer: vi.fn(mod.renderRawLoopBuffer) };
});

const SAMPLES = Float32Array.from({ length: 64 }, (_, i) => 0.5 + 0.4 * Math.sin(i / 5));
const CUSTOM_ID = 'custom_bench_bass';
const BASS_RECIPE = { register: 'bass', quantize: 'continuous', floorHz: 80, ceilHz: 800, playLength: 4 };

const customRecord = (recipe) => ({
  id: CUSTOM_ID,
  metadata: { id: CUSTOM_ID, title: 'Bench Bass', archetype: 'event-sweep', periodMs: 1000, recipe },
  samples: SAMPLES
});

describe('Sub-C EOSS: StagingBay buildRecord persists prepared samples + recipe', () => {
  it('stores prepared samples and metadata.recipe (register, floorHz, ceilHz)', () => {
    const params = { ...DEFAULT_PARAMS, floorHz: 80, ceilHz: 800 };
    const asset = {
      id: CUSTOM_ID,
      displayName: 'Bench Bass',
      description: '',
      archetype: 'event-sweep',
      periodMs: 1000,
      params,
      columns: { value: Array.from({ length: 64 }, (_, i) => 0.5 + 0.4 * Math.sin(i / 5)) }
    };
    const { id, metadata, values } = buildRecord(asset);
    expect(id).toBe(CUSTOM_ID);
    expect(values).toBeInstanceOf(Float32Array);
    expect(values.length).toBeGreaterThan(0);
    expect(metadata.recipe.floorHz).toBe(80);
    expect(metadata.recipe.ceilHz).toBe(800);
    expect(typeof metadata.recipe.register).toBe('string');
  });
});

describe('Sub-C EOSS: SynthEngine RAW bypass honours saved custom recipe', () => {
  let renderSpy;

  beforeAll(async () => {
    installAudioStub();
    renderSpy = renderRawLoopBuffer;
  });

  afterAll(() => {
    removeAudioStub();
  });

  beforeEach(() => {
    renderSpy.mockClear();
    getCustomDataset.mockReset();
  });

  it('custom asset with register bass keeps its saved recipe when rackBypassed is true', async () => {
    getCustomDataset.mockImplementation(async () => customRecord(BASS_RECIPE));
    const { synth } = createEossSynth();
    const track = makeTrack({ id: 'custom-bass-track', dataType: CUSTOM_ID });
    const [left] = await renderStereo(synth, track, { rackBypassed: true });
    const recipeArg = renderSpy.mock.calls.at(-1)[0].recipe;
    expect(recipeArg).toMatchObject({ register: 'bass', floorHz: 80, ceilHz: 800 });
    expect(measureRmsDb(left)).toBeGreaterThan(-60);
  });

  it('Factory Stock dataset still uses the neutral RAW recipe (mid) when rackBypassed is true', async () => {
    getCustomDataset.mockImplementation(async () => null);
    const { synth } = createEossSynth();
    const track = makeTrack({ id: 'stock-track', dataType: 'psr-vela' });
    await renderStereo(synth, track, { rackBypassed: true });
    const recipeArg = renderSpy.mock.calls.at(-1)[0].recipe;
    expect(recipeArg).toBeNull();
  });

// Gated sub recipe: 16 silent head samples (below GATE_LEVEL) then a rising ramp; no floorHz/ceilHz so register drives Hz.
const SUB_GATE_RECIPE = { register: 'sub', quantize: 'continuous', gate: true, bars: 4 };
const RAMP = Float32Array.from({ length: 64 }, (_, i) => (i < 16 ? 0 : 0.1 + (0.9 * (i - 16)) / 47));
const silentFraction = (buf) => buf.filter((x) => Math.abs(x) < 1e-9).length / buf.length;
const recordFor = (recipe) => ({
  id: CUSTOM_ID,
  metadata: { id: CUSTOM_ID, title: 'Bench Bass', archetype: 'event-sweep', periodMs: 1000, isCustom: true, ...(recipe ? { recipe } : {}) },
  samples: RAMP
});

describe('Sub-C EOSS: custom recipe assigned from Vault drives RAW bypass and FX (modules off)', () => {
  beforeAll(() => installAudioStub());
  afterAll(() => removeAudioStub());
  beforeEach(() => getCustomDataset.mockReset());

  const renderLeft = async (recipe, rackBypassed) => {
    getCustomDataset.mockImplementation(async () => recordFor(recipe));
    const { synth } = createEossSynth();
    const track = makeTrack({ id: 'custom-recipe-track', dataType: CUSTOM_ID });
    const [left] = await renderStereo(synth, track, { rackBypassed });
    return left;
  };

  it('preserves metadata.recipe on the store track when assigned from the Vault', () => {
    const s = useAppStore.getState();
    s.registerCustomDataset({ id: CUSTOM_ID, title: 'Bench Bass', archetype: 'event-sweep', periodMs: 1000, recipe: SUB_GATE_RECIPE });
    const trackId = s.tracks[0].id;
    s.setTrackDataType(trackId, CUSTOM_ID);
    const track = useAppStore.getState().tracks.find((t) => t.id === trackId);
    expect(track.metadata.recipe).toMatchObject({ register: 'sub', gate: true });
    expect(track.metadata.isCustom).toBe(true);
  });

  it('RAW bypass: sub + gate renders lower dominant Hz with gated silence vs the mid default', async () => {
    const subL = await renderLeft(SUB_GATE_RECIPE, true);
    const midL = await renderLeft(null, true);
    expect(estimateFundamentalHz(subL)).toBeLessThan(estimateFundamentalHz(midL) * 0.6);
    expect(silentFraction(subL)).toBeGreaterThan(0.2);
    expect(silentFraction(midL)).toBeLessThan(0.05);
  });

  it('FX with C2 modules off: sub + gate keeps the saved register and gate', async () => {
    const subL = await renderLeft(SUB_GATE_RECIPE, false);
    const midL = await renderLeft(null, false);
    expect(estimateFundamentalHz(subL)).toBeLessThan(estimateFundamentalHz(midL) * 0.6);
    expect(silentFraction(subL)).toBeGreaterThan(0.2);
  });
});

});
