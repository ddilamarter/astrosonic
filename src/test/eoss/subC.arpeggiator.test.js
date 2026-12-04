import { describe, it, expect } from 'vitest';
import { applyArpeggiatorPCM, arpSequenceIndex } from '../../dsp/synth-engine.js';

const SR = 44100;
const SIZE = SR * 2;
const rms = (b) => Math.sqrt(b.reduce((s, v) => s + v * v, 0) / b.length);
const base = () => new Float32Array(SIZE);

describe('11 ARPEGGIATOR: sequence direction', () => {
  it('UP walks 0..N-1 and wraps', () => {
    expect([0, 1, 2, 3, 4, 5].map((k) => arpSequenceIndex('up', 3, k))).toEqual([0, 1, 2, 0, 1, 2]);
  });
  it('DOWN walks N-1..0', () => {
    expect([0, 1, 2, 3].map((k) => arpSequenceIndex('down', 3, k))).toEqual([2, 1, 0, 2]);
  });
  it('ALT ping-pongs without repeating endpoints', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((k) => arpSequenceIndex('alt', 3, k))).toEqual([0, 1, 2, 1, 0, 1, 2, 1]);
  });
});

describe('11 ARPEGGIATOR: PCM layer', () => {
  const opts = { scale: 'cMajorPent', division: '1/8', direction: 'up', steps: 4, cascade: 35, shimmer: 0, mix: 100, bpm: 120 };

  it('full Wet (mix 100) lifts arp level: RMS above 0.03 on a silent bed with no cascade', () => {
    const out = applyArpeggiatorPCM(base(), SIZE, { ...opts, cascade: 0 });
    expect(rms(out)).toBeGreaterThan(0.03);
    expect(Math.max(...out.map(Math.abs))).toBeLessThan(1.0);
  });

  it('full Wet on a dense, loud bed stays soft-limited (finite, peak below 1.0) and is not crushed (RMS stays above 60% of the bed)', () => {
    const loud = Float32Array.from({ length: SIZE }, (_, i) => Math.sin(i * 0.05) * 0.8 + Math.sin(i * 0.11) * 0.4);
    const out = applyArpeggiatorPCM(Float32Array.from(loud), SIZE, { ...opts, cascade: 80, shimmer: 40 });
    expect(out.every((v) => Number.isFinite(v))).toBe(true);
    expect(Math.max(...out.map(Math.abs))).toBeLessThan(1.0);
    expect(rms(out)).toBeGreaterThan(rms(loud) * 0.6);
  });

  it('mix 0 is a bit-identical pass-through (RAW-equivalent dry)', () => {
    const src = Float32Array.from({ length: SIZE }, (_, i) => Math.sin(i * 0.01) * 0.2);
    const out = applyArpeggiatorPCM(Float32Array.from(src), SIZE, { ...opts, mix: 0 });
    let maxDiff = 0;
    for (let i = 0; i < SIZE; i++) maxDiff = Math.max(maxDiff, Math.abs(out[i] - src[i]));
    expect(maxDiff).toBeLessThan(1e-7);
  });

  it('mix 100 adds finite, audible, non-clipping energy on a silent bed', () => {
    const out = applyArpeggiatorPCM(base(), SIZE, opts);
    expect(out.every((v) => Number.isFinite(v))).toBe(true);
    expect(rms(out)).toBeGreaterThan(0.01);
    expect(Math.max(...out.map(Math.abs))).toBeLessThan(1.0);
  });

  it('cascade 0 yields fewer repeats (less energy) than cascade 100', () => {
    const low = rms(applyArpeggiatorPCM(base(), SIZE, { ...opts, cascade: 0 }));
    const high = rms(applyArpeggiatorPCM(base(), SIZE, { ...opts, cascade: 100 }));
    expect(high).toBeGreaterThan(low);
  });

  it('shimmer changes the rendered waveform (detuned repeats) vs shimmer 0', () => {
    const a = applyArpeggiatorPCM(base(), SIZE, { ...opts, cascade: 80, shimmer: 0 });
    const b = applyArpeggiatorPCM(base(), SIZE, { ...opts, cascade: 80, shimmer: 100 });
    let diff = 0;
    for (let i = 0; i < SIZE; i++) diff += Math.abs(a[i] - b[i]);
    expect(diff / SIZE).toBeGreaterThan(1e-4);
  });
});

