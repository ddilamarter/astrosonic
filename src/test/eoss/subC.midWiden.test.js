// RFC-017 MID WIDEN: mono-safety, narrow-to-wide width mapping, and low-band mono lock.
import { describe, it, expect } from 'vitest';
import { applyMidWidenStereo, midWidenParams } from '../../dsp/midWiden.js';

const SR = 44100;
const N = 8192;
const sine = (hz, amp = 0.5) => Float32Array.from({ length: N }, (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / SR));
const rms = (x) => Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length);
// Steady-state RMS of the second half (filters settled).
const tailRms = (x) => rms(x.subarray(N / 2));

describe('RFC-017 MID WIDEN (spectral M/S, mono-safe)', () => {
  it('width 0 collapses the midrange to a mono centre (L === R)', () => {
    const L = sine(1000); const R = sine(1000, 0.3);
    applyMidWidenStereo(L, R, N, SR, 0, 0);
    let maxDiff = 0;
    for (let i = N / 2; i < N; i++) maxDiff = Math.max(maxDiff, Math.abs(L[i] - R[i]));
    expect(maxDiff).toBeLessThan(1e-4);
  });

  it('width > 0 decorrelates the midrange (L !== R)', () => {
    const L = sine(1000); const R = sine(1000);
    applyMidWidenStereo(L, R, N, SR, 1.8, 0);
    const side = Float32Array.from({ length: N }, (_, i) => L[i] - R[i]);
    expect(tailRms(side)).toBeGreaterThan(0.05);
  });

  it('mono-safe: the L+R mono sum is width-independent across 300 Hz - 3.5 kHz (no width-driven comb notches)', () => {
    for (const hz of [400, 900, 1800, 3000]) {
      const mkMonoSum = (w) => {
        const L = sine(hz); const R = sine(hz);
        applyMidWidenStereo(L, R, N, SR, w, 0);
        return Float32Array.from({ length: N }, (_, i) => 0.5 * (L[i] + R[i]));
      };
      const dry = mkMonoSum(0);
      const wide = mkMonoSum(1.8);
      const db = 20 * Math.log10(tailRms(wide) / tailRms(dry));
      // Width only changes the side: the mono sum must not move with width (phase-safe, no comb notch from width).
      expect(Math.abs(db)).toBeLessThan(0.05);
    }
  });

  it('midrange level ripple across the band stays within 3 dB of the mono centre (Butterworth + allpass loss)', () => {
    const level = (hz) => {
      const L = sine(hz); const R = sine(hz);
      applyMidWidenStereo(L, R, N, SR, 0, 0);
      const mono = Float32Array.from({ length: N }, (_, i) => 0.5 * (L[i] + R[i]));
      return 20 * Math.log10(tailRms(mono) / tailRms(sine(hz)));
    };
    const ref = level(1000);
    for (const hz of [900, 1800, 3000]) expect(Math.abs(level(hz) - ref)).toBeLessThan(3);
  });

  it('low band (< 250 Hz) stays mono-locked even at full width', () => {
    const L = sine(80); const R = sine(80, 0.4);
    applyMidWidenStereo(L, R, N, SR, 1.8, 0);
    let maxDiff = 0;
    for (let i = N / 2; i < N; i++) maxDiff = Math.max(maxDiff, Math.abs(L[i] - R[i]));
    expect(maxDiff).toBeLessThan(0.02);
  });

  it('corridor maps narrow -> 0.0 and full -> 1.8; midpoint biases balance', () => {
    expect(midWidenParams(0, 0).widthGain).toBe(0);
    expect(midWidenParams(-100, 100).widthGain).toBeCloseTo(1.8, 6);
    expect(midWidenParams(-50, 50).widthGain).toBeCloseTo(0.9, 6);
    expect(midWidenParams(0, 100).centerBias).toBeCloseTo(0.5, 6);
  });
});
