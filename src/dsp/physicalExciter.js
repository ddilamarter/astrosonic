/**
 * Track Exciter DSP (RFC-002 Slice 2A, ported from TerraSonic). Four non-harmonic modes, each re-voicing the dataset telemetry:
 *   pulse   <- tectonic : velocity-coupled sub-body impact with pitch drop, warm 2nd partial and wind turbulence.
 *   chime   <- mineral  : bowed resonator bank with stick-slip overtone bloom.
 *   shard   <- fracture : curve-driven micro-crack bursts through a bandpass bank plus a slope-gated rumble bed.
 *   contour <- contour  : multi-voice partials through an envelope-modulated RBJ lowpass.
 * Pure, sample-rate-aware DSP with no Web Audio or store dependencies. Every mode returns exact 0 on idle telemetry,
 * `harmonic` is a bypass handled by the caller, and all noise is deterministic (xorshift32, never Math.random()).
 */

export { EXCITER_MODES } from '../constants/moduleRegistry.js';
export const EXCITER_DOMAINS = Object.freeze(['pulsar', 'gravitational', 'exoplanet', 'solar', 'cosmological', 'orbital', 'neutral']);

/** Base tuning per non-harmonic mode. An explicit override is merged over the domain profile (see createPhysicalExciterState). */
export const EXCITER_TUNINGS = Object.freeze({
  pulse: Object.freeze({
    baseHz: 48, minHz: 26, maxHz: 85, dropSemitones: 14, decaySec: 0.28, subHarmonicMix: 0.35, triggerThresh: 0.30, bodyMix: 0.48
  }),
  shard: Object.freeze({
    derivThresh: 0.018, burstDecaySec: 0.045, bandCentersHz: Object.freeze([1450, 3100, 5200]), bandQ: 3.2, rumbleBedGain: 0.14
  }),
  chime: Object.freeze({
    ratios: Object.freeze([1.0, 2.27, 3.31]), qValues: Object.freeze([22, 26, 30]), driveGain: 0.18
  })
});

/** CONTOUR tuning: multi-voice harmonic blend (fundamental + 2nd/3rd partials) through an envelope-modulated lowpass. */
export const CONTOUR_TUNING = Object.freeze({
  baseMix: 0.65, harmonic2Mix: 0.25, harmonic3Mix: 0.14, envAttackSec: 0.015, envReleaseSec: 0.120,
  minCutoffHz: 220, maxCutoffHz: 3200, filterQ: 1.4, outputGain: 0.45
});


/** Per-domain PULSE (tectonic) medium profiles. Domains are AstroSonic's dataset domains; unmapped domains use 'neutral'. */
const PULSE_DOMAIN_PROFILES = Object.freeze({
  pulsar:        Object.freeze({ baseHz: 44, minHz: 24, maxHz: 82, dropSemitones: 16, decaySec: 0.38, subHarmonicMix: 0.42, warm2ndMix: 0.16, bodyMix: 0.42, turbulenceGain: 0.06, windCenterHz: 95,  windQ: 1.5 }),
  gravitational: Object.freeze({ baseHz: 36, minHz: 24, maxHz: 70, dropSemitones: 6,  decaySec: 0.60, subHarmonicMix: 0.38, warm2ndMix: 0.24, bodyMix: 0.58, turbulenceGain: 0.08, windCenterHz: 80,  windQ: 1.4 }),
  exoplanet:     Object.freeze({ baseHz: 68, minHz: 42, maxHz: 98, dropSemitones: 3,  decaySec: 0.62, subHarmonicMix: 0.34, warm2ndMix: 0.44, bodyMix: 0.56, turbulenceGain: 0.18, windCenterHz: 195, windQ: 1.6 }),
  solar:         Object.freeze({ baseHz: 58, minHz: 34, maxHz: 94, dropSemitones: 10, decaySec: 0.26, subHarmonicMix: 0.38, warm2ndMix: 0.34, bodyMix: 0.44, turbulenceGain: 0.05, windCenterHz: 120, windQ: 1.7 }),
  cosmological:  Object.freeze({ baseHz: 42, minHz: 24, maxHz: 80, dropSemitones: 18, decaySec: 0.45, subHarmonicMix: 0.40, warm2ndMix: 0.20, bodyMix: 0.44, turbulenceGain: 0.09, windCenterHz: 110, windQ: 1.5 }),
  orbital:       Object.freeze({ baseHz: 52, minHz: 30, maxHz: 90, dropSemitones: 8,  decaySec: 0.40, subHarmonicMix: 0.36, warm2ndMix: 0.30, bodyMix: 0.50, turbulenceGain: 0.07, windCenterHz: 130, windQ: 1.5 }),
  neutral:       Object.freeze({ baseHz: 48, minHz: 26, maxHz: 85, dropSemitones: 12, decaySec: 0.34, subHarmonicMix: 0.36, warm2ndMix: 0.25, bodyMix: 0.45, turbulenceGain: 0.07, windCenterHz: 100, windQ: 1.5 })
});