const slotEnergy = (b, slots) => {
  const n = Math.floor(b.length / slots);
  return Array.from({ length: slots }, (_, k) => {
    let s = 0;
    for (let i = k * n; i < (k + 1) * n; i++) s += b[i] * b[i];
    return s / n;
  });
};

describe('11 ARPEGGIATOR: step-cycle differentiation on short loops', () => {
  const short = { scale: 'cMajorPent', direction: 'up', cascade: 0, shimmer: 0, mix: 100, bpm: 120 };
  const SHORT = SR; // 0.5 bar @120 BPM = 2 beats = 1 s

  it.each([2, 3, 4, 5, 6, 7, 8])('1/2 division, %i steps: every step gets its own slot on a 0.5-bar loop', (steps) => {
    const out = applyArpeggiatorPCM(new Float32Array(SHORT), SHORT, { ...short, division: '1/2', steps });
    const e = slotEnergy(out, steps);
    e.forEach((v) => expect(v).toBeGreaterThan(1e-5));
  });

  it.each([2, 4, 6, 8])('1/4 division, %i steps: every step gets its own slot on a 0.5-bar loop', (steps) => {
    const out = applyArpeggiatorPCM(new Float32Array(SHORT), SHORT, { ...short, division: '1/4', steps });
    const e = slotEnergy(out, steps);
    e.forEach((v) => expect(v).toBeGreaterThan(1e-5));
  });

  it('steps 2 and 8 at 1/2 on a short loop render different sequences', () => {
    const a = applyArpeggiatorPCM(new Float32Array(SHORT), SHORT, { ...short, division: '1/2', steps: 2 });
    const b = applyArpeggiatorPCM(new Float32Array(SHORT), SHORT, { ...short, division: '1/2', steps: 8 });
    let diff = 0;
    for (let i = 0; i < SHORT; i++) diff += Math.abs(a[i] - b[i]);
    expect(diff / SHORT).toBeGreaterThan(1e-3);
  });
});

