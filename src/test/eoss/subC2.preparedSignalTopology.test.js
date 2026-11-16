/**
 * Sub-C2 EOSS: a prepared SUB custom dataset (floorHz 20, ceilHz 120) keeps its Edit Prep recipe from the
 * Zustand store all the way into SynthEngine, and its dominant energy stays in the SUB band under both
 * C2 [ RAW ] bypass and C2 [ FX ACTIVE ] with every module powered off. Factory Stock stays unchanged.
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import { getCustomDataset } from '../../store/customDatasetDb.js';
import { useAppStore } from '../../store/useAppStore.js';
import { spectralCentroidHz, spectralPeakHz, measureResidualDb } from '../utils/dspAnalyzer.js';
import {
  installAudioStub, removeAudioStub, createEossSynth, renderStereo
} from '../utils/eossHarness.js';

// Vault double (IndexedDB is unavailable in jsdom); each test sets the record it wants.
vi.mock('../../store/customDatasetDb.js', async (importOriginal) => ({
  ...(await importOriginal()),
  getCustomDataset: vi.fn(async () => null),
  saveCustomDataset: vi.fn(async () => true)
}));

const CUSTOM_ID = 'custom_sub_bench';
const SUB_RECIPE = { register: 'sub', quantize: 'continuous', floorHz: 20, ceilHz: 120, bars: 4 };
const MID_RECIPE = { register: 'mid', quantize: 'continuous', floorHz: 220, ceilHz: 880, bars: 4 };
const RAMP = Float32Array.from({ length: 64 }, (_, i) => i / 63);

const recordFor = (recipe) => ({
  id: CUSTOM_ID,
  metadata: { id: CUSTOM_ID, title: 'Sub Bench', archetype: 'event-sweep', periodMs: 1000, isCustom: true, recipe },
  samples: RAMP
});

/** Registers the dataset from the Vault recipe, then assigns it through the real store action. */
const assignToTrack = (recipe) => {
  useAppStore.getState().registerCustomDataset({
    id: CUSTOM_ID, title: 'Sub Bench', archetype: 'event-sweep', periodMs: 1000, recipe
  });
  const trackId = useAppStore.getState().tracks[0].id;
  useAppStore.getState().setTrackDataType(trackId, CUSTOM_ID);
  return useAppStore.getState().tracks.find((t) => t.id === trackId);
};

/** Powers off every C2 mapping module on a store track (the all-modules-off FX state). */
const allModulesOff = (track) => ({
  ...track,
  mappingModules: Object.fromEntries(
    Object.entries(track.mappingModules).map(([k, m]) => [k, { ...m, enabled: false }])
  )
});

const renderLeft = async (track, rackBypassed) => {
  const { synth } = createEossSynth();
  const [left] = await renderStereo(synth, track, { rackBypassed });
  return left;
};

describe('Sub-C2 EOSS: prepared SUB custom topology (store -> SynthEngine)', () => {
  beforeAll(() => installAudioStub());
  afterAll(() => removeAudioStub());
  beforeEach(() => {
    getCustomDataset.mockReset();
    useAppStore.setState({ rackBypassed: false });
  });

  it('setTrackDataType attaches metadata.recipe (floorHz 20, ceilHz 120) to the track', () => {
    const track = assignToTrack(SUB_RECIPE);
    expect(track.metadata.isCustom).toBe(true);
    expect(track.metadata.recipe).toMatchObject({ register: 'sub', floorHz: 20, ceilHz: 120 });
  });

  it('C2 [ RAW ] bypass: dominant energy sits in the SUB band (< 140 Hz), not MID', async () => {
    getCustomDataset.mockImplementation(async () => recordFor(SUB_RECIPE));
    const track = assignToTrack(SUB_RECIPE);
    const left = await renderLeft(track, true);
    expect(spectralCentroidHz(left)).toBeLessThan(140);
    expect(spectralPeakHz(left)).toBeLessThan(140);
  });

  it('C2 [ FX ACTIVE ] with all 8 modules off: dominant energy stays in the SUB band (< 140 Hz)', async () => {
    getCustomDataset.mockImplementation(async () => recordFor(SUB_RECIPE));
    const track = allModulesOff(assignToTrack(SUB_RECIPE));
    const left = await renderLeft(track, false);
    expect(spectralCentroidHz(left)).toBeLessThan(140);
    expect(spectralPeakHz(left)).toBeLessThan(140);
  });

  it('control: the same chain with a MID recipe (220-880 Hz) lands above 200 Hz, proving the discrimination', async () => {
    getCustomDataset.mockImplementation(async () => recordFor(MID_RECIPE));
    const track = allModulesOff(assignToTrack(MID_RECIPE));
    const left = await renderLeft(track, false);
    expect(spectralCentroidHz(left)).toBeGreaterThan(200);
  });

  it('Factory Stock under rackBypassed stays unchanged: no track metadata and a deterministic render', async () => {
    getCustomDataset.mockImplementation(async () => null);
    const trackId = useAppStore.getState().tracks[0].id;
    useAppStore.getState().setTrackDataType(trackId, 'psr-vela');
    const track = useAppStore.getState().tracks.find((t) => t.id === trackId);
    expect(track.metadata).toBeNull();
    const first = await renderLeft(track, true);
    const second = await renderLeft(track, true);
    expect(measureResidualDb(first, second)).toBeLessThan(-100);
  });
});
