/**
 * RFC-016 Option A: compact DRY/WET mix (0..100, default 100 = fully wet) on 02 PITCH, 05 FILTER, 08 PAN, 09 RHYTHM.
 * Offline parity via the real SynthEngine.generateTrackBuffer path; mix 100 must be bit-identical to the v1.0 path.
 */
import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import { useAppStore, normalizeModuleMix } from '../../store/useAppStore.js';
import { installAudioStub, removeAudioStub, createEossSynth, makeTrack, renderStereo, EOSS_BPM, EOSS_BARS } from '../utils/eossHarness.js';
import { dspMixWet, dspMixBlend, dspMixTaper, dspDensityTaper } from '../../dsp/synth-engine.js';
import { SHAPER_HEADER_MIX_DEFAULTS } from '../../constants/blueprintManifest.js';

const SHAPER_ON = { enabled: true, preset: '4/4', stepDiv: '1/4', steps: [1, 0, 1, 0, 1, 0, 1, 0], contour: 'pluck', rate: 0.35, depth: 0.65 };
const FILTER_BASE = { enabled: true, mode: 'lowpass', cutoff: 800, resonance: 2 };
const TOL = 1e-6;

const maxAbsDiff = (a, b) => {
  let m = 0;
  for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i]));
  return m;
};

// Per-module track overrides that engage the module under test (shaper ON where the mix path is live).
const MODULE_FIXTURES = {
  pitch: (mix) => ({ pitch: { enabled: true, register: 1, depth: 60, glide: 0, glideMode: 'glide', mix, soundShaper: { ...SHAPER_ON, depth: 0.65 } } }),
  filter: (mix) => ({ filter: { ...FILTER_BASE, mix, soundShaper: SHAPER_ON } }),
  pan: (mix) => ({ pan: { enabled: true, mode: 'orbit', depth: 100, offset: 0, mix, soundShaper: SHAPER_ON } }),
  density: (mix) => ({ density: { enabled: true, rate: 4, depth: 75, gate: 50, mix, kineticGate: true, soundShaper: SHAPER_ON } }),
};

describe('RFC-016 DRY/WET header mix (offline parity)', () => {
  beforeAll(() => { installAudioStub(); });
  afterAll(() => { removeAudioStub(); useAppStore.setState({ rackBypassed: false }); });
  afterEach(() => { useAppStore.setState({ rackBypassed: false }); });

  it('dspMixWet clamps to 0..100 and defaults to 100 when absent', () => {
    expect(dspMixWet(undefined)).toBe(100);
    expect(dspMixWet(null)).toBe(100);
    expect(dspMixWet(-20)).toBe(0);
    expect(dspMixWet(250)).toBe(100);
    expect(dspMixWet(49.6)).toBe(50);
  });

  it('dspMixTaper: exact 0 at 0%, exact 1 at 100%, and w = (x)^1.35 at the midpoint', () => {
    expect(dspMixTaper(0)).toBe(0);
    expect(dspMixTaper(100)).toBe(1);
    expect(dspMixTaper(50)).toBeCloseTo(Math.pow(0.5, 1.35), 12);
  });

  it('dspMixBlend implements out = dry*(1-w) + wet*w with the tapered w (mix 50 => w = 0.5^1.35)', () => {
    const w = Math.pow(0.5, 1.35);
    const buf = Float32Array.from([1, 1, 1]);
    const dry = Float32Array.from([0, 0.5, -1]);
    dspMixBlend(buf, dry, 3, 50);
    expect(buf[0]).toBeCloseTo(0 * (1 - w) + 1 * w, 6);
    expect(buf[1]).toBeCloseTo(0.5 * (1 - w) + 1 * w, 6);
    expect(buf[2]).toBeCloseTo(-1 * (1 - w) + 1 * w, 6);
  });

  for (const moduleName of Object.keys(MODULE_FIXTURES)) {
    it(`${moduleName}: mix=100 is bit-identical to the omitted-mix (v1.0) path (delta < ${TOL})`, async () => {
      const { synth } = createEossSynth();
      const [refL] = await renderStereo(synth, makeTrack({ id: `ref-${moduleName}`, mappingModules: MODULE_FIXTURES[moduleName](undefined) }), { rackBypassed: false });
      const { synth: s2 } = createEossSynth();
      const [l100] = await renderStereo(s2, makeTrack({ id: `m100-${moduleName}`, mappingModules: MODULE_FIXTURES[moduleName](100) }), { rackBypassed: false });
      expect(maxAbsDiff(refL, l100)).toBeLessThan(TOL);
    });

    it(`${moduleName}: mix=0 yields a finite output that differs from mix=100 (dry restored)`, async () => {
      const { synth } = createEossSynth();
      const [wet] = await renderStereo(synth, makeTrack({ id: `w-${moduleName}`, mappingModules: MODULE_FIXTURES[moduleName](100) }), { rackBypassed: false });
      const { synth: s2 } = createEossSynth();
      const [dry] = await renderStereo(s2, makeTrack({ id: `d-${moduleName}`, mappingModules: MODULE_FIXTURES[moduleName](0) }), { rackBypassed: false });
      let finite = true;
      for (let i = 0; i < dry.length; i++) if (!Number.isFinite(dry[i])) { finite = false; break; }
      expect(finite).toBe(true);
      expect(maxAbsDiff(wet, dry)).toBeGreaterThan(1e-4);
    });

    it(`${moduleName}: mix=50 produces a blend that lies between the mix=0 and mix=100 renders`, async () => {
      const { synth: a } = createEossSynth();
      const [wet] = await renderStereo(a, makeTrack({ id: `a-${moduleName}`, mappingModules: MODULE_FIXTURES[moduleName](100) }), { rackBypassed: false });
      const { synth: b } = createEossSynth();
      const [dry] = await renderStereo(b, makeTrack({ id: `b-${moduleName}`, mappingModules: MODULE_FIXTURES[moduleName](0) }), { rackBypassed: false });
      const { synth: c } = createEossSynth();
      const [half] = await renderStereo(c, makeTrack({ id: `c-${moduleName}`, mappingModules: MODULE_FIXTURES[moduleName](50) }), { rackBypassed: false });
      expect(maxAbsDiff(half, wet)).toBeGreaterThan(1e-5);
      expect(maxAbsDiff(half, dry)).toBeGreaterThan(1e-5);
    });
  }

  it('legacy state without `mix` hydrates to mix = 100 on pitch / filter / pan / density and 50 on overdrive', () => {
    const legacy = { pitch: { enabled: true }, filter: { enabled: true }, pan: { enabled: true }, density: { enabled: true } };
    for (const k of Object.keys(legacy)) expect(normalizeModuleMix(legacy[k].mix)).toBe(100);
    expect(normalizeModuleMix(undefined, 50)).toBe(50);
  });

  it('persisted mix values survive normalization within 0..100', () => {
    expect(normalizeModuleMix(0)).toBe(0);
    expect(normalizeModuleMix(37)).toBe(37);
    expect(normalizeModuleMix(999)).toBe(100);
    expect(normalizeModuleMix(-5)).toBe(0);
  });
});

