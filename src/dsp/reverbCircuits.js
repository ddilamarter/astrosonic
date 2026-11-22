/**
 * 04 REVERB stereo acoustic IR engine. Each channel is an independent, deterministic PRNG noise stream (no delay
 * lines, no feedback loops, no LFO sweeps) shaped by: PRE-DELAY (onset offset), DIFFUSION (onset bloom and noise
 * smear), SIZE (early-reflection spread and gain), DECAY (exact RT60 exponential envelope, buffer capped at 6.0 s),
 * HIGH DAMP (progressive air absorption across the tail) and LOW CUT (1-pole high-pass).
 * The live convolver IR and the offline render share this code. Legacy mode keys resolve to this single engine.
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
    diffNorm: diff,
    depthMs: AMBIENT_FDN.modDepthMsMax * mod,
    wetTrim: 0.6 + 0.4 * sizeNorm,
    sizeK,
    sizeNorm,
    highDampHz: high,
    lowCutHz: lowCut,
  };
}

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

/** Deterministic per-channel PRNG (mulberry32 style). The channel index seeds an independent noise stream for L and R. */
function makeRng(channel) {
  let s = (0x9e3779b9 ^ Math.imul(channel + 1, 0x85ebca6b)) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Acoustic IR calibration and shaping constants (time-domain noise envelope, no delay lines). */
const ACOUSTIC = Object.freeze({
  maxDurSec: 6.0, // IR buffer ceiling (main-thread safety for long DECAY presets)
  peakCeil: 0.45, // hard headroom ceiling for the calibrated IR
  l2Base: 0.65, // target per-channel L2 energy norm before the ceiling (~-3.5 dB wet energy)
  sizeGainSpan: 0.25, // SIZE scales the L2 target smoothly: 0.57 at 0% ... 0.73 at 100%
  tailFadeSec: 0.05, // raised-cosine fade at buffer end (no truncation click)
  earlyMsBase: 6, // early-reflection window: 6 ms at SIZE 0% ...
  earlyMsSpan: 50, // ... widening to 56 ms at SIZE 100%
  bloomMsBase: 0.5, // DIFFUSION onset bloom: 0.5 ms at 0% ...
  bloomMsSpan: 30, // ... 30.5 ms at 100%
  smearHzMax: 12000, // noise smear cutoff: 12 kHz at DIFFUSION 0% ...
  smearHzMin: 3000, // ... 3 kHz at DIFFUSION 100%
  airDepth: 0.6, // HIGH DAMP closes by 60% across one RT60 (progressive air absorption)
  airUpdateSamples: 128, // air-filter coefficient refresh interval
});

const smoothstep01 = (t) => t * t * (3 - 2 * t);

/** One channel: pre-delayed PRNG noise x diffusion bloom x early gate x exact RT60 envelope, then air LP and LOW CUT HP. */
function renderChannelNoise(channel, n, P) {
  const sr = P.sampleRate;
  const rnd = makeRng(channel);
  const out = new Float32Array(n);
  const pre = P.preSamples;
  const bloomN = Math.max(1, Math.round(((ACOUSTIC.bloomMsBase + ACOUSTIC.bloomMsSpan * P.diffNorm) / 1000) * sr));
  const earlyN = Math.max(1, Math.round(((ACOUSTIC.earlyMsBase + ACOUSTIC.earlyMsSpan * P.sizeNorm) / 1000) * sr));
  const rt60N = P.decaySec * sr;
  const smearHz = ACOUSTIC.smearHzMax - (ACOUSTIC.smearHzMax - ACOUSTIC.smearHzMin) * P.diffNorm;
  const smearCoef = 1 - Math.exp((-2 * Math.PI * smearHz) / sr);
  const decayStep = Math.pow(10, -3 / rt60N); // amplitude falls 60 dB over exactly DECAY seconds
  const fadeN = Math.max(1, Math.round(ACOUSTIC.tailFadeSec * sr));
  let env = 1;
  let smear = 0;
  let lp1 = 0;
  let lp2 = 0;
  let hp = 0;
  let lpCoef = 0;
  for (let i = pre; i < n; i++) {
    const k = i - pre;
    if (k % ACOUSTIC.airUpdateSamples === 0) {
      const closed = Math.min(1, k / rt60N);
      const fc = P.highDampHz * (1 - ACOUSTIC.airDepth * closed);
      lpCoef = 1 - Math.exp((-2 * Math.PI * fc) / sr);
    }
    smear += smearCoef * (rnd() * 2 - 1 - smear);
    const earlyEnv = k < earlyN ? 0.35 + 0.65 * smoothstep01(k / earlyN) : 1;
    const onset = k < bloomN ? smoothstep01(k / bloomN) : 1;
    lp1 += lpCoef * (smear * onset * earlyEnv * env - lp1);
    lp2 += lpCoef * (lp1 - lp2);
    hp += P.lowCutCoef * (lp2 - hp);
    out[i] = lp2 - hp;
    env *= decayStep;
  }
  for (let i = Math.max(pre, n - fadeN); i < n; i++) {
    out[i] *= 0.5 * (1 + Math.cos((Math.PI * (i - (n - fadeN))) / fadeN));
  }
  return out;
}

/** Stereo acoustic IR of n samples: RMS-calibrated (SIZE-scaled) with a joint peak ceiling so no tail clips. */
function renderAcousticIR(n, P) {
  const L = renderChannelNoise(0, n, P);
  const R = renderChannelNoise(1, n, P);
  let energy = 0;
  let peak = 1e-9;
  for (let i = 0; i < n; i++) {
    const a = L[i];
    const b = R[i];
    energy += a * a + b * b;
    const m = Math.max(Math.abs(a), Math.abs(b));
    if (m > peak) peak = m;
  }
  const l2 = Math.sqrt(energy / 2) || 1e-9;
  let gain = (ACOUSTIC.l2Base * (1 + ACOUSTIC.sizeGainSpan * (P.sizeNorm - 0.5))) / l2;
  if (gain * peak > ACOUSTIC.peakCeil) gain = ACOUSTIC.peakCeil / peak;
  for (let i = 0; i < n; i++) {
    L[i] *= gain;
    R[i] *= gain;
  }
  return { L, R };
}

/** In-place iterative radix-2 Cooley-Tukey FFT (the inverse is scaled by 1/N in the caller). */
function fftInPlace(re, im, inverse) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = re[i]; re[i] = re[j]; re[j] = tr;
      const ti = im[i]; im[i] = im[j]; im[j] = ti;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((inverse ? 2 : -2) * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    const half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < half; k++) {
        const a = i + k;
        const b = a + half;
        const xr = re[b] * cr - im[b] * ci;
        const xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr;
        im[b] = im[a] - xi;
        re[a] += xr;
        im[a] += xi;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = ncr;
      }
    }
  }
}