/** Per-domain SHARD (fracture) medium profiles: brittle micro-crack bands, rumble bed and grain/sparse crack density. */
const SHARD_DOMAIN_PROFILES = Object.freeze({
  pulsar:        Object.freeze({ derivThresh: 0.016, burstDecaySec: 0.052, bandCentersHz: [420, 820, 1550], bandQ: 5.0, bandWeights: [1.05, 1.20, 0.45], rumbleHz: 32, rumbleBedGain: 0.22, grainExponent: 0.70, sparseRate: 0.012 }),
  gravitational: Object.freeze({ derivThresh: 0.020, burstDecaySec: 0.060, bandCentersHz: [380, 760, 1450], bandQ: 4.5, bandWeights: [1.00, 1.15, 0.42], rumbleHz: 36, rumbleBedGain: 0.18, grainExponent: 0.72, sparseRate: 0.020 }),
  exoplanet:     Object.freeze({ derivThresh: 0.022, burstDecaySec: 0.028, bandCentersHz: [520, 920, 1750], bandQ: 4.4, bandWeights: [0.75, 1.15, 0.50], rumbleHz: 48, rumbleBedGain: 0.06, grainExponent: 0.65, sparseRate: 0.028 }),
  solar:         Object.freeze({ derivThresh: 0.015, burstDecaySec: 0.022, bandCentersHz: [560, 960, 1900], bandQ: 5.2, bandWeights: [0.70, 1.10, 0.55], rumbleHz: 54, rumbleBedGain: 0.05, grainExponent: 0.68, sparseRate: 0.024 }),
  cosmological:  Object.freeze({ derivThresh: 0.014, burstDecaySec: 0.048, bandCentersHz: [460, 860, 1650], bandQ: 5.6, bandWeights: [0.85, 1.20, 0.50], rumbleHz: 30, rumbleBedGain: 0.16, grainExponent: 0.70, sparseRate: 0.016 }),
  orbital:       Object.freeze({ derivThresh: 0.017, burstDecaySec: 0.036, bandCentersHz: [500, 900, 1700], bandQ: 4.9, bandWeights: [0.90, 1.10, 0.48], rumbleHz: 40, rumbleBedGain: 0.10, grainExponent: 0.70, sparseRate: 0.022 }),
  neutral:       Object.freeze({ derivThresh: 0.018, burstDecaySec: 0.045, bandCentersHz: [440, 840, 1600], bandQ: 4.8, bandWeights: [0.85, 1.15, 0.48], rumbleHz: 34, rumbleBedGain: 0.14, grainExponent: 0.72, sparseRate: 0.018 })
});

