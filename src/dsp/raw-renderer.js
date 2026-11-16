/**
 * Pure L3 Raw Renderer: shared mono PCM generator for both Ingest Lab Raw Audition (State A)
 * and Main Deck Track [ RAW ] bypassed synthesis.
 *
 * Implements all three archetypes using continuous phase (no integer cycle rounding) and linear
 * sample interpolation. Applies click-free 5 ms sine tapers at both loop edges and normalizes
 * peak to PREVIEW_BUFFER_PEAK (0.25).
 */

import { recipeValueToHz, GATE_LEVEL, toWavetable, readWavetable, tonicFreqForScale } from './conditioning.js';
import {
  tileCycleCount, clampPeriodMs, getStockSamples, defaultArchetypeForId, defaultPeriodMsForId
} from '../data/telemetryLoader.js';

export const PREVIEW_BUFFER_PEAK = 0.25;
const TWO_PI = Math.PI * 2;
const EDGE_FADE_SECONDS = 0.005;

// Strict neutral recipe for RAW path: no register shift, no smoothing, no quantization.
export const RAW_PREVIEW_RECIPE = Object.freeze({
  register: 'mid',
  quantize: 'continuous',
  detrend: false,
  smoothing: 0,
  contrast: 1,
  sigma: 0,
  deltaMode: false
});

/**
 * Maps a normalized value to Hz. A saved floorHz/ceilHz range is log-interpolated exactly like the Vault
 * [ ▶ PLAY ] audition (valueToHzRange); otherwise the register/quantize recipe maps it (conditionedValueToHz).
 */
function rawValueToHz(v, recipe, tonic) {
  return recipeValueToHz(v, recipe, tonic);
}

/**
 * Linear read of a normalized curve at fractional position t in [0, 1).
 * Identical interpolation logic to scratchpad-synth and synth-engine for acoustic parity.
 */
function sampleCurve(data, t) {
  const n = data.length;
  const pos = t * (n - 1);
  const i = Math.floor(pos);
  const f = pos - i;
  const a = data[i];
  const b = data[Math.min(n - 1, i + 1)];
  return a + (b - a) * f;
}

/**
 * Unified Raw Loop Renderer.
 *
 * @param {Object} opts
 * @param {Float32Array|Array} opts.samples - Normalized [0, 1] source data
 * @param {string} opts.archetype - 'pulse-train' | 'event-sweep' | 'wavetable'
 * @param {number} opts.periodMs - Rotational period (ms) for pulse-train
 * @param {number} opts.tonicFreq - C0 conductor tonic (Hz)
 * @param {number} [opts.octMultiplier=1] - Octave shift multiplier (1 = unity, 2 = +1 oct)
 * @param {number} opts.loopSeconds - Loop duration (seconds)
 * @param {number} [opts.sampleRate=44100] - Audio sample rate (Hz)
 * @returns {Float32Array} Mono raw PCM buffer, length = round(loopSeconds * sampleRate), peak = 0.25
 */
export function renderRawLoopBuffer({
  samples,
  archetype,
  periodMs,
  tonicFreq,
  octMultiplier = 1,
  loopSeconds,
  sampleRate = 44100,
  recipe = null
}) {
  // Sanitize inputs
  const src = samples ? Float32Array.from(samples) : new Float32Array(0);
  const n = src.length;
  const sr = Math.max(1, Number(sampleRate) || 44100);
  const loopSec = Math.max(0.01, Number(loopSeconds) || 1);
  const length = Math.max(1, Math.round(loopSec * sr));
  const out = new Float32Array(length);

  if (n < 1) return out; // silent when source is empty

  const tonic = typeof tonicFreq === 'number' && tonicFreq > 0 ? tonicFreq : null;
  const octMult = Math.max(0.25, Math.min(4, Number(octMultiplier) || 1));
  // Stock / unsaved renders keep the neutral RAW recipe; custom assets pass their saved metadata.recipe.
  const rec = recipe || RAW_PREVIEW_RECIPE;
  // Saved Edit Prep gate (Silence Below Floor): samples under GATE_LEVEL are muted, matching Vault [ ▶ PLAY ].
  const gateOn = Boolean(rec.gate);

  // --- ARCHETYPE RENDERING ---

  if (archetype === 'pulse-train') {
    // 1) Pulse Train: tile the [0, 1] profile `cycles` times; map each sample to frequency;
    //    accumulate continuous phase for Math.sin (no integer cycle rounding).
    const periodSec = clampPeriodMs(periodMs) / 1000;
    const cycles = tileCycleCount(loopSec, periodSec);
    let phase = 0;

    for (let i = 0; i < length; i++) {
      const loopPhase = (i / length) * cycles;
      const profilePhase = (loopPhase % 1);
      const v = sampleCurve(src, profilePhase);
      const freq = rawValueToHz(v, rec, tonic ? tonic * octMult : null);
      out[i] = gateOn && v < GATE_LEVEL ? 0 : Math.sin(phase);
      phase += TWO_PI * freq / sr;
    }
  }
  else if (archetype === 'wavetable') {
    // 2) Wavetable: single-cycle DC-removed oscillator at exact continuous frequency.
    //    Does NOT round cycle count to an integer; renders at precise `tonicFreq * octMult`.
    const wt = toWavetable(src);
    const freq = tonic ? tonic * octMult : 261.63; // default C4 if no tonic
    let phase = 0;

    for (let i = 0; i < length; i++) {
      out[i] = readWavetable(wt, phase);
      phase += TWO_PI * freq / sr;
    }
  }
  else {
    // 3) Event Sweep: stretch `samples` across the full loop (cycles = 1), map to frequency.
    let phase = 0;

    for (let i = 0; i < length; i++) {
      const t = i / length;
      const v = sampleCurve(src, t);
      const freq = rawValueToHz(v, rec, tonic ? tonic * octMult : null);
      out[i] = gateOn && v < GATE_LEVEL ? 0 : Math.sin(phase);
      phase += TWO_PI * freq / sr;
    }
  }

  // --- EDGE TAPER (5 ms sine fade) ---
  const tapSamples = Math.floor(EDGE_FADE_SECONDS * sr);
  for (let i = 0; i < tapSamples && i < length; i++) {
    const env = Math.sin((Math.PI / 2) * (i / tapSamples));
    out[i] *= env;
    const j = length - 1 - i;
    if (j >= 0 && j < length) out[j] *= env;
  }

  // --- PEAK NORMALIZATION (0.25) ---
  let peak = 0;
  for (let i = 0; i < length; i++) {
    peak = Math.max(peak, Math.abs(out[i]));
  }
  if (peak > 0) {
    const gain = PREVIEW_BUFFER_PEAK / peak;
    for (let i = 0; i < length; i++) out[i] *= gain;
  }

  return out;
}