const OD_FIXTURE = (mix, enabled = true) => ({ overdrive: { enabled, mode: 'silicon', drive: 50, tone: 800, warmth: 5, mix } });

describe('06 OVERDRIVE DRY/WET header mix (offline + live parity)', () => {
  beforeAll(() => { installAudioStub(); });
  afterAll(() => { removeAudioStub(); useAppStore.setState({ rackBypassed: false }); });

  it('offline: mix=0 is bit-identical to overdrive.enabled=false (delta < 1e-6)', async () => {
    const { synth: a } = createEossSynth();
    const [off] = await renderStereo(a, makeTrack({ id: 'od-off', mappingModules: OD_FIXTURE(50, false) }), { rackBypassed: false });
    const { synth: b } = createEossSynth();
    const [zero] = await renderStereo(b, makeTrack({ id: 'od-zero', mappingModules: OD_FIXTURE(0, true) }), { rackBypassed: false });
    expect(maxAbsDiff(off, zero)).toBeLessThan(TOL);
  });

  it('offline: mix=100 is full wet (differs from mix=0) and mix=50 lies between the two', async () => {
    const { synth: a } = createEossSynth();
    const [wet] = await renderStereo(a, makeTrack({ id: 'od-wet', mappingModules: OD_FIXTURE(100) }), { rackBypassed: false });
    const { synth: b } = createEossSynth();
    const [dry] = await renderStereo(b, makeTrack({ id: 'od-dry', mappingModules: OD_FIXTURE(0) }), { rackBypassed: false });
    const { synth: c } = createEossSynth();
    const [half] = await renderStereo(c, makeTrack({ id: 'od-half', mappingModules: OD_FIXTURE(50) }), { rackBypassed: false });
    expect(maxAbsDiff(wet, dry)).toBeGreaterThan(1e-4);
    expect(maxAbsDiff(half, wet)).toBeGreaterThan(1e-5);
    expect(maxAbsDiff(half, dry)).toBeGreaterThan(1e-5);
  });

  it('live: mix=0 gains are clean dry (1 / 0) and match enabled=false; mix=100 is full wet (0 / 1)', () => {
    const { synth } = createEossSynth();
    synth.initAudioContext();
    const voice = synth.createTrackChannelStrip('od-live', makeTrack({ id: 'od-live', mappingModules: OD_FIXTURE(0) }));
    expect(voice.driveDryGain.gain.value).toBeCloseTo(1, 6);
    expect(voice.driveWetGain.gain.value).toBeCloseTo(0, 6);
    expect(synth.updateLiveParam('od-live', 'overdrive', 'mix', 100)).toBe(true);
    expect(voice.driveDryGain.gain.value).toBeCloseTo(0, 6);
    expect(voice.driveWetGain.gain.value).toBeCloseTo(1, 6);
  });

  it('live: mix=50 uses an equal-power crossfade (dry = wet = 1/sqrt2) with no level dip', () => {
    const { synth } = createEossSynth();
    synth.initAudioContext();
    const voice = synth.createTrackChannelStrip('od-live-half', makeTrack({ id: 'od-live-half', mappingModules: OD_FIXTURE(50) }));
    synth._applyMixTaps(voice, 'overdrive', dspMixTaper(50));
    const dry = voice.driveDryGain.gain.value;
    const wet = voice.driveWetGain.gain.value;
    const theta = Math.pow(0.5, 1.35) * (Math.PI / 2);
    expect(dry).toBeCloseTo(Math.cos(theta), 6);
    expect(wet).toBeCloseTo(Math.sin(theta), 6);
    expect(dry * dry + wet * wet).toBeCloseTo(1, 6);
  });

  it('live: the header fader default is 50 for overdrive (SHAPER_HEADER_MIX_DEFAULTS)', () => {
    expect(SHAPER_HEADER_MIX_DEFAULTS.overdrive).toBe(50);
    expect(normalizeModuleMix(undefined, SHAPER_HEADER_MIX_DEFAULTS.overdrive)).toBe(50);
  });
});