/** Per-domain CHIME (mineral) medium profiles: resonator ratios/Q, stick-slip overtone bloom, bow friction and strike sensitivity. */
const CHIME_DOMAIN_PROFILES = Object.freeze({
  pulsar:        Object.freeze({ ratios: [1.0, 2.04, 2.98],   qValues: [20, 24, 28], driveGain: 0.20, overtoneBloom: 0.55, bowFrictionGain: 0.025, strikeSensitivity: 1.15 }),
  gravitational: Object.freeze({ ratios: [1.0, 2.18, 3.14],   qValues: [26, 30, 34], driveGain: 0.18, overtoneBloom: 0.65, bowFrictionGain: 0.045, strikeSensitivity: 0.65 }),
  exoplanet:     Object.freeze({ ratios: [1.0, 2.00, 3.01],   qValues: [30, 36, 42], driveGain: 0.16, overtoneBloom: 0.85, bowFrictionGain: 0.085, strikeSensitivity: 0.45 }),
  solar:         Object.freeze({ ratios: [1.0, 2.756, 5.404], qValues: [34, 42, 50], driveGain: 0.16, overtoneBloom: 1.05, bowFrictionGain: 0.035, strikeSensitivity: 1.00 }),
  cosmological:  Object.freeze({ ratios: [1.0, 2.58, 4.72],   qValues: [36, 44, 52], driveGain: 0.16, overtoneBloom: 0.95, bowFrictionGain: 0.055, strikeSensitivity: 0.90 }),
  orbital:       Object.freeze({ ratios: [1.0, 2.50, 4.10],   qValues: [32, 40, 48], driveGain: 0.17, overtoneBloom: 0.90, bowFrictionGain: 0.050, strikeSensitivity: 0.75 }),
  neutral:       Object.freeze({ ratios: [1.0, 2.27, 3.31],   qValues: [24, 28, 32], driveGain: 0.18, overtoneBloom: 0.75, bowFrictionGain: 0.040, strikeSensitivity: 0.80 })
});

const DOMAIN_PROFILE_TABLES = Object.freeze({ pulse: PULSE_DOMAIN_PROFILES, shard: SHARD_DOMAIN_PROFILES, chime: CHIME_DOMAIN_PROFILES });

/** Returns `domain` when it is a canonical exciter domain, otherwise 'neutral'. */
export function normalizeExciterDomain(domain) {
  return EXCITER_DOMAINS.includes(domain) ? domain : 'neutral';
}


const PULSE_TRIGGER_THRESH = 0.30;
// Calibrated real-dataset slope: REAL_SLOPE_GAIN maps 1024-pt interpolated telemetry (~5e-5 drift -> 0.09, ~6e-4 spike -> 1.08).
const REAL_SLOPE_GAIN = 1800;
const FAST_ENV_SEC = 0.008;
const SLOW_ENV_SEC = 0.160;
const SURGE_BASE_FLOOR = 0.02;
const ACT_FOLLOW_SEC = 0.03;
const REF_SR = 44100;
const TAU = Math.PI * 2;
const NYQUIST_SAFETY = 0.42;
const SURGE_TRIGGER_RATIO = 2.0;
const SURGE_MAX_RATIO = 50;
const PULSE_WARM_2ND = 0.25;
const PULSE_HZ_LO = 22;
const PULSE_HZ_HI = 340;
const CHIME_BASE_HZ = 110;
const CONTOUR_REF_HZ = 130.81;
const CONTOUR_MIN_CUTOFF_HZ = 40;
const CONTOUR_RETUNE_TOL = 0.01;
const SEED = 0x2A7F3C1D;

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const wrapTau = (p) => (p >= TAU ? p - TAU : p);

// Deterministic xorshift32 step; returns a value in [0, 1). Never Math.random(), so renders are reproducible.
function nextRandom(state) {
  let s = state.rng;
  s ^= s << 13;
  s ^= s >>> 17;
  s ^= s << 5;
  state.rng = s;
  return (s >>> 0) / 4294967296;
}

// RBJ constant-0dB-peak bandpass. Frequency is clamped below 0.42 * sampleRate for Nyquist stability at 44.1/48 kHz.
function bandpassCoeffs(sampleRate, freqHz, q) {
  const f = clamp(freqHz, 20, NYQUIST_SAFETY * sampleRate);
  const w0 = (TAU * f) / sampleRate;
  const alpha = Math.sin(w0) / (2 * Math.max(0.1, q));
  const a0 = 1 + alpha;
  return { b0: alpha / a0, b1: 0, b2: -alpha / a0, a1: (-2 * Math.cos(w0)) / a0, a2: (1 - alpha) / a0 };
}

function makeBiquad(sampleRate, freqHz, q) {
  return { ...bandpassCoeffs(sampleRate, freqHz, q), z1: 0, z2: 0 };
}

// Transposed direct-form II biquad step.
function biquadStep(bq, x) {
  const y = bq.b0 * x + bq.z1;
  bq.z1 = bq.b1 * x - bq.a1 * y + bq.z2;
  bq.z2 = bq.b2 * x - bq.a2 * y;
  return y;
}