/**
 * RAW telemetry envelope for the Phrase Waveform: the same profile the audio renderer plays, sampled at the
 * loop's own sample indices. Pulse-train profiles wrap `tileCycleCount` times (identical phase math to
 * renderRawLoopBuffer); event-sweep and wavetable stretch once across the loop.
 *
 * @param {Object} opts
 * @param {Float32Array|Array} opts.samples - Normalized [0, 1] source data
 * @param {string} opts.archetype - 'pulse-train' | 'event-sweep' | 'wavetable'
 * @param {number} opts.periodMs - Rotational period (ms) for pulse-train
 * @param {number} opts.loopSeconds - Loop duration (seconds), identical to the audio render
 * @param {number} opts.length - Telemetry length (samples), normally the track's audioDataSize
 * @returns {Float32Array} Normalized [0, 1] envelope, length = length
 */
export function renderRawEnvelopeProfile({ samples, archetype, periodMs, loopSeconds, length }) {
  const src = samples ? Float32Array.from(samples) : new Float32Array(0);
  const out = new Float32Array(Math.max(0, length | 0));
  if (src.length < 1 || out.length === 0) return out;
  const loopSec = Math.max(0.01, Number(loopSeconds) || 1);
  const cycles = archetype === 'pulse-train'
    ? tileCycleCount(loopSec, clampPeriodMs(periodMs) / 1000)
    : 1;
  for (let i = 0; i < out.length; i++) {
    const phase = ((i / out.length) * cycles) % 1;
    out[i] = Math.max(0, Math.min(1, sampleCurve(src, phase)));
  }
  return out;
}

/**
 * Loop length (seconds) of one transport pass: totalBars * (60 / bpm) * 4 (matches computeMetricBar).
 * Single source of truth for Ingest Lab and Main Deck loop duration.
 */
export function loopSecondsForBars(totalBars, bpm) {
  const bars = Number(totalBars);
  const tempo = Number(bpm);
  if (!(bars > 0) || !(tempo > 0)) return 4;
  return bars * (60 / tempo) * 4;
}

/**
 * Single source of truth for RAW render params, shared by Ingest Lab [ A: Raw ] and Main Deck Track 1 [ RAW ].
 * Stock targets resolve to canonical un-inverted telemetry (getStockSamples); customSamples override when present.
 */
export function resolveRawRenderParams({
  datasetId, customSamples, customArchetype, customPeriodMs, scale, bpm, totalBars, sampleRate = 44100, recipe = null
} = {}) {
  return {
    samples: customSamples && customSamples.length > 0 ? customSamples : getStockSamples(datasetId),
    archetype: customArchetype || defaultArchetypeForId(datasetId),
    periodMs: customPeriodMs || defaultPeriodMsForId(datasetId),
    tonicFreq: tonicFreqForScale(scale || 'cMajor'),
    octMultiplier: 1,
    loopSeconds: loopSecondsForBars(totalBars || 4, bpm || 120),
    recipe,
    sampleRate
  };
}
