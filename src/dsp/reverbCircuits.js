/**
 * 04 REVERB Unified Morphable Engine: one 8-channel modulated Hadamard FDN preceded by a 4-stage cascaded allpass diffuser.
 * Controls: size (line scale), decay (RT60-compensated loop gain), diffusion (input allpass coefficient), modulation
 * (quadrature LFO depth), lowCut (in-loop HPF per line), highDamp (in-loop LPF per line), preDelay (onset separation).
 * The live convolver IR (impulse response of the network) and the offline render run the same code.
 * Legacy mode keys (room / plate / chamber / ambient) resolve to this single engine.
 */

import { evaluateSoundShaper } from './soundShaperEngine.js';

export const REVERB_MODES = Object.freeze(['room', 'plate', 'chamber', 'ambient']);
export const DEFAULT_REVERB_MODE = 'room';
export const REVERB_DECAY_MIN_S = 0.2;
export const REVERB_DECAY_MAX_S = 20.0;

/** Sound Shaper targets for 04 REVERB: WET send gain (default), SIZE, DIFFUSION, or HIGH DAMP. */
export const REVERB_SHAPER_TARGETS = Object.freeze(['wet', 'size', 'diffusion', 'highDamp']);
export const DEFAULT_REVERB_SHAPER_TARGET = 'wet';
/** Legacy target key 'damping' resolves to 'highDamp' so existing sessions keep working. */
const REVERB_TARGET_ALIASES = Object.freeze({ damping: 'highDamp' });
export const resolveReverbShaperTarget = (t) => {
  const k = REVERB_TARGET_ALIASES[t] ?? t;
  return REVERB_SHAPER_TARGETS.includes(k) ? k : DEFAULT_REVERB_SHAPER_TARGET;
};
export const REVERB_PREDELAY_MAX_MS = 250;
export const REVERB_LOWCUT_MIN_HZ = 20;
export const REVERB_LOWCUT_MAX_HZ = 400;
export const REVERB_HIGHDAMP_MIN_HZ = 500;
export const REVERB_HIGHDAMP_MAX_HZ = 18000;
/** Legacy aliases of the HIGH DAMP range. */
export const REVERB_DAMP_MIN_HZ = REVERB_HIGHDAMP_MIN_HZ;
export const REVERB_DAMP_MAX_HZ = REVERB_HIGHDAMP_MAX_HZ;

/** Steep perceptual taper exponent (shared by DECAY and SIZE): u = t ^ REVERB_TAPER_EXPONENT, t = fader norm 0..1. */
export const REVERB_TAPER_EXPONENT = 1.9;

/**
 * DECAY curve per mode: fader norm 0..1 -> seconds.
 * Room is the natural exponential curve: min * (max / min) ^ norm. Plate / Chamber / Ambient use the steep power taper
 * min + (max - min) * norm ^ REVERB_TAPER_EXPONENT.
 */
export const REVERB_DECAY_CURVES = Object.freeze({
  room: Object.freeze({ min: 0.2, max: 20.0, curve: 'exp' }),
  plate: Object.freeze({ min: 0.2, max: 20.0, curve: 'power' }),
  chamber: Object.freeze({ min: 0.2, max: 20.0, curve: 'power' }),
  ambient: Object.freeze({ min: 0.2, max: 20.0, curve: 'power' }),
});

/** SIZE taper per mode: network length scales with (size / 100) ^ exponent (Room: natural 1.0; others: fine control at low SIZE). */
export const REVERB_SIZE_EXPONENT = Object.freeze({
  room: 1,
  plate: REVERB_TAPER_EXPONENT,
  chamber: REVERB_TAPER_EXPONENT,
  ambient: REVERB_TAPER_EXPONENT,
});

/** Unified 8-channel FDN topology. delayMs = line length at SIZE 100% (nudged to mutually prime sample counts); SIZE 0% scales every line down to ~8 ms (longest line). */
export const AMBIENT_FDN = Object.freeze({
  channels: 8,
  delayMs: Object.freeze([37.7, 43.3, 49.9, 56.7, 65.1, 74.9, 85.3, 110.0]),
  sizeMinNorm: 8 / 110,
  diffuserMs: Object.freeze([3.1, 5.3, 7.9, 11.7]),
  diffuserCoefMax: 0.72,
  lfoHzMin: 0.12,
  lfoHzMax: 0.78,
  modDepthMsMax: 1.2,
  bloomMsMin: 18,
  bloomMsMax: 45,
});
/** Orthogonal +/-1 output tap sign patterns (rows of an 8x8 Hadamard matrix): L . R = 0, so the two ears are decorrelated. */
const AMBIENT_TAP_L = Object.freeze([1, 1, -1, -1, 1, 1, -1, -1]);
const AMBIENT_TAP_R = Object.freeze([1, -1, 1, -1, -1, 1, -1, 1]);

