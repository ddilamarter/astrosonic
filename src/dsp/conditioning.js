/**
 * Pre-Induction Conditioning Bench: shared, pure utilities.
 *
 * Imported by the Ingest Lab UI (conditioned trace + induction), ScratchpadSynth (audition) and
 * SynthEngine (Track 1 playback) so all three derive pitch from the exact same math (audio parity).
 *
 * recipe = { detrend: boolean, smoothing: 1|3|7|15, contrast: 1..8, register: 'sub'|'bass'|'mid'|'treble'|'shimmer'
 *            (legacy 'baritone' -> 'mid', 'high' -> 'shimmer'),
 *            quantize: 'continuous'|'chromatic'|'pentatonic', sigma: 0..3 }
 * `smoothing` is the odd moving-average window size in samples (1 = Off).
 * `sigma` is Gaussian smoothing standard deviation (0 = Off, higher = more smoothing).
 */

import { scaleRootMidi } from '../constants/scaleConstants.js';

export const DEFAULT_RECIPE = Object.freeze({
  detrend: false,
  smoothing: 1,
  contrast: 1,
  register: 'sub',
  quantize: 'continuous',
  deltaMode: false,
  sigma: 0
});

// 5-tier register ladder: each spans two octaves (base .. base * 4). Legacy ids are aliased.
export const REGISTER_BASE_HZ = { sub: 30, bass: 60, mid: 120, treble: 250, shimmer: 500 };
const REGISTER_ALIASES = { baritone: 'mid', high: 'shimmer' };
const PENTATONIC_STEPS = [0, 3, 5, 7, 10, 12]; // minor pentatonic + octave wrap

function median(arr) {
  const n = arr.length;
  if (n === 0) return 0.5;
  const sorted = Float64Array.from(arr).sort();
  const mid = n >> 1;
  return n % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Applies delta -> detrend -> gaussian -> smoothing -> contrast to a normalised [0,1] vector. Returns a new Float32Array in [0,1]. */
export function applyConditioning(rawPoints, recipe) {
  const r = { ...DEFAULT_RECIPE, ...(recipe || {}) };
  const n = rawPoints ? rawPoints.length : 0;
  if (n === 0) return new Float32Array(0);

  let cur = Float64Array.from(rawPoints);

  // 0) Delta Mode: calculate discrete derivative (rate-of-change) before other transforms
  if (r.deltaMode && n > 1) {
    const delta = new Float64Array(n);
    delta[0] = 0; // first sample has no predecessor
    for (let i = 1; i < n; i++) {
      delta[i] = cur[i] - cur[i - 1];
    }
    cur = renormalizeIfOutOfRange(delta);
  }

  // 1) Detrend: least-squares line y = m*x + b removed, residual re-centred on 0.5.
  if (r.detrend && n > 1) {
    let sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (let i = 0; i < n; i++) {
      sx += i; sy += cur[i]; sxx += i * i; sxy += i * cur[i];
    }
    const denom = n * sxx - sx * sx;
    const m = denom !== 0 ? (n * sxy - sx * sy) / denom : 0;
    const b = (sy - m * sx) / n;
    for (let i = 0; i < n; i++) cur[i] = cur[i] - (m * i + b) + 0.5;
    cur = renormalizeIfOutOfRange(cur);
  }

  // 2) Gaussian smoothing: σ-weighted convolution (σ=0 bypasses, σ>0 applies weighted blur).
  const sigma = Math.max(0, Number(r.sigma) || 0);
  if (sigma > 0.01 && n > 1) {
    cur = applyGaussianSmoothing(cur, sigma);
  }

  // 3) Jitter smoothing: centred moving average (window = smoothing, edges use the available samples).
  const win = Math.max(1, Math.floor(Number(r.smoothing) || 1));
  if (win > 1 && n > 1) {
    const half = (win - 1) >> 1;
    const prefix = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) prefix[i + 1] = prefix[i] + cur[i];
    const sm = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const lo = Math.max(0, i - half);
      const hi = Math.min(n - 1, i + half);
      sm[i] = (prefix[hi + 1] - prefix[lo]) / (hi - lo + 1);
    }
    cur = sm;
  }

  // 4) Dynamic contrast: scale deviations around the median (1x..8x), clamped to [0,1].
  const factor = Math.min(8, Math.max(1, Number(r.contrast) || 1));
  const med = median(cur);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    out[i] = Math.min(1.0, Math.max(0.0, 0.5 + (cur[i] - med) * factor));
  }
  return out;
}

/**
 * Gaussian smoothing with standard deviation σ.
 * Kernel = exp(-x²/(2σ²)) / √(2πσ²), truncated at ±3σ.
 * Edge handling: reflects values at boundaries.
 */
function applyGaussianSmoothing(data, sigma) {
  const n = data.length;
  const radius = Math.ceil(3 * sigma); // 99.7% of Gaussian mass within ±3σ
  const kernelSize = 2 * radius + 1;
  
  // Build normalized Gaussian kernel
  const kernel = new Float64Array(kernelSize);
  let sum = 0;
  for (let i = 0; i < kernelSize; i++) {
    const x = i - radius;
    kernel[i] = Math.exp(-(x * x) / (2 * sigma * sigma));
    sum += kernel[i];
  }
  // Normalize kernel to sum to 1
  for (let i = 0; i < kernelSize; i++) kernel[i] /= sum;
  
  // Convolve with edge reflection
  const smoothed = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let val = 0;
    for (let k = 0; k < kernelSize; k++) {
      const offset = k - radius;
      let idx = i + offset;
      // Reflect at boundaries
      if (idx < 0) idx = -idx;
      if (idx >= n) idx = 2 * (n - 1) - idx;
      if (idx < 0 || idx >= n) continue; // safety for very small arrays
      val += data[idx] * kernel[k];
    }
    smoothed[i] = val;
  }
  
  return smoothed;
}

