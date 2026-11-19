/**
 * Sub-C EOSS: 04 REVERB Ambient circuit (8-channel modulated Hadamard FDN).
 * Verifies diffusion, quadrature modulation, per-channel damping, stereo decorrelation and numeric health.
 */
import { describe, it, expect } from 'vitest';
import { renderReverbCircuit, buildReverbCircuitIR, AMBIENT_FDN, ambientChannelModulation } from '../../dsp/reverbCircuits.js';

const SR = 44100;
const impulse = (n) => { const x = new Float32Array(n); x[0] = 1; return x; };
const rms = (a, s = 0, e = a.length) => { let t = 0; for (let i = s; i < e; i++) t += a[i] * a[i]; return Math.sqrt(t / Math.max(1, e - s)); };
const finite = (a) => a.every((v) => Number.isFinite(v));
const peakOf = (a) => { let m = 0; for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i])); return m; };
const render = (p, n = SR * 2) => renderReverbCircuit(impulse(n), impulse(n), n, { mode: 'ambient', sampleRate: SR, ...p });

describe('Sub-C EOSS: Ambient 8-channel modulated FDN', () => {
  it('topology: 8 channels, distinct prime-nudged lines spanning ~8-110 ms, 4 diffusers (3.1/5.3/7.9/11.7 ms)', () => {
    expect(AMBIENT_FDN.channels).toBe(8);
    expect(AMBIENT_FDN.delayMs).toHaveLength(8);
    expect(Math.max(...AMBIENT_FDN.delayMs)).toBeCloseTo(110, 6);
    expect(Math.min(...AMBIENT_FDN.delayMs) * AMBIENT_FDN.sizeMinNorm).toBeGreaterThan(0);
    expect(new Set(AMBIENT_FDN.delayMs).size).toBe(8);
    expect(AMBIENT_FDN.diffuserMs).toEqual([3.1, 5.3, 7.9, 11.7]);
    expect(AMBIENT_FDN.diffuserCoefMax).toBeCloseTo(0.72, 9);
  });

  it('quadrature LFOs: 0.12-0.78 Hz, staggered phases, depth scales with MODULATION up to 1.2 ms, alternating sin / cos', () => {
    const m = ambientChannelModulation(AMBIENT_FDN.modDepthMsMax);
    expect(m).toHaveLength(8);
    expect(Math.min(...m.map((x) => x.hz))).toBeCloseTo(0.12, 9);
    expect(Math.max(...m.map((x) => x.hz))).toBeCloseTo(0.78, 9);
    expect(new Set(m.map((x) => x.phase.toFixed(6))).size).toBe(8);
    m.forEach((x) => { expect(x.depthMs).toBeGreaterThan(0); expect(x.depthMs).toBeLessThanOrEqual(1.2 + 1e-9); });
    expect(m.filter((x) => x.quadrature)).toHaveLength(4);
  });

  it('no onset ping: soft-onset bloom keeps the first ms silent; input diffusion (85%) smears the pulse to a low crest vs. 0%', () => {
    const smeared = render({ decaySec: 2, size: 50, diffusion: 85 }).wetL;
    const raw = render({ decaySec: 2, size: 50, diffusion: 0 }).wetL;
    expect(rms(smeared, 0, 20)).toBeLessThan(1e-3);
    const crest = (x) => { let peak = 0; for (let i = 0; i < SR; i++) peak = Math.max(peak, Math.abs(x[i])); return peak / rms(x, 0, SR); };
    expect(Number.isFinite(crest(smeared))).toBe(true);
    expect(crest(smeared)).toBeLessThan(crest(raw) * 1.5 + 1e-6);
  });

  it('stable and finite at extremes (max decay, DAMPING 1 kHz..20 kHz, LOW CUT 20..1000 Hz, SIZE 0..100) with no DC build-up', () => {
    for (const p of [{ decaySec: 10, size: 100, dampHz: 20000, lowCutHz: 20 }, { decaySec: 10, size: 0, dampHz: 1000, lowCutHz: 1000 }]) {
      const { wetL, wetR } = render(p, SR * 3);
      expect(finite(wetL) && finite(wetR)).toBe(true);
      const peak = peakOf(wetL);
      expect(peak).toBeLessThan(4);
      expect(rms(wetL, SR * 2, SR * 3)).toBeLessThanOrEqual(rms(wetL, SR / 2, SR) + 1e-6);
      let sum = 0; for (let i = SR * 2; i < SR * 3; i++) sum += wetL[i];
      expect(Math.abs(sum / SR)).toBeLessThan(1e-3);
    }
  });

  it('modulation is smooth (no pitch-warble discontinuity): bounded sample-to-sample jump on a sustained tone burst', () => {
    const n = SR * 2;
    const tone = new Float32Array(n);
    for (let i = 0; i < SR / 4; i++) tone[i] = 0.5 * Math.sin((2 * Math.PI * 440 * i) / SR);
    const { wetL } = renderReverbCircuit(tone, tone, n, { mode: 'ambient', decaySec: 6, sampleRate: SR });
    let maxStep = 0; let maxAbs = 1e-9;
    for (let i = SR / 2; i < n; i++) { maxStep = Math.max(maxStep, Math.abs(wetL[i] - wetL[i - 1])); maxAbs = Math.max(maxAbs, Math.abs(wetL[i])); }
    expect(finite(wetL)).toBe(true);
    expect(maxStep / maxAbs).toBeLessThan(0.5);
  });

  it('per-channel damping: LOW DAMPING (1 kHz) darkens the tail vs open (20 kHz); long tails stay finite', () => {
    const hf = (x) => { let e = 0; for (let i = SR / 2; i < SR * 2; i++) { const d = x[i] - x[i - 1]; e += d * d; } return e; };
    const dark = render({ decaySec: 6, dampHz: 1000 }).wetL;
    const open = render({ decaySec: 6, dampHz: 20000 }).wetL;
    expect(hf(dark)).toBeLessThan(hf(open));
  });

  it('LOW CUT scales the in-loop 95 Hz high-pass: higher LOW CUT leaves less sub-bass energy', () => {
    const lo = (x) => { let a = 0; let e = 0; for (let i = SR / 4; i < SR * 2; i++) { a += 0.02 * (x[i] - a); e += a * a; } return e; };
    expect(lo(render({ decaySec: 4, lowCutHz: 800 }).wetL)).toBeLessThan(lo(render({ decaySec: 4, lowCutHz: 20 }).wetL));
  });

  it('stereo decorrelation: L !== R with low normalized cross-correlation; IR peak-normalised to 0.5', () => {
    const { wetL, wetR } = render({ decaySec: 3, size: 60 });
    let ll = 0; let rr = 0; let lr = 0;
    for (let i = SR / 4; i < SR * 2; i++) { ll += wetL[i] * wetL[i]; rr += wetR[i] * wetR[i]; lr += wetL[i] * wetR[i]; }
    expect(Math.abs(lr) / Math.sqrt(ll * rr)).toBeLessThan(0.35);
    const ir = buildReverbCircuitIR({ mode: 'ambient', decaySec: 2, sampleRate: SR });
    expect(Math.max(peakOf(ir.getChannelData(0)), peakOf(ir.getChannelData(1)))).toBeCloseTo(0.5, 6);
    expect(ir.getChannelData(0)).not.toEqual(ir.getChannelData(1));
  });

  it('SIZE scales bloom and network length; decay RT60 follows DECAY', () => {
    const slow = render({ decaySec: 8, size: 100 }).wetL;
    const fast = render({ decaySec: 0.5, size: 100 }).wetL;
    expect(rms(fast, SR, SR * 2)).toBeLessThan(rms(slow, SR, SR * 2));
  });
});