/* Legacy Room / Plate / Chamber networks removed: every mode renders the unified FDN (AMBIENT_FDN). */

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

/** DECAY fader norm (0..1) -> seconds on the mode's curve (Room: natural exponential; others: steep power taper). */
export function decayFromNorm(mode, norm) {
  const { min, max, curve } = REVERB_DECAY_CURVES[resolveReverbMode(mode)];
  const t = clamp(Number(norm) || 0, 0, 1);
  if (curve === 'exp') return min * Math.pow(max / min, t);
  return min + (max - min) * Math.pow(t, REVERB_TAPER_EXPONENT);
}

/** Inverse of decayFromNorm: seconds -> fader norm (0..1), clamped to the mode's curve. */
export function normFromDecay(mode, sec) {
  const { min, max, curve } = REVERB_DECAY_CURVES[resolveReverbMode(mode)];
  const s = clamp(Number(sec) || min, min, max);
  if (curve === 'exp') return Math.log(s / min) / Math.log(max / min);
  return Math.pow((s - min) / (max - min), 1 / REVERB_TAPER_EXPONENT);
}

/** Unknown / legacy algorithm keys (conv, ir, freeverb, alg presets) resolve to the Room circuit. */
export function resolveReverbMode(mode) {
  return REVERB_MODES.includes(mode) ? mode : DEFAULT_REVERB_MODE;
}

/** Resolves the normalized unified-network parameters shared by the live IR and the offline render. Legacy `mode` resolves to the same engine. */
export function circuitParams({ mode, decaySec, dampHz, highDampHz, preDelayMs, lowCutHz, size, diffusion, modulation } = {}, sampleRate = 44100) {
  const sizeNorm = clamp(Number(size) || 0, 0, 100) / 100;
  const sizeK = AMBIENT_FDN.sizeMinNorm + (1 - AMBIENT_FDN.sizeMinNorm) * sizeNorm; // SIZE 0% -> ~8 ms longest line, 100% -> 110 ms
  const decay = clamp(Number(decaySec) || 2.0, REVERB_DECAY_MIN_S, REVERB_DECAY_MAX_S);
  const high = clamp(Number(highDampHz ?? dampHz) || REVERB_HIGHDAMP_MAX_HZ, REVERB_HIGHDAMP_MIN_HZ, REVERB_HIGHDAMP_MAX_HZ);
  const lowCut = clamp(Number(lowCutHz) || REVERB_LOWCUT_MIN_HZ, REVERB_LOWCUT_MIN_HZ, REVERB_LOWCUT_MAX_HZ);
  const diff = clamp(Number(diffusion ?? 50) || 0, 0, 100) / 100;
  const mod = clamp(Number(modulation ?? 25) || 0, 0, 100) / 100;
  return {
    mode: resolveReverbMode(mode),
    sampleRate,
    decaySec: decay,
    dampCoef: Math.exp((-2 * Math.PI * high) / sampleRate),
    preSamples: Math.floor((clamp(Number(preDelayMs) || 0, 0, REVERB_PREDELAY_MAX_MS) / 1000) * sampleRate),
    lowCutCoef: 1 - Math.exp((-2 * Math.PI * lowCut) / sampleRate),
    diffGain: AMBIENT_FDN.diffuserCoefMax * diff,
    depthMs: AMBIENT_FDN.modDepthMsMax * mod,
    wetTrim: 0.6 + 0.4 * sizeNorm,
    sizeK,
    sizeNorm,
    highDampHz: high,
    lowCutHz: lowCut,
  };
}

