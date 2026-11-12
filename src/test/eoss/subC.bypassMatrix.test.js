/**
 * Sub-C EOSS: RAW bypass matrix. Each C2 module (and Amalgamation) enabled in FX ACTIVE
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
  sculpt: { enabled: true },
  pitch: { enabled: true, register: 0, snap: 0, depth: 50, glide: 0, coarse: 0, fine: 0 },
  velocity: { enabled: true, sensitivity: 80 },
  filter: { enabled: true, cutoff: 2500, resonance: 1.5 },
  overdrive: { enabled: true, mode: 'silicon', drive: 15, tone: 800, warmth: 5, mix: 50 },
  eq: { enabled: true, topology: 'api', low: 6, lowMid: -3, mid: 2, highMid: -2, high: 4 },
  pan: { enabled: true, spread: 50, offset: 40 },
  delay: { enabled: true, time: '1/8', feedback: 30, mix: 30 },
  density: { enabled: true, rate: 4 },
  reverb: { enabled: true, mode: 'conv', irId: 'observatory', preDelay: 12, decay: 1.4, size: 35, lowCut: 150, mix: 25 }
});

// Amalgamation: kinetic CV matrix (telemetry -> pitch detune) plus the master power switch.
const AMALG_MATRIX = Object.freeze({
  telemetry: { polarity: 'normal', targets: [{ dest: 'PIT Detune', depth: 100, muted: false }] }
});

const countNonFinite = (channel) => {
  let bad = 0;
  for (let i = 0; i < channel.length; i++) if (!Number.isFinite(channel[i])) bad++;
  return bad;
};

const buildTrack = (key) => (key === 'amalgamation'
  ? makeTrack({ id: 'matrix-amalg', modulationMatrix: AMALG_MATRIX })
  : makeTrack({ id: `matrix-${key}`, mappingModules: { [key]: MODULE_ENABLE[key] } }));

describe('Sub-C EOSS bypass matrix: psr-vela RAW vs FX ACTIVE per C2 module', () => {
  let rawBaseline;

  beforeAll(async () => {
    installAudioStub();
    useAppStore.setState({ amalgamationEnabled: true });
    const { synth } = createEossSynth();
    const track = makeTrack({ id: 'raw-baseline' });
    rawBaseline = await renderStereo(synth, track, { rackBypassed: true });
  });

  afterAll(() => {
    removeAudioStub();
    useAppStore.setState({ rackBypassed: false, amalgamationEnabled: true });
  });

  afterEach(() => {
    useAppStore.setState({ rackBypassed: false });
  });

  it('baseline RAW render is non-silent and sized to the 4-bar loop', () => {
    const [left] = rawBaseline;
    expect(left.length).toBe(Math.floor(EOSS_SR * (4 * 4 * 60 / 120)));
    expect(measureRmsDb(left)).toBeGreaterThan(-60);
  });

  it.each([...C2_MODULE_KEYS, 'amalgamation'])('%s enabled in FX ACTIVE collapses to RAW baseline', async (key) => {
    const { synth } = createEossSynth();
    const track = buildTrack(key);

    // Step 1: FX ACTIVE (module engaged; pass is meaningful only if the chain actually runs).
    useAppStore.setState({ rackBypassed: false, amalgamationEnabled: true });
    await renderStereo(synth, track, { rackBypassed: false });

    // Step 2: RAW (rackBypassed: true) on the same track; assert against baseline.
    const [testL, testR] = await renderStereo(synth, track, { rackBypassed: true });
    const [rawL] = rawBaseline;

    expect(Math.abs(measureRmsDb(testL) - measureRmsDb(rawL))).toBeLessThan(0.1);
    expect(Math.abs(estimateFundamentalHz(testL, EOSS_SR) - estimateFundamentalHz(rawL, EOSS_SR))).toBeLessThan(0.5);
    expect(measureStereoWidth(testL, testR)).toBeLessThan(0.0001);
  });

  // FX-engaged leg: every sample on both channels must be finite and the render must be non-silent.
  it.each([...C2_MODULE_KEYS, 'amalgamation'])('%s FX ACTIVE render is finite and non-silent', async (key) => {
    const { synth } = createEossSynth();
    const [fxL, fxR] = await renderStereo(synth, buildTrack(key), { rackBypassed: false });
    expect(countNonFinite(fxL)).toBe(0);
    expect(countNonFinite(fxR)).toBe(0);
    expect(Number.isFinite(measureRmsDb(fxL))).toBe(true);
    expect(measureRmsDb(fxL)).toBeGreaterThan(-60);
  });

  it('live strip under RAW: dry = 1.0, wet = 0.0, and every CV attenuverter depth is zeroed', () => {
    const { synth } = createEossSynth();
    synth.initAudioContext();
    const track = buildTrack('amalgamation');
    const globalConfig = { rackBypassed: true, scale: 'cMinorPent' };

    synth.createTrackChannelStrip(track.id, track);
    const voice = synth.trackVoices.get(track.id);
    expect(voice).toBeDefined();

    synth._syncVoiceFromTrack(voice, track, globalConfig);
    expect(voice.dryGainNode.gain.value).toBe(1.0);
    expect(voice.wetGainNode.gain.value).toBe(0.0);

    synth.updateLiveModDepth(track.id, 'PIT Detune', 100, 'telemetry');
    const attenuverters = voice.modNodes?.attenuverters || {};
    for (const node of Object.values(attenuverters)) {
      expect(node.gain.value).toBe(0);
    }
  });
});