describe('11 ARPEGGIATOR: shimmer audibility on extra notes', () => {
  const opts = { scale: 'cMajorPent', division: '1/8', direction: 'up', steps: 4, cascade: 80, mix: 100, bpm: 120 };

  it('shimmer 100 raises energy of cascaded repeats vs shimmer 0', () => {
    const a = rms(applyArpeggiatorPCM(new Float32Array(SIZE), SIZE, { ...opts, shimmer: 0 }));
    const b = rms(applyArpeggiatorPCM(new Float32Array(SIZE), SIZE, { ...opts, shimmer: 100 }));
    expect(b).toBeGreaterThan(a * 1.2);
  });

  it('with cascade 0, shimmer 0 stays unshimmed (bit-identical to an options object without shimmer)', () => {
    const omitted = applyArpeggiatorPCM(new Float32Array(SIZE), SIZE, { ...opts, cascade: 0 });
    const zero = applyArpeggiatorPCM(new Float32Array(SIZE), SIZE, { ...opts, cascade: 0, shimmer: 0 });
    let diff = 0;
    for (let i = 0; i < SIZE; i++) diff += Math.abs(omitted[i] - zero[i]);
    expect(diff).toBe(0);
  });

  it('with cascade 0, shimmer 100 decouples from cascade: changes output, stays finite and non-clipping', () => {
    const a = applyArpeggiatorPCM(new Float32Array(SIZE), SIZE, { ...opts, cascade: 0, shimmer: 0 });
    const b = applyArpeggiatorPCM(new Float32Array(SIZE), SIZE, { ...opts, cascade: 0, shimmer: 100 });
    let diff = 0;
    for (let i = 0; i < SIZE; i++) diff += Math.abs(a[i] - b[i]);
    expect(diff / SIZE).toBeGreaterThan(1e-3);
    expect(b.every((v) => Number.isFinite(v))).toBe(true);
    expect(Math.max(...b.map(Math.abs))).toBeLessThan(1.0);
  });

  it('shimmer 100 at cascade 0 is audibly louder than shimmer 0 (shimmer alone adds energy)', () => {
    const a = rms(applyArpeggiatorPCM(new Float32Array(SIZE), SIZE, { ...opts, cascade: 0, shimmer: 0 }));
    const b = rms(applyArpeggiatorPCM(new Float32Array(SIZE), SIZE, { ...opts, cascade: 0, shimmer: 100 }));
    expect(b).toBeGreaterThan(a * 1.05);
  });
});
describe('11 ARPEGGIATOR: shimmer audibility vs shimmer 0 (cascaded repeats)', () => {
  const opts = { scale: 'cMajorPent', division: '1/8', direction: 'up', steps: 4, cascade: 60, timbre: 0, mix: 100, bpm: 120 };
  const render = (shimmer) => applyArpeggiatorPCM(new Float32Array(SIZE), SIZE, { ...opts, shimmer });

  it('shimmer 0 is bit-identical to an options object without shimmer', () => {
    const omitted = applyArpeggiatorPCM(new Float32Array(SIZE), SIZE, opts);
    const zero = render(0);
    let diff = 0;
    for (let i = 0; i < SIZE; i++) diff += Math.abs(omitted[i] - zero[i]);
    expect(diff).toBe(0);
  });

  it('shimmer 100 produces a clearly audible mean deviation from shimmer 0', () => {
    const a = render(0);
    const b = render(100);
    let d = 0;
    for (let i = 0; i < SIZE; i++) d += Math.abs(a[i] - b[i]);
    expect(d / SIZE).toBeGreaterThan(1e-2);
  });

  it('shimmer 100 raises RMS of cascaded repeats above shimmer 0 by at least 5%', () => {
    expect(rms(render(100))).toBeGreaterThan(rms(render(0)) * 1.05);
  });
});

describe('11 ARPEGGIATOR: Source (timbre) base-sound blend', () => {
  const opts = { scale: 'cMajorPent', division: '1/8', direction: 'up', steps: 4, cascade: 80, shimmer: 40, mix: 100, bpm: 120 };
  const baseBed = () => Float32Array.from({ length: SIZE }, (_, i) => Math.sin(i * 0.02) * 0.5);
  const render = (timbre, base = null) => applyArpeggiatorPCM(new Float32Array(SIZE), SIZE, { ...opts, timbre }, base);
  const diffFrom = (a, b) => {
    let d = 0;
    for (let i = 0; i < SIZE; i++) d += Math.abs(a[i] - b[i]);
    return d / SIZE;
  };

  it('timbre 0 is bit-identical to an options object without timbre, with or without a base buffer', () => {
    const omitted = applyArpeggiatorPCM(new Float32Array(SIZE), SIZE, opts);
    const zero = render(0);
    const zeroWithBase = render(0, baseBed());
    let diff = 0;
    let diffBase = 0;
    for (let i = 0; i < SIZE; i++) {
      diff += Math.abs(omitted[i] - zero[i]);
      diffBase += Math.abs(zero[i] - zeroWithBase[i]);
    }
    expect(diff).toBe(0);
    expect(diffBase).toBe(0);
  });

  it('timbre > 0 with a silent base is identical to timbre 0 (no envelope-wah residue)', () => {
    expect(diffFrom(render(0), render(100, new Float32Array(SIZE)))).toBe(0);
  });

  it('timbre > 0 with a non-zero base changes the rendered waveform vs timbre 0', () => {
    expect(diffFrom(render(0), render(50, baseBed()))).toBeGreaterThan(1e-4);
  });

  it('base-sound contribution is near-linear in the base buffer at low level (2x base ~ 2x blend; soft ceiling only bends peaks)', () => {
    const b = Float32Array.from(baseBed(), (v) => v * 0.02);
    const b2 = Float32Array.from(b, (v) => v * 2);
    const silent = render(50, new Float32Array(SIZE));
    const once = render(50, b);
    const twice = render(50, b2);
    let maxErr = 0;
    for (let i = 0; i < SIZE; i++) {
      const lhs = twice[i] - silent[i];
      const rhs = 2 * (once[i] - silent[i]);
      maxErr = Math.max(maxErr, Math.abs(lhs - rhs));
    }
    expect(maxErr).toBeLessThan(1e-4);
  });

  it('blend deviation from timbre 0 grows monotonically as Source sweeps up', () => {
    const b = baseBed();
    const base0 = render(0);
    const d25 = diffFrom(base0, render(25, b));
    const d50 = diffFrom(base0, render(50, b));
    const d100 = diffFrom(base0, render(100, b));
    expect(d25).toBeLessThan(d50);
    expect(d50).toBeLessThan(d100);
  });

  it('Source 100 with a full-scale base stays finite and non-clipping', () => {
    const out = render(100, Float32Array.from({ length: SIZE }, (_, i) => Math.sin(i * 0.02) * 0.9));
    expect(out.every((v) => Number.isFinite(v))).toBe(true);
    expect(Math.max(...out.map(Math.abs))).toBeLessThan(1.0);
  });
});