const isPrime = (n) => {
  if (n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
};
/** Smallest prime strictly greater than `floor` and >= n (keeps all 8 FDN delay lengths mutually prime and distinct). */
function primeAtLeast(n, floor) {
  let p = Math.max(n, floor + 1);
  while (!isPrime(p)) p++;
  return p;
}

/** Per-channel quadrature LFO set: slow rates 0.12..0.78 Hz, staggered phases, depth shrinking as rate grows (bounded pitch drift). */
export function ambientChannelModulation(depthMsMax = AMBIENT_FDN.modDepthMsMax) {
  const { channels, lfoHzMin, lfoHzMax } = AMBIENT_FDN;
  return Array.from({ length: channels }, (_, k) => {
    const u = k / (channels - 1);
    return {
      hz: lfoHzMin + (lfoHzMax - lfoHzMin) * u,
      depthMs: depthMsMax * (1 - 0.5 * u),
      phase: (2 * Math.PI * k) / channels,
      quadrature: k % 2 === 1, // odd lines run on cos(), even lines on sin(): pairs sit 90 degrees apart
    };
  });
}

/** In-place 8-point fast Walsh-Hadamard transform scaled by 1/sqrt(8): an orthogonal (energy-preserving) feedback matrix. */
const INV_SQRT8 = 1 / Math.sqrt(8);
function hadamard8(v) {
  for (let h = 1; h < 8; h <<= 1) {
    for (let i = 0; i < 8; i += h << 1) {
      for (let j = i; j < i + h; j++) {
        const a = v[j];
        const b = v[j + h];
        v[j] = a + b;
        v[j + h] = a - b;
      }
    }
  }
  for (let i = 0; i < 8; i++) v[i] *= INV_SQRT8;
}

/** Input injection signs (a Hadamard column pattern) so no single FDN mode is excited alone. */
const AMBIENT_INJECT = Object.freeze([1, -1, 1, 1, -1, 1, -1, -1]);

/**
 * Ambient: 8-channel modulated FDN. input (mono) -> 4 allpass diffusers -> 8 delay lines (linear fractional read,
 * quadrature LFOs) -> per-line 1-pole LP (DAMPING) + 1-pole HP (~95 Hz scaled by LOW CUT) -> RT60 gain -> Hadamard mix
 * -> back into the lines. Output: orthogonal +/- tap sums for L and R, a soft-onset bloom ramp, then LOW CUT.
 * Returns { wetL, wetR }. Pure and deterministic (no random state).
 */
function renderAmbientFDN(input, n, P) {
  const sr = P.sampleRate;
  const C = AMBIENT_FDN.channels;
  const mods = ambientChannelModulation(P.depthMs);
  const lens = [];
  let last = 0;
  for (let k = 0; k < C; k++) {
    last = primeAtLeast(Math.max(8, Math.round((AMBIENT_FDN.delayMs[k] * P.sizeK / 1000) * sr)), last);
    lens.push(last);
  }
  const depthSamp = mods.map((m) => (m.depthMs / 1000) * sr);
  const bufs = lens.map((L, k) => new Float32Array(L + Math.ceil(depthSamp[k]) + 4));
  const widx = new Int32Array(C);
  const gains = lens.map((L) => rt60Feedback(L, P));
  const hpCoef = P.lowCutCoef; // in-loop 1-pole HPF per FDN line (LOW CUT)
  const lpState = new Float32Array(C);
  const hpState = new Float32Array(C);
  const lp2State = new Float32Array(C);
  const omega = mods.map((m) => (2 * Math.PI * m.hz) / sr);
  // Quadrature LFO state per line: sin / cos of (omega * i + phase), advanced by a trig-free rotation each sample.
  const lfoS = Float64Array.from(mods, (m) => Math.sin(m.phase));
  const lfoC = Float64Array.from(mods, (m) => Math.cos(m.phase));
  const out = new Float32Array(C);
  const v = new Float32Array(C);
  const wetL = new Float32Array(n);
  const wetR = new Float32Array(n);

  // 4-stage cascaded input diffusion (mutually prime delay lengths, coefficients 0.65-0.72).
  const diff = new Float32Array(n);
  for (let i = P.preSamples; i < n; i++) diff[i] = input[i - P.preSamples];
  let dLast = 0;
  AMBIENT_FDN.diffuserMs.forEach((ms, s) => {
    dLast = primeAtLeast(Math.max(2, Math.round((ms / 1000) * sr)), dLast);
    allpassPass(diff, n, dLast, P.diffGain);
  });

  const bloomN = Math.max(1, Math.round(((AMBIENT_FDN.bloomMsMin + (AMBIENT_FDN.bloomMsMax - AMBIENT_FDN.bloomMsMin) * P.sizeNorm) / 1000) * sr));
  const OUT_SCALE = 0.5;
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < C; k++) {
      const buf = bufs[k];
      const size = buf.length;
      const m = mods[k];
      const lfo = m.quadrature ? lfoC[k] : lfoS[k];
      const sNext = lfoS[k] + omega[k] * lfoC[k];
      lfoC[k] -= omega[k] * sNext;
      lfoS[k] = sNext;
      const d = lens[k] + depthSamp[k] * lfo; // fractional delay in samples (>= lens - depth > 1)
      let rp = widx[k] - d;
      while (rp < 0) rp += size;
      const i0 = Math.floor(rp);
      const frac = rp - i0;
      const y = buf[i0 % size] * (1 - frac) + buf[(i0 + 1) % size] * frac;
      // Cascaded 2-pole HIGH DAMP (two 1-pole LPs at the same cutoff): the damped signal feeds both the loop and the output taps.
      lpState[k] = y * (1 - P.dampCoef) + lpState[k] * P.dampCoef;
      lp2State[k] = lpState[k] * (1 - P.dampCoef) + lp2State[k] * P.dampCoef;
      out[k] = lp2State[k];
      hpState[k] += hpCoef * (lp2State[k] - hpState[k]);
      v[k] = (lp2State[k] - hpState[k]) * gains[k];
    }
    hadamard8(v);
    const x = diff[i];
    let l = 0;
    let r = 0;
    for (let k = 0; k < C; k++) {
      const buf = bufs[k];
      buf[widx[k]] = v[k] + AMBIENT_INJECT[k] * x * 0.35;
      if (++widx[k] >= buf.length) widx[k] = 0;
      l += AMBIENT_TAP_L[k] * out[k];
      r += AMBIENT_TAP_R[k] * out[k];
    }
    const t = i < bloomN ? i / bloomN : 1;
    const bloom = t * t * (3 - 2 * t); // smoothstep soft onset
    wetL[i] = l * OUT_SCALE * bloom;
    wetR[i] = r * OUT_SCALE * bloom;
  }
  // LOW CUT is applied in-loop (per FDN line), not on the output.
  return { wetL, wetR };
}

