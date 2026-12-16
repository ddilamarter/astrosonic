/**
 * Sub-C EOSS: RAW bypass matrix. Each C2 module enabled in FX ACTIVE
 * must collapse back onto the RAW baseline when rackBypassed = true.
 */
import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import { useAppStore } from '../../store/useAppStore.js';
import { measureRmsDb, estimateFundamentalHz, measureStereoWidth } from '../utils/dspAnalyzer.js';
import {
  installAudioStub, removeAudioStub, createEossSynth, makeTrack, renderStereo, EOSS_SR, C2_MODULE_KEYS
} from '../utils/eossHarness.js';

// Enabling payloads for each C2 module (store-default shapes, forced enabled).
const MODULE_ENABLE = Object.freeze({
  pitch: { enabled: true, register: 0, snap: 0, depth: 50, glide: 0, coarse: 0, fine: 0 },
  filter: { enabled: true, cutoff: 2500, resonance: 1.5 },
  overdrive: { enabled: true, mode: 'silicon', drive: 15, tone: 800, warmth: 5, mix: 50 },
  pan: { enabled: true, spread: 50, offset: 40 },
  delay: { enabled: true, time: '1/8', feedback: 30, mix: 30 },
  density: { enabled: true, rate: 4 },
  reverb: { enabled: true, mode: 'conv', irId: 'observatory', preDelay: 12, decay: 1.4, size: 35, lowCut: 150, mix: 25 },
  arpeggiator: { enabled: true, direction: 'up', division: '1/16', steps: 4, cascade: 35, shimmer: 0, mix: 100 }
});

// Live CV matrix (telemetry -> FLT Cutoff, a live destination in _modDestInfo): RAW must zero every CV attenuverter via _isRackBypassed().
const CV_MATRIX = Object.freeze({
  telemetry: { polarity: 'normal', targets: [{ dest: 'FLT Cutoff', depth: 100, muted: false }] }
});

const countNonFinite = (channel) => {
  let bad = 0;
  for (let i = 0; i < channel.length; i++) if (!Number.isFinite(channel[i])) bad++;
  return bad;
};

const maxAbsDiff = (a, b) => {
  let m = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(a[i] - b[i]));
  return m;
};

const buildTrack = (key) => makeTrack({ id: `matrix-${key}`, mappingModules: { [key]: MODULE_ENABLE[key] } });

describe('Sub-C EOSS bypass matrix: psr-vela RAW vs FX ACTIVE per C2 module', () => {
  let rawBaseline;

  beforeAll(async () => {
    installAudioStub();
    const { synth } = createEossSynth();
    const track = makeTrack({ id: 'raw-baseline' });
    rawBaseline = await renderStereo(synth, track, { rackBypassed: true });
  });

  afterAll(() => {
    removeAudioStub();
    useAppStore.setState({ rackBypassed: false });
  });

  afterEach(() => {
    useAppStore.setState({ rackBypassed: false });
  });

  it('baseline RAW render is non-silent and sized to the 4-bar loop', () => {
    const [left] = rawBaseline;
    expect(left.length).toBe(Math.floor(EOSS_SR * (4 * 4 * 60 / 120)));
    expect(measureRmsDb(left)).toBeGreaterThan(-60);
  });

  it.each([...C2_MODULE_KEYS])('%s enabled in FX ACTIVE engages the chain, and RAW collapses to the RAW baseline', async (key) => {
    const { synth } = createEossSynth();
    const track = buildTrack(key);
    const [rawL] = rawBaseline;

    // Step 1: FX ACTIVE. The render is asserted (not discarded): the module must audibly change the buffer.
    const [fxL] = await renderStereo(synth, track, { rackBypassed: false });
    expect(maxAbsDiff(fxL, rawL), 'FX ACTIVE must differ from RAW baseline').toBeGreaterThan(1e-4);

    // Step 2: RAW (rackBypassed: true) on the same track must collapse onto the baseline.
    const [testL, testR] = await renderStereo(synth, track, { rackBypassed: true });

    expect(Math.abs(measureRmsDb(testL) - measureRmsDb(rawL))).toBeLessThan(0.1);
    expect(Math.abs(estimateFundamentalHz(testL, EOSS_SR) - estimateFundamentalHz(rawL, EOSS_SR))).toBeLessThan(0.5);
    expect(measureStereoWidth(testL, testR)).toBeLessThan(0.0001);
  });

  // FX-engaged leg: every sample on both channels must be finite and the render must be non-silent.
  it.each([...C2_MODULE_KEYS])('%s FX ACTIVE render is finite and non-silent', async (key) => {
    const { synth } = createEossSynth();
    const [fxL, fxR] = await renderStereo(synth, buildTrack(key), { rackBypassed: false });
    expect(countNonFinite(fxL)).toBe(0);
    expect(countNonFinite(fxR)).toBe(0);
    expect(Number.isFinite(measureRmsDb(fxL))).toBe(true);
    expect(measureRmsDb(fxL)).toBeGreaterThan(-60);
  });

  it('live strip under RAW: C2 relay dry = 1.0 / wet = 0.0; CV bySource + attenuverters zeroed; FX restores depth', () => {
    const { synth } = createEossSynth();
    synth.initAudioContext();
    const track = makeTrack({ id: 'matrix-cv', modulationMatrix: CV_MATRIX });
    synth.createTrackChannelStrip(track.id, track);
    const voice = synth.trackVoices.get(track.id);
    expect(voice).toBeDefined();

    // FX control leg: the stored depth must be non-zero so the RAW zeroing below is meaningful.
    synth._syncVoiceFromTrack(voice, track, { rackBypassed: false, scale: 'cMinorPent' });
    synth.updateLiveModDepth(track.id, 'FLT Cutoff', 100, 'telemetry');
    const fxAtt = voice.modNodes.bySource.telemetry['FLT Cutoff'];
    expect(fxAtt).toBeDefined();
    expect(Math.abs(fxAtt.gain.value)).toBeGreaterThan(0);

    // RAW leg.
    synth._syncVoiceFromTrack(voice, track, { rackBypassed: true, scale: 'cMinorPent' });
    expect(voice.dryGainNode.gain.value).toBe(1.0);
    expect(voice.wetGainNode.gain.value).toBe(0.0);
    synth.updateLiveModDepth(track.id, 'FLT Cutoff', 100, 'telemetry');

    const sourceAtts = Object.values(voice.modNodes.bySource.telemetry || {});
    expect(sourceAtts.length).toBeGreaterThan(0);
    for (const att of sourceAtts) expect(att.gain.value).toBe(0);
    const attenuverters = Object.values(voice.modNodes.attenuverters || {});
    expect(attenuverters.length).toBeGreaterThan(0);
    for (const att of attenuverters) expect(att.gain.value).toBe(0);
  });
});