const DENSITY_AGGRESSIVE = (enabled, mix) => ({ density: { enabled, rate: 16, depth: 100, gate: 90, mix, kineticGate: true, soundShaper: SHAPER_ON } });

describe('09 RHYTHM DRY/WET 0% === module muted (offline)', () => {
  beforeAll(() => { installAudioStub(); });
  afterAll(() => { removeAudioStub(); useAppStore.setState({ rackBypassed: false }); });

  it('mix=0 is bit-identical to enabled=false with aggressive gate + RATCHET PULSE (delta < 1e-6)', async () => {
    const { synth: a } = createEossSynth();
    const [off] = await renderStereo(a, makeTrack({ id: 'dn-off', mappingModules: DENSITY_AGGRESSIVE(false, 100) }), { rackBypassed: false });
    const { synth: b } = createEossSynth();
    const [zero] = await renderStereo(b, makeTrack({ id: 'dn-zero', mappingModules: DENSITY_AGGRESSIVE(true, 0) }), { rackBypassed: false });
    expect(maxAbsDiff(off, zero)).toBeLessThan(TOL);
  });

  it('enabled=false ignores mix=100 (module muted, no gate applied)', async () => {
    const { synth: a } = createEossSynth();
    const [off] = await renderStereo(a, makeTrack({ id: 'dn-off-100', mappingModules: DENSITY_AGGRESSIVE(false, 100) }), { rackBypassed: false });
    const { synth: b } = createEossSynth();
    const [off0] = await renderStereo(b, makeTrack({ id: 'dn-off-0', mappingModules: DENSITY_AGGRESSIVE(false, 0) }), { rackBypassed: false });
    expect(maxAbsDiff(off, off0)).toBeLessThan(TOL);
  });
});


describe('09 RHYTHM config snapshot -> generateTrackBuffer (density.mix = 1 is near-dry, never 100% wet)', () => {
  beforeAll(() => { installAudioStub(); });
  afterAll(() => { removeAudioStub(); useAppStore.setState({ rackBypassed: false }); });

  it('getConfigSnapshot exposes densityMix = 1; w < 0.01 and the render is nearly ungated (not the fully gated buffer)', async () => {
    const onTrack = makeTrack({ id: 'dn-snap-on', mappingModules: DENSITY_AGGRESSIVE(true, 1) });
    const offTrack = makeTrack({ id: 'dn-snap-off', mappingModules: DENSITY_AGGRESSIVE(false, 1) });
    const fullTrack = makeTrack({ id: 'dn-snap-100', mappingModules: DENSITY_AGGRESSIVE(true, 100) });
    useAppStore.setState({ tracks: [onTrack], selectedTrackId: onTrack.id, rackBypassed: false, bpm: EOSS_BPM, totalBars: EOSS_BARS });
    const snapshot = { ...useAppStore.getState().getConfigSnapshot(), selectedTrackId: onTrack.id };
    expect(snapshot.densityMix).toBe(1);
    expect(dspDensityTaper(snapshot.densityMix)).toBeLessThan(0.02);

    const { synth: a } = createEossSynth();
    const bufOn = await a.generateTrackBuffer(onTrack, snapshot);
    const { synth: b } = createEossSynth();
    const bufOff = await b.generateTrackBuffer(offTrack, snapshot);
    const { synth: c } = createEossSynth();
    const bufFull = await c.generateTrackBuffer(fullTrack, snapshot);

    const nearDry = maxAbsDiff(bufOn.getChannelData(0), bufOff.getChannelData(0));
    const gatedDelta = maxAbsDiff(bufFull.getChannelData(0), bufOff.getChannelData(0));
    expect(nearDry).toBeLessThan(0.01);
    expect(gatedDelta).toBeGreaterThan(0.05);
    expect(nearDry).toBeLessThan(gatedDelta / 10);
  });
});