// Min-max rescale into [0,1] only when the vector escaped that range (preserves in-range data).
function renormalizeIfOutOfRange(v) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < v.length; i++) { if (v[i] < lo) lo = v[i]; if (v[i] > hi) hi = v[i]; }
  if (lo >= 0 && hi <= 1) return v;
  const span = hi - lo;
  if (!(span > 0)) return v.map(() => 0.5);
  return v.map((x) => (x - lo) / span);
}

/**
 * Conductor tonic (Hz) for a scale key: the A440 equal-tempered root of the scale. Single source of truth
 * for Track 1 (SynthEngine._renderTrackPCM) and the Ingest Lab audition (ScratchpadSynth), so both anchor
 * custom datasets to the same root.
 */
export function tonicFreqForScale(scaleKey) {
  const tonicMidi = scaleRootMidi[scaleKey] || 60;
  return 440 * Math.pow(2, (tonicMidi - 69) / 12);
}

/** Maps a conditioned value v in [0,1] to Hz via register base + quantization. */
export function conditionedValueToHz(v, recipe, tonicFreq = null) {
  const register = (recipe && recipe.register) || DEFAULT_RECIPE.register;
  const quantize = (recipe && recipe.quantize) || DEFAULT_RECIPE.quantize;
  let base = REGISTER_BASE_HZ[REGISTER_ALIASES[register] || register] || REGISTER_BASE_HZ.sub;
  // Harmonic key anchoring: root = tonic transposed to the octave nearest the register base.
  if (typeof tonicFreq === 'number' && tonicFreq > 0 && isFinite(tonicFreq)) {
    const octShift = Math.round(Math.log2(base / tonicFreq));
    base = tonicFreq * Math.pow(2, octShift);
  }
  const f = base * Math.pow(2, 2 * v);

  if (quantize === 'chromatic') {
    return 440 * Math.pow(2, Math.round(12 * Math.log2(f / 440)) / 12);
  }
  if (quantize === 'pentatonic') {
    const semis = 12 * Math.log2(f / base); // 0..24 above the register root
    const octave = Math.floor(semis / 12);
    const rem = semis - octave * 12;
    let best = PENTATONIC_STEPS[0];
    for (let i = 1; i < PENTATONIC_STEPS.length; i++) {
      if (Math.abs(PENTATONIC_STEPS[i] - rem) < Math.abs(best - rem)) best = PENTATONIC_STEPS[i];
    }
    return base * Math.pow(2, (octave * 12 + best) / 12);
  }
  return f;
}

/** Silence gate threshold (control value 0..1): samples below it are muted when a recipe gate is on. */
export const GATE_LEVEL = 0.05;

/**
 * Shared custom-dataset value -> Hz mapper (Vault PLAY, Main Deck RAW and FX). A saved floorHz/ceilHz range is
 * log-interpolated; otherwise the register/quantize recipe maps it via conditionedValueToHz (stock path unchanged).
 */
export function recipeValueToHz(v, recipe, tonicFreq = null) {
  const hasRange = Boolean(recipe) && Number.isFinite(recipe.floorHz) && Number.isFinite(recipe.ceilHz)
    && recipe.floorHz > 0 && recipe.ceilHz > recipe.floorHz;
  if (hasRange) {
    const t = Math.min(1, Math.max(0, v));
    return recipe.floorHz * Math.pow(recipe.ceilHz / recipe.floorHz, t);
  }
  return conditionedValueToHz(v, recipe, tonicFreq);
}


/**
 * Single-cycle wavetable from a normalised curve: DC-removed (mean-centred) and peak-normalised to [-1, 1].
 * Pure; returns a finite Float32Array (all zeros when the input is empty or flat).
 */
export function toWavetable(samples) {
  const n = samples ? samples.length : 0;
  const out = new Float32Array(n);
  if (n < 1) return out;
  let sum = 0;
  let count = 0;
  for (let i = 0; i < n; i++) { if (Number.isFinite(samples[i])) { sum += samples[i]; count++; } }
  const mean = count ? sum / count : 0;
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const v = Number.isFinite(samples[i]) ? samples[i] - mean : 0;
    out[i] = v;
    peak = Math.max(peak, Math.abs(v));
  }
  if (peak > 0) for (let i = 0; i < n; i++) out[i] /= peak;
  return out;
}

/** Linear, wrapping read of a single-cycle table at phase (radians). */
export function readWavetable(table, phase) {
  const n = table.length;
  if (n < 1) return 0;
  const TWO_PI = Math.PI * 2;
  const t = ((phase % TWO_PI) + TWO_PI) % TWO_PI / TWO_PI;
  const pos = t * n;
  const i0 = Math.floor(pos) % n;
  const i1 = (i0 + 1) % n;
  return table[i0] + (table[i1] - table[i0]) * (pos - Math.floor(pos));
}
