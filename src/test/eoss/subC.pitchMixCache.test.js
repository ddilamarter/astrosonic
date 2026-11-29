/**
 * 02 PITCH mix release cache (offline): a DRY/WET-only edit reuses the cached shifted render and re-blends only
 * (zero re-renders), a non-mix edit invalidates it, and the cached output is bit-identical to a fresh render.
 * HARMONIC exciter tracks stay bit-identical (maxDiff === 0) across the cache path.
 */
import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import { useAppStore } from '../../store/useAppStore.js';
import { SynthEngine } from '../../dsp/synth-engine.js';
import { installAudioStub, removeAudioStub, createEossSynth, makeTrack, renderStereo } from '../utils/eossHarness.js';

const SHAPER_ON = { enabled: true, preset: '4/4', stepDiv: '1/4', steps: [1, 0, 1, 0, 1, 0, 1, 0], contour: 'pluck', rate: 0.35, depth: 0.65 };

const maxAbsDiff = (a, b) => {
  let m = 0;
  for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i]));
  return m;
};

const PITCH = (mix, extra = {}) => ({
  pitch: { enabled: true, register: 1, depth: 60, glide: 0, glideMode: 'glide', mix, soundShaper: { ...SHAPER_ON }, ...extra },
});

describe('02 PITCH mix release: wet-render cache + HARMONIC bit-identical guard', () => {
  beforeAll(() => { installAudioStub(); });
  afterAll(() => { removeAudioStub(); useAppStore.setState({ rackBypassed: false }); });
  afterEach(() => { vi.restoreAllMocks(); useAppStore.setState({ rackBypassed: false }); });

  it('mix-only edit re-blends from the cached render (zero wet/dry re-renders)', async () => {
    const { synth } = createEossSynth();
    await renderStereo(synth, makeTrack({ id: 'pc-mix', mappingModules: PITCH(60) }), { rackBypassed: false });
    const spy = vi.spyOn(synth, '_renderTrackPCM');
    await renderStereo(synth, makeTrack({ id: 'pc-mix', mappingModules: PITCH(30) }), { rackBypassed: false });
    expect(spy).toHaveBeenCalledTimes(0);
  });

  it('mix-only cached output is bit-identical to a fresh render at the same mix', async () => {
    const { synth: warm } = createEossSynth();
    await renderStereo(warm, makeTrack({ id: 'pc-b', mappingModules: PITCH(60) }), { rackBypassed: false });
    const [cached] = await renderStereo(warm, makeTrack({ id: 'pc-b', mappingModules: PITCH(30) }), { rackBypassed: false });
    const { synth: fresh } = createEossSynth();
    const [direct] = await renderStereo(fresh, makeTrack({ id: 'pc-b', mappingModules: PITCH(30) }), { rackBypassed: false });
    expect(maxAbsDiff(cached, direct)).toBe(0);
  });

  it('a non-mix pitch edit invalidates the cache and re-renders the wet PCM', async () => {
    const { synth } = createEossSynth();
    await renderStereo(synth, makeTrack({ id: 'pc-dep', mappingModules: PITCH(60) }), { rackBypassed: false });
    const spy = vi.spyOn(synth, '_renderTrackPCM');
    await renderStereo(synth, makeTrack({ id: 'pc-dep', mappingModules: PITCH(60, { depth: 80 }) }), { rackBypassed: false });
    expect(spy.mock.calls.length).toBeGreaterThanOrEqual(1);
  });

  it('HARMONIC exciter track stays bit-identical (maxDiff === 0) across the PITCH mix cache path', async () => {
    const harmonic = (mix) => ({ ...makeTrack({ id: 'pc-h', mappingModules: PITCH(mix) }), exciterMode: 'harmonic' });
    const { synth: warm } = createEossSynth();
    await renderStereo(warm, harmonic(100), { rackBypassed: false });
    const [cached] = await renderStereo(warm, harmonic(40), { rackBypassed: false });
    const { synth: fresh } = createEossSynth();
    const [direct] = await renderStereo(fresh, harmonic(40), { rackBypassed: false });
    expect(maxAbsDiff(cached, direct)).toBe(0);
  });

  it('SynthEngine exposes the mix cache helpers', () => {
    expect(typeof SynthEngine.prototype._pitchRawSignature).toBe('function');
    expect(typeof SynthEngine.prototype._renderPitchDryPCM).toBe('function');
  });
});
