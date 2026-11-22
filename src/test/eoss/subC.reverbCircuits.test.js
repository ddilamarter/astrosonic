/**
 * Sub-C EOSS: 04 REVERB algorithmic circuits (Room / Plate / Chamber / Ambient) + WET Sound Shaper (gate / duck).
 * Pure DSP: live IR and offline render share one network; mute / mix contracts stay intact.
 */
import { describe, it, expect } from 'vitest';
import {
  REVERB_MODES, resolveReverbMode, renderReverbCircuit, buildReverbCircuitIR, reverbBloomGain,
  REVERB_DECAY_MIN_S, REVERB_DECAY_MAX_S, REVERB_DECAY_CURVES, REVERB_TAPER_EXPONENT,
  REVERB_SIZE_EXPONENT, decayFromNorm, normFromDecay, reverbWetGain, resolveReverbShaperTarget, reverbShapedParam,
  REVERB_PRESETS, REVERB_PRESET_NAMES, REVERB_HIGHDAMP_MIN_HZ,
} from '../../dsp/reverbCircuits.js';
import { applyReverb } from '../../dsp/reverb-engine.js';
import { reverbTelemetryNorms, computeReverbVisualNeedle } from '../../components/Deck/ShaperSplit.jsx';

const SR = 44100;
const impulse = (n) => { const x = new Float32Array(n); x[0] = 1; return x; };
const rms = (a) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / Math.max(1, a.length));
const finite = (a) => a.every((v) => Number.isFinite(v));
const firstAbove = (a, th) => a.findIndex((v) => Math.abs(v) > th);

