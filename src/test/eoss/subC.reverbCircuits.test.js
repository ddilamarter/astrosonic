/**
 * Sub-C EOSS: 04 REVERB algorithmic circuits (Room / Plate / Chamber) + SPACE BLOOM.
 * Pure DSP: live IR and offline render share one network; mute / mix contracts stay intact.
 */
import { describe, it, expect } from 'vitest';
import {
  REVERB_MODES, resolveReverbMode, renderReverbCircuit, buildReverbCircuitIR, reverbBloomGain,
  REVERB_DECAY_MIN_S, REVERB_DECAY_MAX_S,
} from '../../dsp/reverbCircuits.js';
import { applyReverb } from '../../dsp/reverb-engine.js';
import { reverbTelemetryNorms, computeReverbVisualNeedle } from '../../components/Deck/VolcaShaperSplit.jsx';

const SR = 44100;
const impulse = (n) => { const x = new Float32Array(n); x[0] = 1; return x; };
const rms = (a) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / Math.max(1, a.length));
const finite = (a) => a.every((v) => Number.isFinite(v));
const firstAbove = (a, th) => a.findIndex((v) => Math.abs(v) > th);

describe('Sub-C EOSS: 04 REVERB circuits', () => {
  it('exposes exactly three algorithmic modes and resolves legacy keys to Room', () => {
    expect(REVERB_MODES).toEqual(['room', 'plate', 'chamber']);
    expect(resolveReverbMode('conv')).toBe('room');
    expect(resolveReverbMode('freeverb')).toBe('room');
    expect(resolveReverbMode('plate')).toBe('plate');
  });

  it('Room: first early reflection lands inside 10-35 ms (slapback), not in the 0 ms click', () => {
    const { wetL } = renderReverbCircuit(impulse(SR), impulse(SR), SR, { mode: 'room', decaySec: 0.5, size: 100, sampleRate: SR });
    const t = firstAbove(wetL, 0.01) / SR * 1000;
    expect(t).toBeGreaterThanOrEqual(10);
    expect(t).toBeLessThanOrEqual(35);
  });

  it('DECAY floor is 0.08 s and the ceiling is 8.0 s (both clamped in the IR length)', () => {
    expect(REVERB_DECAY_MIN_S).toBe(0.08);
    expect(REVERB_DECAY_MAX_S).toBe(8.0);
    expect(buildReverbCircuitIR({ mode: 'room', decaySec: 0.01 }).duration).toBeGreaterThanOrEqual(0.08);
    expect(buildReverbCircuitIR({ mode: 'chamber', decaySec: 99 }).duration).toBeLessThanOrEqual(8.05);
  });

  it('every mode renders a finite, non-silent tail (Plate / Chamber have no early taps)', () => {
    for (const mode of REVERB_MODES) {
      const { wetL, wetR } = renderReverbCircuit(impulse(SR / 2), impulse(SR / 2), SR / 2, { mode, decaySec: 1.2, sampleRate: SR });
      expect(finite(wetL) && finite(wetR), `${mode} finite`).toBe(true);
      expect(rms(wetL), `${mode} non-silent`).toBeGreaterThan(1e-4);
    }
  });

  it('live IR (convolver buffer) and offline render share the same network envelope', () => {
    const ir = buildReverbCircuitIR({ mode: 'plate', decaySec: 1.0, sampleRate: SR });
    const offline = renderReverbCircuit(impulse(ir.length), impulse(ir.length), ir.length, { mode: 'plate', decaySec: 1.0, sampleRate: SR });
    const irL = ir.getChannelData(0);
    const peakIr = Math.max(...irL.map(Math.abs));
    const peakOff = Math.max(...offline.wetL.map(Math.abs));
    expect(Math.abs(peakIr - 0.5)).toBeLessThan(1e-6);
    expect(peakOff).toBeGreaterThan(0);
    const corr = irL.reduce((s, v, i) => s + v * offline.wetL[i], 0);
    expect(corr).toBeGreaterThan(0);
  });

  it('offline applyReverb: wet 0 leaves the dry buffer bit-identical (mute isolation)', () => {
    const L = Float32Array.from({ length: 2048 }, (_, i) => Math.sin(i / 9) * 0.5);
    const R = Float32Array.from(L);
    const before = Float32Array.from(L);
    applyReverb(L, R, L.length, true, 2.0, 12000, 0, 'room', 35, {});
    expect([...L]).toEqual([...before]);
  });

  it('SPACE BLOOM: shaper off is a static anchor (1.0); on stays within [0.25, 1]', () => {
    expect(reverbBloomGain(null, 0, 120)).toBe(1);
    const shaper = { enabled: true, preset: '4/4', stepDiv: '1/4', steps: [1, 0, 1, 0, 1, 0, 1, 0], contour: 'swell', rate: 0.5, depth: 1 };
    for (let i = 0; i < 64; i++) {
      const g = reverbBloomGain(shaper, i * 0.03, 120);
      expect(g).toBeGreaterThanOrEqual(0.25 - 1e-9);
      expect(g).toBeLessThanOrEqual(1 + 1e-9);
    }
  });

  it('SIZE / TALK DEPTH pips stay bounded in [0, 1] across [ INV ] states', () => {
    const on = { enabled: true, depth: 0.8 };
    const inv = { enabled: true, depth: -0.8 };
    for (const sh of [on, inv]) {
      const { anchorNorm, targetNorm } = reverbTelemetryNorms(60, sh);
      expect(anchorNorm).toBeGreaterThanOrEqual(0);
      expect(anchorNorm).toBeLessThanOrEqual(1);
      expect(targetNorm).toBeGreaterThanOrEqual(0);
      expect(targetNorm).toBeLessThanOrEqual(1);
      const { needleNorm } = computeReverbVisualNeedle(60, sh, 0.7, 120);
      expect(needleNorm).toBeGreaterThanOrEqual(0);
      expect(needleNorm).toBeLessThanOrEqual(1);
    }
    expect(reverbTelemetryNorms(60, { enabled: false, depth: 0.8 }).targetNorm).toBeNull();
  });
});
