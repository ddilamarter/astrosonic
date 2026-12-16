/**
 * 02 PITCH DRY/WET (offline parity): mix = 0 must equal pitch.enabled = false (unshifted dry PCM),
 * and mix = 1 must map to w = 0.01 (near-dry), never w = 1.0. Real SynthEngine.generateTrackBuffer path.
 */
import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import { useAppStore } from '../../store/useAppStore.js';
import { installAudioStub, removeAudioStub, createEossSynth, makeTrack, renderStereo } from '../utils/eossHarness.js';

const SHAPER_ON = { enabled: true, preset: '4/4', stepDiv: '1/4', steps: [1, 0, 1, 0, 1, 0, 1, 0], contour: 'pluck', rate: 0.35, depth: 0.65 };
const TOL = 1e-6;

const maxAbsDiff = (a, b) => {
  let m = 0;
  for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i]));
  return m;
};

const PITCH_FIXTURE = (overrides) => ({
  pitch: { enabled: true, register: 1, depth: 60, glide: 0, glideMode: 'glide', soundShaper: { ...SHAPER_ON }, ...overrides },
});

describe('02 PITCH DRY/WET offline parity (unshifted dry blend)', () => {
  beforeAll(() => { installAudioStub(); });
  afterAll(() => { removeAudioStub(); useAppStore.setState({ rackBypassed: false }); });
  afterEach(() => { useAppStore.setState({ rackBypassed: false }); });

  it('mix=0 matches pitch.enabled=false (delta < 1e-6)', async () => {
    const { synth: a } = createEossSynth();
    const [off] = await renderStereo(a, makeTrack({ id: 'p-off', mappingModules: PITCH_FIXTURE({ enabled: false, mix: 0 }) }), { rackBypassed: false });
    const { synth: b } = createEossSynth();
    const [zero] = await renderStereo(b, makeTrack({ id: 'p-zero', mappingModules: PITCH_FIXTURE({ mix: 0 }) }), { rackBypassed: false });
    expect(maxAbsDiff(off, zero)).toBeLessThan(TOL);
  });

  it('mix=1 is near-dry (w = 0.01), not fully wet (w = 1.0)', async () => {
    // Same-route reference: mix=0 on an enabled pitch module is counted as module-off and resolves to the stock RAW
    // route. To compare the blend weight on the identical FX calibration, the dry reference is forced onto the FX route
    // (stockRawRoute cleared) with pitch still enabled; wet and mix=1 both render on that same FX route.
    const { synth: a } = createEossSynth();
    const [wet] = await renderStereo(a, makeTrack({ id: 'p-wet', mappingModules: PITCH_FIXTURE({ mix: 100 }) }), { rackBypassed: false });
    const { synth: b } = createEossSynth();
    const bConfig = b._buildTrackConfig.bind(b);
    b._buildTrackConfig = (track, globalConfig) => ({ ...bConfig(track, globalConfig), stockRawRoute: false });
    const [dry] = await renderStereo(b, makeTrack({ id: 'p-dry', mappingModules: PITCH_FIXTURE({ mix: 0 }) }), { rackBypassed: false });
    const { synth: c } = createEossSynth();
    const [one] = await renderStereo(c, makeTrack({ id: 'p-one', mappingModules: PITCH_FIXTURE({ mix: 1 }) }), { rackBypassed: false });
    const full = maxAbsDiff(wet, dry);
    expect(full).toBeGreaterThan(1e-4);
    expect(maxAbsDiff(one, dry)).toBeLessThanOrEqual(0.011 * full + 1e-9);
  });
});