function allpassPass(data, n, len, g) {
  const buf = new Float32Array(len);
  let idx = 0;
  for (let i = 0; i < n; i++) {
    const bufOut = buf[idx];
    const inVal = data[i];
    buf[idx] = inVal + bufOut * g;
    data[i] = bufOut - inVal * g;
    if (++idx >= len) idx = 0;
  }
}

/** Per-line loop feedback for a true RT60 of `decaySec` (g = 10^(-3 * M / (sr * RT60)), clamped <= 0.9992). */
const rt60Feedback = (len, P) => Math.min(0.9992, Math.pow(10, (-3 * len) / (P.sampleRate * P.decaySec)));

/** Stereo wet render of a dry pair (offline / WAV path). Mono-sums the input into the unified FDN. Returns { wetL, wetR } of length n. */
export function renderReverbCircuit(dryL, dryR, n, params = {}) {
  const P = circuitParams(params, params.sampleRate ?? 44100);
  const mono = new Float32Array(n);
  for (let i = 0; i < n; i++) mono[i] = 0.5 * (dryL[i] + dryR[i]);
  const { wetL, wetR } = renderAmbientFDN(mono, n, P);
  return { wetL, wetR, wetTrim: P.wetTrim };
}

/**
 * Impulse response of the same network (live convolver IR). Length = pre-delay + RT60 tail.
 * Peak-normalised to 0.5 so the live convolver sits at the same headroom as the prior IR path.
 */
const IR_CACHE_MAX = 8;
const irCache = new Map();

export function buildReverbCircuitIR(params = {}) {
  const P = circuitParams(params, params.sampleRate ?? 44100);
  const key = [P.decaySec, P.highDampHz, P.lowCutHz, P.preSamples, P.sizeK, P.diffGain, P.depthMs, P.sampleRate].join('|');
  const hit = irCache.get(key);
  if (hit) {
    irCache.delete(key);
    irCache.set(key, hit);
    return hit;
  }
  // Dynamic IR length: 1.45x RT60 + pre-delay + 150 ms guard (floor 450 ms, capped at the DECAY ceiling).
  const targetDurationSec = Math.min(REVERB_DECAY_MAX_S, Math.max(0.45, P.decaySec * 1.45 + P.preSamples / P.sampleRate + 0.15));
  const n = Math.max(P.preSamples + 1, Math.round(targetDurationSec * P.sampleRate));
  const impulse = new Float32Array(n);
  impulse[0] = 1;
  const { wetL, wetR } = renderAmbientFDN(impulse, n, P);
  const channels = [wetL, wetR];
  let peak = 1e-9;
  channels.forEach((ch) => { for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(ch[i])); });
  const scale = 0.5 / peak;
  channels.forEach((ch) => { for (let i = 0; i < n; i++) ch[i] *= scale; });
  const ir = {
    numberOfChannels: 2,
    length: n,
    sampleRate: P.sampleRate,
    duration: n / P.sampleRate,
    getChannelData: (c) => channels[c === 1 ? 1 : 0],
  };
  irCache.set(key, ir);
  if (irCache.size > IR_CACHE_MAX) irCache.delete(irCache.keys().next().value);
  return ir;
}