// Calibrated absolute per-sample slope of the normalized telemetry (does not update prevVal; renderExciterSample does).
function slopeNorm(state, v) {
  return Math.abs(v - state.prevVal) * REAL_SLOPE_GAIN;
}

// Dual-envelope surge detector: fast (8 ms) slope envelope over slow (160 ms) baseline. 1.0 = average activity.
function surgeRatio(state, sn) {
  const sl = state.slope;
  sl.fast += sl.fastAlpha * (sn - sl.fast);
  sl.slow += sl.slowAlpha * (sn - sl.slow);
  return Math.min(SURGE_MAX_RATIO, sl.fast / (sl.slow + SURGE_BASE_FLOOR));
}


// RBJ lowpass. Cutoff is clamped to [40 Hz, NYQUIST_SAFETY * sampleRate] for stability at 44.1/48 kHz.
function lowpassCoeffs(sampleRate, freqHz, q) {
  const f = clamp(freqHz, CONTOUR_MIN_CUTOFF_HZ, NYQUIST_SAFETY * sampleRate);
  const w0 = (TAU * f) / sampleRate;
  const cosW = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * Math.max(0.1, q));
  const a0 = 1 + alpha;
  const b0 = (1 - cosW) / 2 / a0;
  return { b0, b1: (1 - cosW) / a0, b2: b0, a1: (-2 * cosW) / a0, a2: (1 - alpha) / a0 };
}

function makeLowpass(sampleRate, freqHz, q) {
  return { ...lowpassCoeffs(sampleRate, freqHz, q), z1: 0, z2: 0 };
}

// Coefficients are swapped in place (biquad memory z1/z2 is kept) and only when the cutoff drifts beyond the tolerance,
// so filter glides never click.
function retuneContour(state, cutoffHz) {
  const s = state.cnt;
  if (Math.abs(cutoffHz - s.cutoffHz) <= s.cutoffHz * CONTOUR_RETUNE_TOL) return;
  s.cutoffHz = cutoffHz;
  Object.assign(s.lp, lowpassCoeffs(state.sampleRate, cutoffHz, state.tuning.filterQ));
}

function stepContour(state, v, freq, bow, { slopeNorm = 0, surge = 0 } = {}) {
  const t = state.tuning;
  const s = state.cnt;
  if (v <= 0 && s.filterEnv < 1e-6 && Math.abs(state.prevVal) < 1e-6) return 0;
  const safeFreq = Number.isFinite(freq) && freq > 0 ? freq : CONTOUR_REF_HZ;
  s.phase = wrapTau(s.phase + (TAU * safeFreq) / state.sampleRate);
  const boost = Math.max(0, surge);
  const partialBoost = clamp(0.25 + 0.75 * v + slopeNorm * 0.45 + boost * 2.5, 0, 1.5);
  const voice = t.baseMix * Math.sin(s.phase)
    + t.harmonic2Mix * partialBoost * Math.sin(2 * s.phase)
    + t.harmonic3Mix * (partialBoost * partialBoost) * Math.sin(3 * s.phase);
  // Idle input (no level, slope or surge) targets 0 so filterEnv stays exactly 0 and the silent early-return holds.
  const idle = v <= 0 && slopeNorm === 0 && boost === 0;
  const target = idle ? 0 : clamp(0.25 + 0.65 * v + slopeNorm * 0.6 + boost * 3.0, 0, 1);
  s.filterEnv += (target > s.filterEnv ? s.attackAlpha : s.releaseAlpha) * (target - s.filterEnv);
  // Pitch-scaled cutoff: the filter brightens with the played register (square-root law around C3).
  const pitchScale = Math.pow(safeFreq / CONTOUR_REF_HZ, 0.5);
  const cutoff = clamp((t.minCutoffHz + (t.maxCutoffHz - t.minCutoffHz) * s.filterEnv) * pitchScale,
    CONTOUR_MIN_CUTOFF_HZ, NYQUIST_SAFETY * state.sampleRate);
  retuneContour(state, cutoff);
  const filtered = biquadStep(s.lp, voice);
  return clamp(bow * t.outputGain, 0, 1.5) * filtered;
}