describe('Sub-C EOSS: 04 REVERB circuits', () => {
  it('exposes exactly four algorithmic modes and resolves legacy keys to Room', () => {
    expect(REVERB_MODES).toEqual(['room', 'plate', 'chamber', 'ambient']);
    expect(resolveReverbMode('conv')).toBe('room');
    expect(resolveReverbMode('freeverb')).toBe('room');
    expect(resolveReverbMode('plate')).toBe('plate');
  });

  it('unified FDN: first wet energy is not in the 0 ms click (soft onset, no slapback comb)', () => {
    const { wetL } = renderReverbCircuit(impulse(SR), impulse(SR), SR, { mode: 'room', decaySec: 0.5, size: 100, sampleRate: SR });
    const t = firstAbove(wetL, 0.01) / SR * 1000;
    expect(t).toBeGreaterThan(0);
    expect(Number.isFinite(t)).toBe(true);
  });

  it('DECAY floor is 0.20 s and the ceiling is 20.0 s (both clamped in the IR length)', () => {
    expect(REVERB_DECAY_MIN_S).toBe(0.2);
    expect(REVERB_DECAY_MAX_S).toBe(20.0);
    expect(buildReverbCircuitIR({ mode: 'room', decaySec: 0.01 }).duration).toBeGreaterThanOrEqual(0.2);
    expect(buildReverbCircuitIR({ mode: 'plate', decaySec: 99 }).duration).toBeLessThanOrEqual(6.0 + 1e-6);
  });

  it('DECAY curves: all modes span 0.20-20.0 s; Room is the natural exponential, Plate / Chamber / Ambient keep the steep power taper', () => {
    expect(REVERB_TAPER_EXPONENT).toBeGreaterThanOrEqual(1.8);
    expect(REVERB_DECAY_CURVES.room).toMatchObject({ min: 0.2, max: 20.0, curve: 'exp' });
    expect(REVERB_DECAY_CURVES.ambient).toMatchObject({ min: 0.2, max: 20.0 });
    for (const mode of REVERB_MODES) {
      const { min, max } = REVERB_DECAY_CURVES[mode];
      expect(decayFromNorm(mode, 0)).toBeCloseTo(min, 9);
      expect(decayFromNorm(mode, 1)).toBeCloseTo(max, 9);
    }
    for (const mode of ['plate', 'chamber', 'ambient']) {
      const { min, max } = REVERB_DECAY_CURVES[mode];
      expect(decayFromNorm(mode, 0.35)).toBeLessThan(min + (max - min) * 0.2);
      expect(decayFromNorm(mode, 0.7)).toBeLessThan(min + (max - min) * 0.6);
    }
    // Room: geometric midpoint at 50% (smooth natural response, no cubic taper) and constant ratio per fader step.
    expect(decayFromNorm('room', 0.5)).toBeCloseTo(Math.sqrt(0.2 * 20.0), 9);
    expect(decayFromNorm('room', 0.25) / decayFromNorm('room', 0)).toBeCloseTo(decayFromNorm('room', 0.5) / decayFromNorm('room', 0.25), 9);
    expect(decayFromNorm('plate', 1)).toBeCloseTo(20.0, 9);
    expect(decayFromNorm('chamber', 1)).toBeCloseTo(20.0, 9);
    expect(decayFromNorm('ambient', 1)).toBeCloseTo(20.0, 9);
    expect(decayFromNorm('room', 0)).toBeCloseTo(0.2, 9);
    expect(decayFromNorm('ambient', 0)).toBeCloseTo(0.2, 9);
  });

  it('DECAY norm <-> seconds is a monotonic round trip across all modes', () => {
    for (const mode of REVERB_MODES) {
      let prev = -Infinity;
      for (let i = 0; i <= 100; i++) {
        const sec = decayFromNorm(mode, i / 100);
        expect(sec).toBeGreaterThan(prev);
        prev = sec;
      }
      for (const norm of [0.1, 0.25, 0.5, 0.75, 0.9]) {
        expect(normFromDecay(mode, decayFromNorm(mode, norm))).toBeCloseTo(norm, 9);
      }
    }
  });

  it('SIZE taper: Room is linear (natural); Plate / Chamber / Ambient use the steep exponent', () => {
    expect(REVERB_SIZE_EXPONENT.room).toBe(1);
    for (const mode of ['plate', 'chamber', 'ambient']) expect(REVERB_SIZE_EXPONENT[mode]).toBe(REVERB_TAPER_EXPONENT);
  });

  it('every mode renders a finite, non-silent tail (Plate / Chamber / Ambient have no early taps)', () => {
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
    const irR = ir.getChannelData(1);
    let peakIr = 0;
    for (let i = 0; i < irL.length; i++) peakIr = Math.max(peakIr, Math.abs(irL[i]), Math.abs(irR[i]));
    let peakOff = 0;
    for (let i = 0; i < offline.wetL.length; i++) peakOff = Math.max(peakOff, Math.abs(offline.wetL[i]));
    expect(peakIr).toBeGreaterThan(0);
    expect(peakIr).toBeLessThanOrEqual(0.45 + 1e-6);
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

  it('WET shaper: off = static 1.0; normal polarity gates to a 0 floor at 100% depth (gated reverb / dub throw)', () => {
    expect(reverbWetGain(null, 0, 120)).toBe(1);
    const sh = { enabled: true, preset: '4/4', stepDiv: '1/4', steps: [1, 0, 1, 0, 1, 0, 1, 0], contour: 'pluck', rate: 0.6, depth: 1 };
    const g = Array.from({ length: 400 }, (_, i) => reverbWetGain(sh, i * 0.005, 120));
    expect(Math.max(...g)).toBeGreaterThan(0.9);
    expect(Math.min(...g)).toBeLessThan(0.02);
    expect(g.every((v) => v >= 0 && v <= 1)).toBe(true);
    const half = Array.from({ length: 400 }, (_, i) => reverbWetGain({ ...sh, depth: 0.5 }, i * 0.005, 120));
    expect(Math.min(...half)).toBeGreaterThanOrEqual(0.5 - 1e-9);
  });

  it('WET shaper [ INV ]: sidechain duck is the exact complement shape (ducks on hits, swells between)', () => {
    const sh = { enabled: true, preset: '4/4', stepDiv: '1/4', steps: [1, 0, 1, 0, 1, 0, 1, 0], contour: 'pluck', rate: 0.6, depth: 1 };
    for (let i = 0; i < 200; i++) {
      const t = i * 0.01;
      expect(reverbWetGain({ ...sh, depth: -1 }, t, 120) + reverbWetGain(sh, t, 120)).toBeCloseTo(1, 9);
    }
    const inv = Array.from({ length: 100 }, (_, i) => reverbWetGain({ ...sh, depth: -1 }, i * 0.005, 120));
    expect(Math.min(...inv)).toBeLessThan(0.1);
    expect(Math.max(...inv)).toBeGreaterThan(0.99);
  });

  it('shaper target resolves to wet by default; SIZE / DAMP modulate the shaped value, WET leaves it untouched', () => {
    expect(resolveReverbShaperTarget(undefined)).toBe('wet');
    expect(resolveReverbShaperTarget('size')).toBe('size');
    expect(resolveReverbShaperTarget('bogus')).toBe('wet');
    const sh = { enabled: true, preset: '4/4', stepDiv: '1/4', steps: [1, 1, 1, 1, 1, 1, 1, 1], contour: 'wave', rate: 0.6, depth: 1 };
    expect(reverbShapedParam('wet', sh, 35, 0, 120)).toBe(35);
    expect(reverbShapedParam('size', sh, 35, 0.125, 120)).toBeGreaterThan(70);
    expect(reverbShapedParam('damping', sh, 8000, 0.125, 120)).toBeGreaterThan(12000);
    expect(reverbShapedParam('size', { ...sh, enabled: false }, 35, 0, 120)).toBe(35);
  });

  it('offline applyReverb: WET gate (bloomEnv = 0) removes the wet tail; ducked wet is quieter than ungated', () => {
    const mk = () => { const L = new Float32Array(SR / 2); L[0] = 1; return [L, Float32Array.from(L)]; };
    const run = (env) => { const [L, R] = mk(); applyReverb(L, R, L.length, true, 1.0, 12000, 1, 'ambient', 35, { bloomEnv: env }); return rms(L.subarray(2000)); };
    expect(run(new Float32Array(SR / 2).fill(0))).toBeLessThan(1e-6);
    expect(run(new Float32Array(SR / 2).fill(0.5))).toBeLessThan(run(null));
  });
  it('WET pips: anchor = resting DRY/WET, hairline = gate floor (0 at 100% TALK DEPTH); null when SHAPER OFF', () => {
    const full = reverbTelemetryNorms(40, { enabled: true, depth: 1 }, 'wet');
    expect(full.anchorNorm).toBeCloseTo(0.4, 9);
    expect(full.targetNorm).toBeCloseTo(0, 9);
    expect(reverbTelemetryNorms(40, { enabled: true, depth: -0.5 }, 'wet').targetNorm).toBeCloseTo(0.2, 9);
    expect(reverbTelemetryNorms(40, { enabled: false, depth: 1 }, 'wet').targetNorm).toBeNull();
    const { needleNorm } = computeReverbVisualNeedle(40, { enabled: true, preset: '4/4', stepDiv: '1/4', steps: [1, 0, 1, 0, 1, 0, 1, 0], contour: 'pluck', rate: 0.6, depth: 1 }, 0.3, 120, 'wet');
    expect(needleNorm).toBeGreaterThanOrEqual(0);
    expect(needleNorm).toBeLessThanOrEqual(0.4 + 1e-9);
  });


  it('SIZE / TALK DEPTH pips stay bounded in [0, 1] across [ INV ] states', () => {
    const on = { enabled: true, depth: 0.8 };
    const inv = { enabled: true, depth: -0.8 };
    for (const sh of [on, inv]) {
      const { anchorNorm, targetNorm } = reverbTelemetryNorms(60, sh, "size");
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

describe('Sub-C EOSS: 04 REVERB HIGH DAMP range + IR sizing / memo', () => {
  it('HIGH DAMP floor is 500 Hz and a 500 Hz tail is darker than an 18 kHz tail (HF first-difference energy ratio)', () => {
    expect(REVERB_HIGHDAMP_MIN_HZ).toBe(500);
    const hfRatio = (hz) => {
      const { wetL } = renderReverbCircuit(impulse(SR), impulse(SR), SR, { mode: 'room', decaySec: 1.0, highDampHz: hz, size: 50, sampleRate: SR });
      const tail = wetL.subarray(4000);
      let hf = 0; let total = 0;
      for (let i = 1; i < tail.length; i++) { const d = tail[i] - tail[i - 1]; hf += d * d; total += tail[i] * tail[i]; }
      return hf / Math.max(1e-12, total);
    };
    expect(hfRatio(500)).toBeLessThan(hfRatio(18000) * 0.5);
  });

  it('IR length follows decay + pre-delay (Tight Studio Room ~0.66 s) and an identical signature returns the memoised IR', () => {
    const a = buildReverbCircuitIR({ mode: 'room', decaySec: 0.35, preDelayMs: 6, sampleRate: SR });
    const b = buildReverbCircuitIR({ mode: 'room', decaySec: 0.35, preDelayMs: 6, sampleRate: SR });
    expect(b).toBe(a);
    expect(a.duration).toBeGreaterThanOrEqual(0.6);
    expect(a.duration).toBeLessThan(0.7);
  });
});

describe('Sub-C EOSS: 04 REVERB factory presets + 4-target routing', () => {
  it('all 4 REVERB_PRESETS render distinct, finite, stereo-decorrelated (L !== R) impulse responses', () => {
    expect(REVERB_PRESET_NAMES).toEqual(['Tight Studio Room', 'Warm Chamber', 'Bright Vocal Plate', 'Infinite Ambient Cloud']);
    const sigs = REVERB_PRESET_NAMES.map((name) => {
      const p = REVERB_PRESETS[name];
      const ir = buildReverbCircuitIR({ mode: 'ambient', decaySec: p.decay, size: p.size, diffusion: p.diffusion, modulation: p.modulation, lowCutHz: p.lowCut, highDampHz: p.highDamp, preDelayMs: p.preDelay, sampleRate: SR });
      const L = ir.getChannelData(0); const R = ir.getChannelData(1);
      expect(finite(L) && finite(R)).toBe(true);
      expect(Array.from(L)).not.toEqual(Array.from(R));
      return Array.from(L.subarray(0, 4000)).map((v) => v.toFixed(5)).join(',');
    });
    expect(new Set(sigs).size).toBe(REVERB_PRESET_NAMES.length);
  });

  it('resolveReverbShaperTarget and the store route all 4 targets (wet / size / diffusion / highDamp); legacy damping maps to highDamp', async () => {
    const { useAppStore } = await import('../../store/useAppStore.js');
    for (const t of ['wet', 'size', 'diffusion', 'highDamp']) {
      expect(resolveReverbShaperTarget(t)).toBe(t);
      useAppStore.getState().setReverbShaperTarget(t);
      expect(useAppStore.getState().reverbShaperTarget).toBe(t);
    }
    expect(resolveReverbShaperTarget('damping')).toBe('highDamp');
    expect(resolveReverbShaperTarget('bogus')).toBe('wet');
    useAppStore.getState().setReverbShaperTarget('wet');
  });
});

describe('Sub-C EOSS: 04 REVERB shaper crash guard', () => {
  it('reverbShaperTarget defaults to wet and SHAPER ON renders finite corridors for wet / size / damping without throwing', async () => {
    const { useAppStore } = await import('../../store/useAppStore.js');
    expect(useAppStore.getState().reverbShaperTarget).toBe('wet');
    const shaper = { enabled: true, preset: '4/4', stepDiv: '1/4', steps: [1, 0, 1, 0, 1, 0, 1, 0], contour: 'pluck', rate: 0.6, depth: 1 };
    for (const t of ['wet', 'size', 'damping']) {
      const base = t === 'damping' ? 50 : 35;
      expect(() => {
        const tel = reverbTelemetryNorms(base, shaper, t);
        const { needleNorm } = computeReverbVisualNeedle(base, shaper, 0.3, 120, t);
        expect(Number.isFinite(tel.anchorNorm)).toBe(true);
        expect(Number.isFinite(needleNorm)).toBe(true);
        if (tel.targetNorm !== null) expect(Number.isFinite(tel.targetNorm)).toBe(true);
      }).not.toThrow();
    }
  });
});


describe('Sub-C EOSS: 04 REVERB live DAMP sweep (HIGH DAMP 500 Hz dark vs 18 kHz open)', () => {
  it('shaper sweep endpoints yield a measurable HF spectral delta (500 Hz vs 18 kHz)', () => {
    const hfRatio = (hz) => {
      const { wetL } = renderReverbCircuit(impulse(SR), impulse(SR), SR, { mode: 'room', decaySec: 1.0, highDampHz: hz, size: 50, sampleRate: SR });
      const tail = wetL.subarray(4000);
      let hf = 0; let total = 0;
      for (let i = 1; i < tail.length; i++) { const d = tail[i] - tail[i - 1]; hf += d * d; total += tail[i] * tail[i]; }
      return hf / Math.max(1e-12, total);
    };
    const dark = hfRatio(500);
    const open = hfRatio(18000);
    expect(Number.isFinite(dark) && Number.isFinite(open)).toBe(true);
    expect(open / Math.max(1e-12, dark)).toBeGreaterThan(2);
  });
});


describe('Sub-C EOSS: 04 REVERB FFT overlap-add convolver benchmark', () => {
  it('applyReverb renders a 10 s stereo buffer in < 500 ms (warm IR cache)', () => {
    const N = 480000;
    const p = REVERB_PRESETS['Tight Studio Room'];
    const opts = { preDelayMs: p.preDelay, lowCutHz: p.lowCut, highDampHz: p.highDamp, diffusion: p.diffusion, modulation: p.modulation };
    const mk = () => {
      const L = new Float32Array(N); const R = new Float32Array(N);
      for (let i = 0; i < N; i++) { L[i] = Math.sin(i * 0.01) * 0.5; R[i] = Math.cos(i * 0.013) * 0.5; }
      return [L, R];
    };
    const [wL, wR] = mk();
    applyReverb(wL, wR, N, true, p.decay, p.highDamp, 0.5, 'room', p.size, opts);
    const [L, R] = mk();
    const t0 = performance.now();
    applyReverb(L, R, N, true, p.decay, p.highDamp, 0.5, 'room', p.size, opts);
    const ms = performance.now() - t0;
    console.log(`[bench] applyReverb 10 s stereo (${N} samples): ${ms.toFixed(1)} ms`);
    // Isolated runtime is < 100 ms; 500 ms prevents false failures under 31-file parallel Vitest CPU contention.
    expect(ms).toBeLessThan(500);
    expect(Number.isFinite(L[N - 1]) && Number.isFinite(R[N - 1])).toBe(true);
  });
});

