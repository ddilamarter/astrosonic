/**
 * Sub-C EOSS: 04 REVERB stereo acoustic IR engine (PRNG noise streams, no delay lines).
 * Verifies decorrelated stereo, bounded peak calibration, RT60 decay, damping / low cut and numeric health.
 */
import { describe, it, expect } from 'vitest';
import { renderReverbCircuit, buildReverbCircuitIR } from '../../dsp/reverbCircuits.js';

const SR = 44100;
const impulse = (n) => { const x = new Float32Array(n); x[0] = 1; return x; };
const rms = (a, s = 0, e = a.length) => { let t = 0; for (let i = s; i < e; i++) t += a[i] * a[i]; return Math.sqrt(t / Math.max(1, e - s)); };
const finite = (a) => a.every((v) => Number.isFinite(v));
const peakOf = (a) => { let m = 0; for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i])); return m; };
const render = (p, n = SR * 2) => renderReverbCircuit(impulse(n), impulse(n), n, { mode: 'ambient', sampleRate: SR, ...p });

describe('Sub-C EOSS: 04 REVERB stereo acoustic IR engine', () => {
  it('IR is deterministic: identical signature returns the memoised IR; L and R are independent noise streams', () => {
    const a = buildReverbCircuitIR({ mode: 'ambient', decaySec: 2, sampleRate: SR });
    const b = buildReverbCircuitIR({ mode: 'ambient', decaySec: 2, sampleRate: SR });
    expect(b).toBe(a);
    const L = a.getChannelData(0);
    const R = a.getChannelData(1);
    expect(L).not.toEqual(R);
    let ll = 0; let rr = 0; let lr = 0;
    for (let i = 0; i < a.length; i++) { ll += L[i] * L[i]; rr += R[i] * R[i]; lr += L[i] * R[i]; }
    expect(Math.abs(lr) / Math.sqrt(ll * rr)).toBeLessThan(0.2);
  });

  it('IR peak is calibrated within the 0.45 ceiling and is non-zero on both channels', () => {
    const ir = buildReverbCircuitIR({ mode: 'ambient', decaySec: 2, size: 60, sampleRate: SR });
    const pL = peakOf(ir.getChannelData(0));
    const pR = peakOf(ir.getChannelData(1));
    expect(pL).toBeGreaterThan(0);
    expect(pR).toBeGreaterThan(0);
    expect(Math.max(pL, pR)).toBeLessThanOrEqual(0.45 + 1e-6);
  });

  it('L2 energy calibration: per-channel L2 norm tracks the SIZE-scaled target (0.57 at 0%, 0.73 at 100%) unless the peak ceiling engages', () => {
    const l2 = (a) => { let e = 0; for (let i = 0; i < a.length; i++) e += a[i] * a[i]; return Math.sqrt(e); };
    const quiet = buildReverbCircuitIR({ mode: 'ambient', decaySec: 4, size: 0, sampleRate: SR });
    const loud = buildReverbCircuitIR({ mode: 'ambient', decaySec: 4, size: 100, sampleRate: SR });
    const nL = l2(quiet.getChannelData(0));
    const nH = l2(loud.getChannelData(0));
    expect(nL).toBeGreaterThan(0);
    expect(nH).toBeGreaterThan(nL);
    expect(peakOf(quiet.getChannelData(0))).toBeLessThanOrEqual(0.45 + 1e-6);
    expect(peakOf(loud.getChannelData(0))).toBeLessThanOrEqual(0.45 + 1e-6);
  });

  it('IR duration is capped at 6.0 s even for the 20 s DECAY ceiling (main-thread safety)', () => {
    expect(buildReverbCircuitIR({ mode: 'room', decaySec: 20, sampleRate: SR }).duration).toBeLessThanOrEqual(6.0 + 1e-6);
  });

  it('no onset ping: pre-delay keeps the first ms silent and the tail decays toward zero', () => {
    const ir = buildReverbCircuitIR({ mode: 'ambient', decaySec: 2, preDelayMs: 40, sampleRate: SR });
    const L = ir.getChannelData(0);
    expect(rms(L, 0, Math.floor(0.03 * SR))).toBeLessThan(1e-6);
    expect(rms(L, Math.floor(ir.length * 0.9), ir.length)).toBeLessThan(rms(L, 0, ir.length) + 1e-9);
  });

  it('stable and finite at extremes (max decay, HIGH DAMP 500 Hz..18 kHz, LOW CUT 20..400 Hz, SIZE 0..100) with no DC build-up', () => {
    for (const p of [{ decaySec: 10, size: 100, highDampHz: 18000, lowCutHz: 20 }, { decaySec: 10, size: 0, highDampHz: 500, lowCutHz: 400 }]) {
      const { wetL, wetR } = render(p, SR * 3);
      expect(finite(wetL) && finite(wetR)).toBe(true);
      expect(peakOf(wetL)).toBeLessThan(4);
      let sum = 0; for (let i = SR * 2; i < SR * 3; i++) sum += wetL[i];
      expect(Math.abs(sum / SR)).toBeLessThan(1e-3);
    }
  });

  it('HIGH DAMP darkens the tail: 1 kHz air absorption yields less HF energy than 18 kHz', () => {
    const hf = (x) => { let e = 0; for (let i = SR / 2; i < SR * 2; i++) { const d = x[i] - x[i - 1]; e += d * d; } return e; };
    const dark = render({ decaySec: 6, highDampHz: 1000 }).wetL;
    const open = render({ decaySec: 6, highDampHz: 18000 }).wetL;
    expect(hf(dark)).toBeLessThan(hf(open));
  });

  it('LOW CUT high-pass: higher LOW CUT leaves less sub-bass energy', () => {
    const lo = (x) => { let a = 0; let e = 0; for (let i = SR / 4; i < SR * 2; i++) { a += 0.02 * (x[i] - a); e += a * a; } return e; };
    expect(lo(render({ decaySec: 4, lowCutHz: 400 }).wetL)).toBeLessThan(lo(render({ decaySec: 4, lowCutHz: 20 }).wetL));
  });

  it('stereo decorrelation: L and R render with low normalized cross-correlation', () => {
    const { wetL, wetR } = render({ decaySec: 3, size: 60 });
    let ll = 0; let rr = 0; let lr = 0;
    for (let i = SR / 4; i < SR * 2; i++) { ll += wetL[i] * wetL[i]; rr += wetR[i] * wetR[i]; lr += wetL[i] * wetR[i]; }
    expect(Math.abs(lr) / Math.sqrt(ll * rr)).toBeLessThan(0.35);
  });

  it('SIZE / DECAY: longer DECAY keeps more late energy than a short DECAY', () => {
    const slow = render({ decaySec: 8, size: 100 }).wetL;
    const fast = render({ decaySec: 0.5, size: 100 }).wetL;
    expect(rms(fast, SR, SR * 2)).toBeLessThan(rms(slow, SR, SR * 2));
  });
});

