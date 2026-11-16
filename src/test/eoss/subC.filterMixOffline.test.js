/**
 * RFC-016 05 FILTER DRY/WET offline parity: mix=0 with aggressive lowpass + VOCAL WAH (Sound Shaper) active
 * must render identically to filter.enabled=false (delta < 1e-6). mix=100 stays bit-identical to the v1.0 path.
 */
import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import { useAppStore } from '../../store/useAppStore.js';
import { installAudioStub, removeAudioStub, createEossSynth, makeTrack, renderStereo } from '../utils/eossHarness.js';

const TOL = 1e-6;
const SHAPER_ON = { enabled: true, preset: '4/4', stepDiv: '1/4', steps: [1, 0, 1, 0, 1, 0, 1, 0], contour: 'pluck', rate: 0.35, depth: 0.65 };
// Same lowpass values as the proven subC.dryWetMix fixture (800 Hz / Q 2); cutoff 200 / Q 10 rendered silent offline.
const AGGRESSIVE = { enabled: true, mode: 'lowpass', cutoff: 800, resonance: 2, soundShaper: SHAPER_ON };

const maxAbsDiff = (a, b) => {
  let m = 0;
  for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i]));
  return m;
};

const FILTER_FIXTURE = (overrides) => ({ filter: { ...AGGRESSIVE, ...overrides } });

describe('05 FILTER DRY/WET offline parity (mix=0 === enabled=false)', () => {
  beforeAll(() => { installAudioStub(); });
  afterAll(() => { removeAudioStub(); useAppStore.setState({ rackBypassed: false }); });
  afterEach(() => { useAppStore.setState({ rackBypassed: false }); });

  it('mix=0 (enabled=true) renders identical to enabled=false with lowpass + VOCAL WAH active (delta < 1e-6)', async () => {
    const { synth: a } = createEossSynth();
    const [zeroL, zeroR] = await renderStereo(a, makeTrack({ id: 'flt-zero', mappingModules: FILTER_FIXTURE({ enabled: true, mix: 0 }) }), { rackBypassed: false });
    const { synth: b } = createEossSynth();
    const [offL, offR] = await renderStereo(b, makeTrack({ id: 'flt-off', mappingModules: FILTER_FIXTURE({ enabled: false, mix: 0 }) }), { rackBypassed: false });
    expect(maxAbsDiff(zeroL, offL)).toBeLessThan(TOL);
    expect(maxAbsDiff(zeroR, offR)).toBeLessThan(TOL);
  });

  it('mix=100 (fully wet) is bit-identical to the omitted-mix (v1.0) path (delta < 1e-6)', async () => {
    const { synth: a } = createEossSynth();
    const [refL] = await renderStereo(a, makeTrack({ id: 'flt-ref', mappingModules: FILTER_FIXTURE({ mix: undefined }) }), { rackBypassed: false });
    const { synth: b } = createEossSynth();
    const [wetL] = await renderStereo(b, makeTrack({ id: 'flt-100', mappingModules: FILTER_FIXTURE({ mix: 100 }) }), { rackBypassed: false });
    expect(maxAbsDiff(refL, wetL)).toBeLessThan(TOL);
  });

  it('mix=0 differs from mix=100 (filter audibly engaged) when the Sound Shaper is active', async () => {
    const { synth: a } = createEossSynth();
    const [wetL] = await renderStereo(a, makeTrack({ id: 'flt-w', mappingModules: FILTER_FIXTURE({ mix: 100 }) }), { rackBypassed: false });
    const { synth: b } = createEossSynth();
    const [dryL] = await renderStereo(b, makeTrack({ id: 'flt-d', mappingModules: FILTER_FIXTURE({ mix: 0 }) }), { rackBypassed: false });
    expect(maxAbsDiff(wetL, dryL)).toBeGreaterThan(1e-4);
  });

  it('mix=50 blend lies between mix=0 and mix=100 with VOCAL WAH active', async () => {
    const { synth: a } = createEossSynth();
    const [wetL] = await renderStereo(a, makeTrack({ id: 'flt-pw', mappingModules: FILTER_FIXTURE({ mix: 100 }) }), { rackBypassed: false });
    const { synth: b } = createEossSynth();
    const [dryL] = await renderStereo(b, makeTrack({ id: 'flt-pd', mappingModules: FILTER_FIXTURE({ mix: 0 }) }), { rackBypassed: false });
    const { synth: c } = createEossSynth();
    const [halfL] = await renderStereo(c, makeTrack({ id: 'flt-ph', mappingModules: FILTER_FIXTURE({ mix: 50 }) }), { rackBypassed: false });
    expect(maxAbsDiff(halfL, wetL)).toBeGreaterThan(1e-5);
    expect(maxAbsDiff(halfL, dryL)).toBeGreaterThan(1e-5);
  });
});
