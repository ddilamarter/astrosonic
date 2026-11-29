/**
 * 02 PITCH pre-shaper cache (offline): a shaper-only / [ INV ] / DRY/WET edit reuses the cached pre-shaper synthesis
 * and re-runs only the post-shaper stage. Output must be bit-identical (maxDiff === 0) to a fresh render, and the
 * HARMONIC exciter path must stay bit-identical across the same cache path.
 */
import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import { useAppStore } from '../../store/useAppStore.js';
import { SynthEngine } from '../../dsp/synth-engine.js';
import { installAudioStub, removeAudioStub, createEossSynth, makeTrack, renderStereo } from '../utils/eossHarness.js';

const SHAPER = (depth, extra = {}) => ({
  enabled: true, preset: '4/4', stepDiv: '1/4', steps: [1, 0, 1, 0, 1, 0, 1, 0], contour: 'pluck', rate: 0.35, depth, ...extra,
});
const PITCH = (mix, shaperDepth, extra = {}) => ({
  pitch: { enabled: true, register: 1, depth: 60, glide: 0, glideMode: 'glide', mix, soundShaper: SHAPER(shaperDepth), ...extra },
});

const maxAbsDiff = (a, b) => {
  let m = 0;
  for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i]));
  return m;
};

describe('02 PITCH pre-shaper cache: shaper-only edits are bit-identical to a fresh render', () => {
  beforeAll(() => { installAudioStub(); });
  afterAll(() => { removeAudioStub(); useAppStore.setState({ rackBypassed: false }); });
  afterEach(() => { vi.restoreAllMocks(); useAppStore.setState({ rackBypassed: false }); });

  it('[ INV ] (signed shaper depth flip) reuses the pre-shaper cache and matches a fresh render (maxDiff === 0)', async () => {
    const { synth: warm } = createEossSynth();
    await renderStereo(warm, makeTrack({ id: 'pz-inv', mappingModules: PITCH(100, 0.6) }), { rackBypassed: false });
    const spy = vi.spyOn(warm, '_renderTrackPCM');
    const [cached] = await renderStereo(warm, makeTrack({ id: 'pz-inv', mappingModules: PITCH(100, -0.6) }), { rackBypassed: false });
    expect(spy).toHaveBeenCalledTimes(0);
    const { synth: fresh } = createEossSynth();
    const [direct] = await renderStereo(fresh, makeTrack({ id: 'pz-inv', mappingModules: PITCH(100, -0.6) }), { rackBypassed: false });
    expect(maxAbsDiff(cached, direct)).toBe(0);
  });

  it('shaper depth edit with DRY/WET mix reuses the pre-shaper cache and matches a fresh render (maxDiff === 0)', async () => {
    const { synth: warm } = createEossSynth();
    await renderStereo(warm, makeTrack({ id: 'pz-mix', mappingModules: PITCH(100, 0.4) }), { rackBypassed: false });
    const [cached] = await renderStereo(warm, makeTrack({ id: 'pz-mix', mappingModules: PITCH(40, 0.7) }), { rackBypassed: false });
    const { synth: fresh } = createEossSynth();
    const [direct] = await renderStereo(fresh, makeTrack({ id: 'pz-mix', mappingModules: PITCH(40, 0.7) }), { rackBypassed: false });
    expect(maxAbsDiff(cached, direct)).toBe(0);
  });

  it('a pre-shaper edit (pitch depth) invalidates the cache and re-runs synthesis', async () => {
    const { synth } = createEossSynth();
    await renderStereo(synth, makeTrack({ id: 'pz-dep', mappingModules: PITCH(100, 0.6) }), { rackBypassed: false });
    const spy = vi.spyOn(synth, '_renderTrackPCM');
    await renderStereo(synth, makeTrack({ id: 'pz-dep', mappingModules: PITCH(100, 0.6, { depth: 80 }) }), { rackBypassed: false });
    expect(spy.mock.calls.length).toBeGreaterThanOrEqual(1);
  });

  it('HARMONIC exciter track stays bit-identical (maxDiff === 0) across the pre-shaper cache path', async () => {
    const harmonic = (shaperDepth) => ({ ...makeTrack({ id: 'pz-h', mappingModules: PITCH(100, shaperDepth) }), exciterMode: 'harmonic' });
    const { synth: warm } = createEossSynth();
    await renderStereo(warm, harmonic(0.5), { rackBypassed: false });
    const [cached] = await renderStereo(warm, harmonic(-0.5), { rackBypassed: false });
    const { synth: fresh } = createEossSynth();
    const [direct] = await renderStereo(fresh, harmonic(-0.5), { rackBypassed: false });
    expect(maxAbsDiff(cached, direct)).toBe(0);
  });

  it('glide edit at pitchMix < 100 invalidates the pre-shaper cache and re-runs synthesis', async () => {
    const { synth } = createEossSynth();
    await renderStereo(synth, makeTrack({ id: 'pz-gl', mappingModules: PITCH(40, 0.6) }), { rackBypassed: false });
    const spy = vi.spyOn(synth, '_renderTrackPCM');
    await renderStereo(synth, makeTrack({ id: 'pz-gl', mappingModules: PITCH(40, 0.6, { glide: 120 }) }), { rackBypassed: false });
    expect(spy.mock.calls.length).toBeGreaterThanOrEqual(1);
  });

  it('SynthEngine exposes the pre-shaper snapshot helper', () => {
    expect(typeof SynthEngine.prototype._snapshotPreShaperState).toBe('function');
  });
});