/** Single-block FFT convolution of a mono input with a stereo IR. Returns the first n samples of each channel. */
function fftConvolveStereo(mono, hL, hR, n) {
  const need = n + Math.max(hL.length, hR.length);
  let N = 1;
  while (N < need) N <<= 1;
  const mr = new Float64Array(N);
  const mi = new Float64Array(N);
  mr.set(mono.subarray(0, n));
  fftInPlace(mr, mi, false);
  const convolve = (h) => {
    const hr = new Float64Array(N);
    const hi = new Float64Array(N);
    hr.set(h.subarray(0, Math.min(h.length, N)));
    fftInPlace(hr, hi, false);
    for (let k = 0; k < N; k++) {
      const r = mr[k] * hr[k] - mi[k] * hi[k];
      hi[k] = mr[k] * hi[k] + mi[k] * hr[k];
      hr[k] = r;
    }
    fftInPlace(hr, hi, true);
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) out[i] = hr[i] / N;
    return out;
  };
  return { wetL: convolve(hL), wetR: convolve(hR) };
}

/** Stereo wet render of a dry pair (offline / WAV path). Mono-sums the input and convolves it with the shared acoustic IR. Returns { wetL, wetR, wetTrim } of length n. */
export function renderReverbCircuit(dryL, dryR, n, params = {}) {
  const P = circuitParams(params, params.sampleRate ?? 44100);
  const ir = buildReverbCircuitIR(params);
  const mono = new Float32Array(n);
  for (let i = 0; i < n; i++) mono[i] = 0.5 * (dryL[i] + dryR[i]);
  const { wetL, wetR } = fftConvolveStereo(mono, ir.getChannelData(0), ir.getChannelData(1), n);
  return { wetL, wetR, wetTrim: P.wetTrim };
}

/**
 * Impulse response of the acoustic engine (live convolver IR). Length = pre-delay + 1.45x RT60 + 150 ms guard,
 * capped at ACOUSTIC.maxDurSec. Memoised per parameter signature. Calibrated to peak <= 0.45 (live convolver has normalize = false).
 */
const IR_CACHE_MAX = 8;
const irCache = new Map();

export function buildReverbCircuitIR(params = {}) {
  const P = circuitParams(params, params.sampleRate ?? 44100);
  const key = [P.decaySec, P.highDampHz, P.lowCutHz, P.preSamples, P.sizeNorm, P.diffNorm, P.sampleRate].join('|');
  const hit = irCache.get(key);
  if (hit) {
    irCache.delete(key);
    irCache.set(key, hit);
    return hit;
  }
  const durSec = Math.min(ACOUSTIC.maxDurSec, Math.max(0.45, P.decaySec * 1.45 + P.preSamples / P.sampleRate + 0.15));
  const n = Math.max(P.preSamples + 1, Math.round(durSec * P.sampleRate));
  const { L, R } = renderAcousticIR(n, P);
  const ir = {
    numberOfChannels: 2,
    length: n,
    sampleRate: P.sampleRate,
    duration: n / P.sampleRate,
    getChannelData: (c) => (c === 1 ? R : L),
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