function retuneChime(state, freq) {
  const base = Number.isFinite(freq) && freq > 0 ? freq : CHIME_BASE_HZ;
  const s = state.min;
  if (base === s.baseHz) return;
  s.baseHz = base;
  const t = state.tuning;
  s.bands.forEach((bq, k) => Object.assign(bq, bandpassCoeffs(state.sampleRate, base * t.ratios[k], t.qValues[k])));
}

function retuneShard(state, pitchRatio) {
  const s = state.frac;
  if (pitchRatio === s.ratio) return;
  s.ratio = pitchRatio;
  const t = state.tuning;
  const maxHz = Math.min(2400, NYQUIST_SAFETY * state.sampleRate);
  s.bands.forEach((bq, k) => Object.assign(bq, bandpassCoeffs(state.sampleRate, clamp(t.bandCentersHz[k] * pitchRatio, 60, maxHz), t.bandQ)));
}


function stepPulse(state, v, bow, pitchRatio) {
  const t = state.tuning;
  const s = state.tec;
  const delta = v - state.prevVal;
  const normDelta = delta * state.rateScale;
  const rel = surgeRatio(state, slopeNorm(state, v));
  // Schmitt hysteresis impact gate: a rising edge above triggerThresh fires once; re-arm only below rearmThresh.
  if (v > t.triggerThresh && !s.wasAbove) {
    s.wasAbove = true;
    s.env = Math.max(s.env, Math.min(1, 0.55 + v * 0.45));
    s.dropScale = clamp(0.45 + Math.max(0, normDelta) * 22, 0.35, 1.35);
  } else if (delta > 0 && rel > SURGE_TRIGGER_RATIO && s.env < 0.32) {
    // Secondary aftershock trigger on sharp upward surges, measured against the dataset's own slope envelope.
    s.env = Math.max(s.env, Math.min(0.85, 0.35 + 0.08 * rel));
    s.dropScale = clamp(0.5 + 0.06 * rel, 0.45, 1.35);
  }
  if (v < s.rearmThresh) s.wasAbove = false;
  // Slow 65 ms mantle/medium body follower and the impact envelope decay.
  s.bodyEnv += s.bodyAlpha * (v - s.bodyEnv);
  s.env *= s.decayCoeff;
  const minHz = clamp(t.minHz * pitchRatio, PULSE_HZ_LO, PULSE_HZ_HI);
  const maxHz = clamp(t.maxHz * pitchRatio, PULSE_HZ_LO, PULSE_HZ_HI);
  const baseHz = clamp(t.baseHz * pitchRatio, PULSE_HZ_LO, PULSE_HZ_HI);
  // Velocity-coupled pitch drop.
  const f = clamp(baseHz * Math.pow(2, (t.dropSemitones * s.dropScale * s.env) / 12), minHz, maxHz);
  s.phase = wrapTau(s.phase + (TAU * f) / state.sampleRate);
  const tone = t.subHarmonicMix * Math.sin(s.phase) + (t.warm2ndMix ?? PULSE_WARM_2ND) * Math.sin(2 * s.phase);
  const ampEnv = Math.max(s.env, s.bodyEnv * (t.bodyMix || 0.48));
  // Velocity-driven aerodynamic / crustal turbulence: attack-release follower on the slope energy.
  const turbTarget = Math.min(1, Math.pow(rel * 0.25, 0.75) * (0.35 + 0.65 * v));
  s.turbEnv += (turbTarget > s.turbEnv ? s.turbAttackAlpha : s.turbReleaseAlpha) * (turbTarget - s.turbEnv);
  const wind = biquadStep(s.wind, 2 * nextRandom(state) - 1);
  return ampEnv * bow * tone + t.turbulenceGain * s.turbEnv * Math.sqrt(t.windQ) * bow * wind;
}


