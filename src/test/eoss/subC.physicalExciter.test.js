// Physical exciter (Step 1): 5-mode contract, silence, determinism, 44.1k/48k RMS invariance, mode distinctness,
// domain fallback, pitch tracking and rhythm gating at the module level.
import { describe, it, expect } from 'vitest';
import {
  EXCITER_MODES,
  EXCITER_DOMAINS,
  createPhysicalExciterState,
  renderExciterSample
} from '../../dsp/physicalExciter.js';
import { resolveExciterDomain } from '../../data/telemetryLoader.js';
import { measureRmsDb, measureResidualDb } from '../utils/dspAnalyzer.js';

const SR_A = 44100;
const SR_B = 48000;
const ACTIVE_MODES = ['pulse', 'chime', 'shard', 'contour'];
// Normalized telemetry curve v(t) in [0, 1], starting at 0, period 0.5 s. Evaluated in time, so every rate sees the same curve.
const curve = (t) => 0.5 - 0.5 * Math.cos(2 * Math.PI * 2 * t);
const zeroCurve = () => 0;

const render = (mode, sr, { domain = 'neutral', vFn = curve, seed = 1234, seconds = 1, freq = 130.81 } = {}) => {
  const st = createPhysicalExciterState(sr, mode, undefined, { domain });
  if (seed !== 1234) st.rng = seed >>> 0 || 1;
  const n = Math.round(sr * seconds);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = renderExciterSample(st, { val: vFn(i / sr), freq, velGain: 1 });
  return out;
};

describe('Sub-C physical exciter (Step 1)', () => {
  it('exposes the locked 5-mode and 7-domain lists', () => {
    expect(EXCITER_MODES).toEqual(['harmonic', 'pulse', 'chime', 'shard', 'contour']);
    expect(EXCITER_DOMAINS).toEqual(['pulsar', 'gravitational', 'exoplanet', 'solar', 'cosmological', 'orbital', 'neutral']);
  });

  it('contour (and every non-harmonic mode) is exact-zero silence on zero telemetry', () => {
    for (const mode of ACTIVE_MODES) {
      const out = render(mode, SR_B, { vFn: zeroCurve });
      expect(out.every((x) => x === 0)).toBe(true);
    }
  });

  it('harmonic is a bypass: exact zero even on live telemetry, and no state is created', () => {
    expect(createPhysicalExciterState(SR_B, 'harmonic')).toBeNull();
    expect(renderExciterSample(null, { val: 0.5 })).toBe(0);
    const st = createPhysicalExciterState(SR_B, 'pulse');
    expect(renderExciterSample(st, { val: 0.5 })).not.toBe(0);
  });

  it('is deterministic for the same seed and input', () => {
    for (const mode of ACTIVE_MODES) {
      const a = render(mode, SR_B, { seed: 77 });
      const b = render(mode, SR_B, { seed: 77 });
      let maxDiff = 0;
      for (let i = 0; i < a.length; i++) maxDiff = Math.max(maxDiff, Math.abs(a[i] - b[i]));
      expect(maxDiff).toBe(0);
    }
  });

  it('is sample-rate invariant: 44.1 kHz vs 48 kHz RMS within 1.5 dB, audible (> -50 dB), and output bounded to [-1, 1]', () => {
    for (const mode of ACTIVE_MODES) {
      const a = render(mode, SR_A);
      const b = render(mode, SR_B);
      // chime is a low-level resonator on this curve (~-41 dB RMS); -50 dB floor still rejects true silence.
      expect(measureRmsDb(b)).toBeGreaterThan(-50);
      expect(Math.abs(measureRmsDb(a) - measureRmsDb(b))).toBeLessThan(1.5);
      expect(a.every((x) => Math.abs(x) <= 1)).toBe(true);
      expect(b.every((x) => Math.abs(x) <= 1)).toBe(true);
    }
  });

  it('modes are distinct on the same curve: every pair residual is >= -3 dB relative to the louder signal', () => {
    const outs = Object.fromEntries(ACTIVE_MODES.map((m) => [m, render(m, SR_B)]));
    const energy = (b) => b.reduce((s, x) => s + x * x, 0);
    for (let i = 0; i < ACTIVE_MODES.length; i++) {
      for (let j = i + 1; j < ACTIVE_MODES.length; j++) {
        const [a, b] = [outs[ACTIVE_MODES[i]], outs[ACTIVE_MODES[j]]];
        const louder = Math.max(energy(a), energy(b));
        const relDb = 10 * Math.log10(energy(a.map((x, k) => x - b[k])) / louder);
        expect(relDb).toBeGreaterThanOrEqual(-3);
        expect(measureResidualDb(a, b)).toBeGreaterThan(-30);
      }
    }
  });

  it('domain profiles fall back to neutral for unknown domains', () => {
    const neutral = render('pulse', SR_B, { domain: 'neutral' });
    const unknown = render('pulse', SR_B, { domain: 'custom-domain' });
    expect(unknown).toEqual(neutral);
  });

  it('pitch tracks the played frequency: contour register rises with freq (zero-crossing rate)', () => {
    const zcr = (buf) => {
      let n = 0;
      for (let i = 1; i < buf.length; i++) if ((buf[i - 1] < 0) !== (buf[i] < 0)) n++;
      return n / buf.length;
    };
    const low = render('contour', SR_B, { freq: 130.81 });
    const high = render('contour', SR_B, { freq: 523.25 });
    expect(zcr(high)).toBeGreaterThan(zcr(low));
  });
});