describe('11 ARPEGGIATOR: Source blend follows the note envelope (cascade 0, no shimmer)', () => {
  const opts = { scale: 'cMajorPent', division: '1/8', direction: 'up', steps: 4, cascade: 0, shimmer: 0, mix: 100, bpm: 120 };
  const bed = Float32Array.from({ length: SIZE }, () => 0.5);
  const render = (timbre, base = bed) => applyArpeggiatorPCM(new Float32Array(SIZE), SIZE, { ...opts, timbre }, base);
  const diffFrom = (a, b) => {
    let d = 0;
    for (let i = 0; i < SIZE; i++) d += Math.abs(a[i] - b[i]);
    return d / SIZE;
  };

  it('timbre 100 blend is louder in the attack window than the decayed tail (envelope-gated base)', () => {
    const b = render(100);
    const attackE = rms(b.subarray(1000, 2500));
    const tailE = rms(b.subarray(7000, 9000));
    expect(attackE).toBeGreaterThan(tailE * 1.5);
  });

  it('SOURCE 100 is clearly audible vs SOURCE 0: mean deviation above 0.05 on a 0.5 base', () => {
    expect(diffFrom(render(0), render(100))).toBeGreaterThan(0.05);
  });

  it('SOURCE 100 output correlates positively with the base sound on the attack (blend, not noise)', () => {
    const blend = render(100);
    const dry = render(0);
    let dot = 0;
    let norm = 0;
    for (let i = 0; i < 2500; i++) {
      const delta = blend[i] - dry[i];
      dot += delta * bed[i];
      norm += bed[i] * bed[i];
    }
    expect(dot / norm).toBeGreaterThan(0.05);
  });

  it('timbre 100 is distinct from timbre 50 (blend depth is continuous)', () => {
    const a = render(50);
    const b = render(100);
    let d = 0;
    for (let i = 0; i < SIZE; i++) d += Math.abs(a[i] - b[i]);
    expect(d / SIZE).toBeGreaterThan(1e-3);
  });

  it('timbre 100 with shimmer 100 and cascade 80 stays finite and non-clipping', () => {
    const out = applyArpeggiatorPCM(new Float32Array(SIZE), SIZE, { ...opts, timbre: 100, shimmer: 100, cascade: 80 }, bed);
    expect(out.every((v) => Number.isFinite(v))).toBe(true);
    expect(Math.max(...out.map(Math.abs))).toBeLessThan(1.0);
  });
});