function stepShard(state, v, bow, pitchRatio) {
  retuneShard(state, pitchRatio);
  const t = state.tuning;
  const s = state.frac;
  const rel = surgeRatio(state, slopeNorm(state, v));
  const deriv = clamp(rel * t.derivThresh, 0, 1);
  // Slope-activity follower: the rumble bed is gated by how much the data is moving (resting plateaus stay quiet).
  s.act += s.actAlpha * (clamp(rel * 0.5, 0, 1) - s.act);
  // Curve-driven grain: a slope crossing derivThresh fires a micro-crack whose size follows a power law of the slope.
  if (deriv > t.derivThresh) s.burst = Math.max(s.burst, clamp(0.5 * Math.pow(deriv / t.derivThresh, t.grainExponent), 0.25, 1));
  // Sparse micro-cracks: Bernoulli draws scaled by slope activity (silent on plateaus). Rate is normalized to sample rate.
  const activity = clamp(deriv / t.derivThresh, 0, 1);
  if (nextRandom(state) < (t.sparseRate / state.rateScale) * activity) s.burst = Math.max(s.burst, 0.3);
  s.burst *= s.burstDecay;
  const excite = (2 * nextRandom(state) - 1) * s.burst;
  let bands = 0;
  for (let k = 0; k < s.bands.length; k++) bands += t.bandWeights[k] * biquadStep(s.bands[k], excite);
  s.rumblePhase = wrapTau(s.rumblePhase + (TAU * t.rumbleHz) / state.sampleRate);
  // Rumble bed fades in with velocity so resting telemetry does not drone continuously.
  const rumble = t.rumbleBedGain * Math.max(0, Math.min(1, bow * 1.5)) * (s.act * s.act) * Math.sin(s.rumblePhase);
  return (bands / Math.sqrt(t.bandQ)) * bow + rumble;
}

function stepChime(state, v, freq, bow) {
  retuneChime(state, freq);
  const t = state.tuning;
  const s = state.min;
  // Stick-slip: slope-driven slip events are smoothed into bowEnv so excitation never jumps sample-to-sample.
  const slip = Math.min(1, slopeNorm(state, v) * t.strikeSensitivity);
  s.bowEnv += s.bowAlpha * (slip - s.bowEnv);
  // AC bow noise (zero-mean) modulated by curve amplitude v and smoothed bowEnv. Bow noise is sample-and-held on a
  // fixed REF_SR tick so 44.1 kHz and 48 kHz draw the same noise sequence in time.
  s.noiseAcc += 1 / state.rateScale;
  while (s.noiseAcc >= 1) {
    s.noiseAcc -= 1;
    s.noiseVal = 2 * nextRandom(state) - 1;
  }
  const bowAmp = 0.30 * (0.35 * v + 1.35 * t.strikeSensitivity * s.bowEnv) + t.bowFrictionGain * s.bowEnv;
  const excite = s.noiseVal * bowAmp;
  let sum = 0;
  for (let k = 0; k < s.bands.length; k++) {
    // Overtone bloom: upper partials swell with smoothed slip energy, the fundamental stays anchored.
    const bloom = k === 0 ? 1 : 1 + t.overtoneBloom * s.bowEnv;
    sum += bloom * biquadStep(s.bands[k], excite);
  }
  return sum * bow * (1 + t.driveGain * 10);
}


/**
 * Builds the per-track exciter state. Returns null for an unknown mode or invalid sample rate.
 * @param {number} sampleRate
 * @param {'pulse'|'chime'|'shard'|'contour'} mode
 * @param {object} [tuning] defaults to the mode's base tuning; a non-default object is merged over the domain profile
 * @param {{domain?: string}} [options] domain is normalized via normalizeExciterDomain (missing -> 'neutral')
 */