describe('resolveExciterDomain', () => {
  it('maps the six stock categories to physical domains', () => {
    expect(resolveExciterDomain('pulsars-magnetars')).toBe('pulsar');
    expect(resolveExciterDomain('gravitational-waves')).toBe('gravitational');
    expect(resolveExciterDomain('exoplanet-transits')).toBe('exoplanet');
    expect(resolveExciterDomain('solar-heliophysics')).toBe('solar');
    expect(resolveExciterDomain('cosmological-surveys')).toBe('cosmological');
    expect(resolveExciterDomain('orbital-resonances')).toBe('orbital');
  });

  it('resolves stock dataset ids through their category', () => {
    expect(resolveExciterDomain('psr-vela')).toBe('pulsar');
    expect(resolveExciterDomain('pulsar-vela')).toBe('pulsar');
  });

  it('returns neutral for custom, unknown, and non-string inputs', () => {
    expect(resolveExciterDomain('custom_12345')).toBe('neutral');
    expect(resolveExciterDomain('not-a-category')).toBe('neutral');
    expect(resolveExciterDomain('constructor')).toBe('neutral');
    expect(resolveExciterDomain(undefined)).toBe('neutral');
    expect(resolveExciterDomain(null)).toBe('neutral');
  });
});

describe('resolveExciterDomain', () => {
  it('maps the six stock categories to physical domains', () => {
    expect(resolveExciterDomain('pulsars-magnetars')).toBe('pulsar');
    expect(resolveExciterDomain('gravitational-waves')).toBe('gravitational');
    expect(resolveExciterDomain('exoplanet-transits')).toBe('exoplanet');
    expect(resolveExciterDomain('solar-heliophysics')).toBe('solar');
    expect(resolveExciterDomain('cosmological-surveys')).toBe('cosmological');
    expect(resolveExciterDomain('orbital-resonances')).toBe('orbital');
  });

  it('resolves stock dataset ids through their category', () => {
    expect(resolveExciterDomain('psr-vela')).toBe('pulsar');
    expect(resolveExciterDomain('pulsar-vela')).toBe('pulsar');
  });

  it('returns neutral for custom, unknown, and non-string inputs', () => {
    expect(resolveExciterDomain('custom_12345')).toBe('neutral');
    expect(resolveExciterDomain('not-a-category')).toBe('neutral');
    expect(resolveExciterDomain('constructor')).toBe('neutral');
    expect(resolveExciterDomain(undefined)).toBe('neutral');
    expect(resolveExciterDomain(null)).toBe('neutral');
  });
});