/**
 * Sound Shaper WET send multiplier in [0, 1]. Shaper off (or depth 0) => 1 (static anchor).
 * Normal polarity (INV off): GATED REVERB / DUB THROW. The send opens on active steps / peaks and gates down to
 * (1 - |depth|) between hits, i.e. a full 0 wet floor at 100% TALK DEPTH.
 * Inverted polarity (depth < 0, INV on): SIDECHAIN DUCK. The send sits at 1, ducks to (1 - |depth|) on every hit
 * and swells back between hits.
 * `evaluateSoundShaper` is evaluated at unit depth so `mod` is the raw 0..1 hit envelope (bipolar for FREE WAVE).
 */
export function reverbWetGain(shaper, timeSec, bpm) {
  if (!shaper || !shaper.enabled || Number(shaper.depth) === 0) return 1;
  const depth = clamp(Number(shaper.depth) || 0, -1, 1);
  const mag = Math.abs(depth);
  const { mod } = evaluateSoundShaper({ ...shaper, depth: 1 }, timeSec, bpm, { pingPong: false });
  const hit = shaper.preset === 'free' ? clamp(0.5 + 0.5 * mod, 0, 1) : clamp(mod, 0, 1);
  const open = depth > 0 ? hit : 1 - hit;
  return 1 - mag * (1 - open);
}

/** Back-compat alias (SPACE BLOOM multiplier = WET send gate). */
export const reverbBloomGain = reverbWetGain;

/** Sound Shaper excursion toward the SIZE / DAMP extreme in [0, 1] (0 when off). INV rests at 1 and dips by |depth| on each hit. */
export function reverbShaperExcursion(shaper, timeSec, bpm) {
  if (!shaper || !shaper.enabled || Number(shaper.depth) === 0) return 0;
  const depth = clamp(Number(shaper.depth) || 0, -1, 1);
  const { mod } = evaluateSoundShaper({ ...shaper, depth: 1 }, timeSec, bpm, { pingPong: false });
  const hit = shaper.preset === 'free' ? clamp(0.5 + 0.5 * mod, 0, 1) : clamp(mod, 0, 1);
  const f = Math.abs(depth) * hit;
  return depth > 0 ? f : 1 - f; // INV rests at the extreme and dips back toward the base on each hit
}


/** Effective SIZE (%) / DAMPING (Hz) under the Sound Shaper; other targets return `base` unchanged. */
export function reverbShapedParam(target, shaper, base, timeSec, bpm) {
  const e = reverbShaperExcursion(shaper, timeSec, bpm);
  const t = resolveReverbShaperTarget(target);
  if (t === 'size' || t === 'diffusion') return base + (100 - base) * e;
  if (t === 'highDamp') return base + (REVERB_HIGHDAMP_MAX_HZ - base) * e;
  return base;
}

/** 04 REVERB factory presets: 7 continuous controls each (PRE-DELAY ms, DECAY s, SIZE %, DIFFUSION %, MODULATION %, LOW CUT Hz, HIGH DAMP Hz). */
export const REVERB_PRESETS = Object.freeze({
  'Tight Studio Room': Object.freeze({ preDelay: 6, decay: 0.35, size: 12, diffusion: 25, modulation: 0, lowCut: 110, highDamp: 9500 }),
  'Warm Chamber': Object.freeze({ preDelay: 18, decay: 1.65, size: 46, diffusion: 62, modulation: 18, lowCut: 90, highDamp: 2800 }),
  'Bright Vocal Plate': Object.freeze({ preDelay: 24, decay: 2.40, size: 58, diffusion: 92, modulation: 42, lowCut: 160, highDamp: 14500 }),
  'Infinite Ambient Cloud': Object.freeze({ preDelay: 45, decay: 12.5, size: 96, diffusion: 98, modulation: 78, lowCut: 120, highDamp: 1800 }),
});
export const REVERB_PRESET_NAMES = Object.freeze(Object.keys(REVERB_PRESETS));