export function createPhysicalExciterState(sampleRate, mode, tuning = mode === 'contour' ? CONTOUR_TUNING : EXCITER_TUNINGS[mode], options = {}) {
  if (!tuning || !Number.isFinite(sampleRate) || sampleRate <= 0) return null;
  if (!['pulse', 'chime', 'shard', 'contour'].includes(mode)) return null;
  const domain = normalizeExciterDomain(options?.domain);
  const profile = DOMAIN_PROFILE_TABLES[mode]?.[domain] ?? {};
  // Default tuning means "no explicit override": use the domain profile. Explicit overrides merge over the profile.
  const isDefault = tuning === EXCITER_TUNINGS[mode] || tuning === CONTOUR_TUNING;
  const resolved = mode === 'contour'
    ? { ...CONTOUR_TUNING, ...tuning }
    : (isDefault ? { ...EXCITER_TUNINGS[mode], ...profile } : { ...EXCITER_TUNINGS[mode], ...profile, ...tuning });
  const state = {
    mode,
    sampleRate,
    tuning: Object.freeze(resolved),
    domain,
    rateScale: sampleRate / REF_SR,
    rng: SEED,
    prevVal: 0,
    slope: {
      fast: 0,
      slow: 0,
      fastAlpha: 1 - Math.exp(-1 / (FAST_ENV_SEC * sampleRate)),
      slowAlpha: 1 - Math.exp(-1 / (SLOW_ENV_SEC * sampleRate))
    }
  };
  if (mode === 'pulse') {
    const tec = state.tuning;
    state.tec = {
      env: 0,
      bodyEnv: 0,
      phase: 0,
      wasAbove: false,
      decayCoeff: Math.exp(-1 / (tec.decaySec * sampleRate)),
      bodyAlpha: 1 - Math.exp(-1 / (0.065 * sampleRate)),
      turbAttackAlpha: 1 - Math.exp(-1 / (0.018 * sampleRate)),
      turbReleaseAlpha: 1 - Math.exp(-1 / (0.095 * sampleRate)),
      turbEnv: 0,
      dropScale: 1,
      rearmThresh: 0.16,
      wind: makeBiquad(sampleRate, tec.windCenterHz, tec.windQ)
    };
  } else if (mode === 'shard') {
    const frac = state.tuning;
    state.frac = {
      burst: 0,
      burstDecay: Math.exp(-1 / (frac.burstDecaySec * sampleRate)),
      rumblePhase: 0,
      act: 0,
      actAlpha: 1 - Math.exp(-1 / (ACT_FOLLOW_SEC * sampleRate)),
      ratio: 1,
      bands: frac.bandCentersHz.map((f) => makeBiquad(sampleRate, f, frac.bandQ))
    };
  } else if (mode === 'chime') {
    const min = state.tuning;
    state.min = {
      baseHz: CHIME_BASE_HZ,
      bowEnv: 0,
      bowAlpha: 1 - Math.exp(-1 / (0.024 * sampleRate)),
      noiseAcc: 0,
      noiseVal: 0,
      bands: min.ratios.map((r, k) => makeBiquad(sampleRate, CHIME_BASE_HZ * r, min.qValues[k]))
    };
  } else {
    const t = state.tuning;
    state.cnt = {
      phase: 0,
      filterEnv: 0,
      attackAlpha: 1 - Math.exp(-1 / (t.envAttackSec * sampleRate)),
      releaseAlpha: 1 - Math.exp(-1 / (t.envReleaseSec * sampleRate)),
      cutoffHz: t.minCutoffHz,
      lp: makeLowpass(sampleRate, t.minCutoffHz, t.filterQ)
    };
  }
  return state;
}

/**
 * Renders one sample. val is the normalized telemetry value [0, 1]; freq is the per-sample played pitch (Hz), which
 * re-tunes the exciter register relative to C3. velGain is the C2 velocity stage and drives excitation.
 * Rhythm (denseGain) is applied by the caller on the returned sample. Output is always finite and bounded to [-1, 1].
 */
export function renderExciterSample(state, { val = 0, freq = CHIME_BASE_HZ, velGain = 1 } = {}) {
  if (!state) return 0;
  const v = Number.isFinite(val) ? clamp(val, 0, 1) : 0;
  const bow = Number.isFinite(velGain) ? velGain : 1;
  const pitchRatio = Math.max(0.25, Math.min(4.0, (Number.isFinite(freq) && freq > 0 ? freq : CONTOUR_REF_HZ) / CONTOUR_REF_HZ));
  let out;
  if (state.mode === 'pulse') out = stepPulse(state, v, bow, pitchRatio);
  else if (state.mode === 'shard') out = stepShard(state, v, bow, pitchRatio);
  else if (state.mode === 'contour') {
    const sn = slopeNorm(state, v);
    const rel = surgeRatio(state, sn);
    out = stepContour(state, v, freq, bow, { slopeNorm: Math.min(1, sn), surge: clamp((rel - 1) * 0.5, 0, 1) });
  } else out = stepChime(state, v, freq, bow);
  state.prevVal = v;
  return Number.isFinite(out) ? Math.tanh(out) : 0;
}
