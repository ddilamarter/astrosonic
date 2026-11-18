/**
 * Sub-C EOSS: 06 OVERDRIVE live circuit EQ (preHpf -> midFocusEq -> postLpf) on the real SynthEngine strip.
 * Magnitude response is evaluated analytically from each BiquadFilterNode's configured RBJ parameters.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createEossSynth, makeTrack, removeAudioStub } from '../utils/eossHarness.js';
import { RecordingCtx } from '../utils/recordingAudioGraph.js';
import { useAppStore } from '../../store/useAppStore.js';

const TRACK_ID = 'eoss-od-live-circuit';
const SR = 44100;
const PROBE_HZ = [60, 120, 250, 500, 1000, 2200, 3200, 5000, 8000];

// RBJ cookbook magnitude |H(e^jw)| for the biquad types used by the live circuit EQ.
function biquadMagDb(node, hz) {
  const type = node.type;
  const f0 = node.frequency.value;
  const Q = node.Q.value;
  const gainDb = node.gain.value;
  const w0 = (2 * Math.PI * f0) / SR;
  const w = (2 * Math.PI * hz) / SR;
  const A = Math.pow(10, gainDb / 40);
  const alpha = Math.sin(w0) / (2 * Q);
  const cosW0 = Math.cos(w0);
  let b0, b1, b2, a0, a1, a2;
  if (type === 'highpass') {
    b0 = (1 + cosW0) / 2; b1 = -(1 + cosW0); b2 = (1 + cosW0) / 2;
    a0 = 1 + alpha; a1 = -2 * cosW0; a2 = 1 - alpha;
  } else if (type === 'lowpass') {
    b0 = (1 - cosW0) / 2; b1 = 1 - cosW0; b2 = (1 - cosW0) / 2;
    a0 = 1 + alpha; a1 = -2 * cosW0; a2 = 1 - alpha;
  } else {
    b0 = 1 + alpha * A; b1 = -2 * cosW0; b2 = 1 - alpha * A;
    a0 = 1 + alpha / A; a1 = -2 * cosW0; a2 = 1 - alpha / A;
  }
  const cw = Math.cos(w), sw = Math.sin(w), c2w = Math.cos(2 * w), s2w = Math.sin(2 * w);
  const nRe = b0 + b1 * cw + b2 * c2w, nIm = -(b1 * sw + b2 * s2w);
  const dRe = a0 + a1 * cw + a2 * c2w, dIm = -(a1 * sw + a2 * s2w);
  const mag = Math.hypot(nRe, nIm) / Math.hypot(dRe, dIm);
  return 20 * Math.log10(Math.max(mag, 1e-9));
}

function liveResponse(voice) {
  return PROBE_HZ.map((hz) => [voice.preHpf, voice.midFocusEq, voice.postLpf]
    .reduce((acc, n) => acc + biquadMagDb(n, hz), 0));
}

function strip(mappingModules) {
  const { synth } = createEossSynth();
  synth.initAudioContext();
  const voice = synth.createTrackChannelStrip(TRACK_ID, makeTrack({ id: TRACK_ID, mappingModules }));
  voice.audible = true;
  synth._routeVoice(voice);
  return { synth, voice };
}

const odModules = (mode, tone = 800, mix = 100) => ({
  overdrive: { enabled: true, mode, driveMin: 15, driveMax: 85, tone, warmth: 0, mix },
});

describe('06 OVERDRIVE live circuit EQ (Tweed / Octal / Fuzz)', () => {
  beforeEach(() => { vi.stubGlobal('AudioContext', RecordingCtx); });
  afterEach(() => { removeAudioStub(); useAppStore.setState({ rackBypassed: false }); });

  it('exposes preHpf, midFocusEq and postLpf biquads wired around driveNode', () => {
    const { voice } = strip(odModules('tube'));
    expect(voice.preHpf.type).toBe('highpass');
    expect(voice.midFocusEq.type).toBe('peaking');
    expect(voice.postLpf.type).toBe('lowpass');
  });

  it('Tweed, Octal and Fuzz produce distinct live frequency profiles', () => {
    const profiles = ['tube', 'octal', 'germanium'].map((mode) => {
      const { synth, voice } = strip(odModules(mode));
      synth._applyOverdriveVoicing(voice, { tone: 800 }, true);
      return liveResponse(voice);
    });
    for (let i = 0; i < profiles.length; i++) {
      for (let j = i + 1; j < profiles.length; j++) {
        const maxDiff = Math.max(...profiles[i].map((v, k) => Math.abs(v - profiles[j][k])));
        expect(maxDiff).toBeGreaterThan(1.0);
      }
    }
  });

  it('Octal rolls off the top end steeper than Tweed above 3.2 kHz', () => {
    const tweed = strip(odModules('tube'));
    const octal = strip(odModules('octal'));
    tweed.synth._applyOverdriveVoicing(tweed.voice, { tone: 800 }, true);
    octal.synth._applyOverdriveVoicing(octal.voice, { tone: 800 }, true);
    const at8k = (v) => liveResponse(v)[PROBE_HZ.indexOf(8000)];
    expect(at8k(octal.voice)).toBeLessThan(at8k(tweed.voice) - 6);
  });

  it('Mid Focus sweep moves midFocusEq.frequency across 300-2500 Hz and clamps outside it', () => {
    const { synth, voice } = strip(odModules('germanium'));
    synth._applyOverdriveVoicing(voice, { tone: 300 }, true);
    expect(voice.midFocusEq.frequency.value).toBe(300);
    synth._applyOverdriveVoicing(voice, { tone: 2500 }, true);
    expect(voice.midFocusEq.frequency.value).toBe(2500);
    synth._applyOverdriveVoicing(voice, { tone: 9000 }, true);
    expect(voice.midFocusEq.frequency.value).toBe(2500);
  });

  it('is neutral (flat response) when overdrive is disabled or DRY/WET is 0%', () => {
    const { synth, voice } = strip(odModules('tube'));
    voice.overdriveEnabled = false;
    synth._applyOverdriveVoicing(voice, { tone: 800 }, true);
    for (const db of liveResponse(voice)) expect(Math.abs(db)).toBeLessThan(0.1);
    voice.overdriveEnabled = true;
    voice.overdriveWet = 0;
    synth._applyOverdriveVoicing(voice, { tone: 800 }, true);
    for (const db of liveResponse(voice)) expect(Math.abs(db)).toBeLessThan(0.1);
  });
});
