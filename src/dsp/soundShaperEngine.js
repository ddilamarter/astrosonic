/**
 * RFC-010 Sound Shaper: shared pure evaluator for UI ghost needles and the L3 audio engine.
 * Deterministic and sample-rate invariant: every output is a function of (timeSec, bpm, shaper) only.
 */
export const STEP_DIV_SECONDS_MULT = Object.freeze({ '1/2': 2, '1/4': 1, '1/8': 0.5 });
export const DEFAULT_STEP_DIV = '1/4';
export const VOCAL_BAND_MIN_HZ = 65;
export const VOCAL_BAND_MAX_HZ = 5000;
const STEP_COUNT = 8;
const PLUCK_SNAP_SEC = 0.008;
const FORMANT_RATIO = 2.25;
const FORMANT_MAX_HZ = 6500;
const CORRIDOR_LOW_MAX_HZ = 4800;
const CORRIDOR_HIGH_MAX_HZ = 5000;
const CORRIDOR_MIN_SPAN_HZ = 40;
const Q_MIN = 0.5;
const Q_MAX = 18;

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

const FREE_PIP_COUNT = 6;
const PIP_COUNT_BY_DIV = Object.freeze({ '1/2': 4, '1/4': 8, '1/8': 16 });

/** Beat-synced corridor pip count: preset 'free' -> 6, otherwise by step division (1/2 -> 4, 1/4 -> 8, 1/8 -> 16). */
export function filterPipCount(shaper) {
  if (shaper?.preset === 'free') return FREE_PIP_COUNT;
  return PIP_COUNT_BY_DIV[shaper?.stepDiv] ?? PIP_COUNT_BY_DIV[DEFAULT_STEP_DIV];
}

/** Seconds per 8-step sequencer step for a clock division (1/4 = one beat). */
export function stepSecondsFor(stepDiv, bpm) {
  const mult = STEP_DIV_SECONDS_MULT[stepDiv] ?? STEP_DIV_SECONDS_MULT[DEFAULT_STEP_DIV];
  return (60 / Math.max(40, Number(bpm) || 120)) * mult;
}

const FREE_BEATS_PER_BAR = 4;
const FREE_BAR_CYCLES = [4, 2, 1, 0.5, 0.25, 0.125];
const FREE_BAR_LABELS = ['4 BARS', '2 BARS', '1 BAR', '1/2 BAR', '1/4 BAR', '1/8 BAR'];

/** FREE WAVE bar-cycle index: rate 0 -> 4 BARS, rate 1 -> 1/8 BAR (bar-locked, never arbitrary Hz). */
function freeWaveIndex(rate) {
  return Math.min(5, Math.max(0, Math.floor(clamp(Number(rate) || 0, 0, 1) * 5.999)));
}

/** FREE WAVE cycle length in seconds: bar-cycle multiple of 4 beats at the current tempo. */
export function freeWaveCycleSec(rate, bpm) {
  return FREE_BAR_CYCLES[freeWaveIndex(rate)] * FREE_BEATS_PER_BAR * (60 / Math.max(40, Number(bpm) || 120));
}

/** UI badge for the FREE WAVE bar-locked cycle (e.g. '1 BAR', '2 BARS'). */
export function getFreeWaveBarLabel(rate) {
  return FREE_BAR_LABELS[freeWaveIndex(rate)];
}

/** Step envelope duration scaled to the step length: rate 0 -> 0.35 x step, rate 1 -> 1.8 x step. */
export function stepEnvelopeSeconds(rate, stepSec) {
  return stepSec * (0.35 + clamp(Number(rate) || 0, 0, 1) * 1.45);
}

/** Log-frequency position (0..1) of a Hz value across the 65 Hz - 5 kHz vocal band. */
export function vocalBandNorm(hz) {
  return clamp(Math.log(hz / VOCAL_BAND_MIN_HZ) / Math.log(VOCAL_BAND_MAX_HZ / VOCAL_BAND_MIN_HZ), 0, 1);
}

/** Unit-range contour value for elapsed time dt since a lit step triggered (u = dt / envSec). */
function contourValue(contour, dt, envSec) {
  if (dt < 0 || dt >= envSec) return 0;
  const u = dt / envSec;
  if (contour === 'swell') {
    if (u < 0.90) return Math.pow(u / 0.90, 3.2);
    return 0.5 * (1 + Math.cos(Math.PI * ((u - 0.90) / 0.10)));
  }
  if (contour === 'wave') return Math.sin(Math.PI * u);
  if (dt < PLUCK_SNAP_SEC) return dt / PLUCK_SNAP_SEC;
  return Math.pow(Math.max(0, 1 - u), 2.8);
}

/**
 * Bipolar modulation for one instant.
 * @returns {{active:boolean, mod:number, stepIndex:number}} mod is in -1..+1.
 */
const PAN_ORBIT_LIMIT = 0.95;
const RATCHET_GATE_FLOOR = 0.30;
const RATCHET_GATE_SLIDER_MIN = 0.10; // 09 RHYTHM Gate Length slider 10%-95% (linear); ghost normalization only
const RATCHET_GATE_SLIDER_SPAN = 0.85;
const RATCHET_MAKEUP_MAX = 1.45;

/** Ping-pong polarity for lit step m: +1 on odd lit triggers (1-based), -1 on even, counted across loops. */
function pingPongPolarity(m, steps) {
  let litPerLoop = 0;
  for (let j = 0; j < STEP_COUNT; j++) if (steps[j] === 1) litPerLoop++;
  const idx = ((m % STEP_COUNT) + STEP_COUNT) % STEP_COUNT;
  let ordinal = 0;
  for (let j = 0; j < idx; j++) if (steps[j] === 1) ordinal++;
  const absIndex = Math.floor(m / STEP_COUNT) * litPerLoop + ordinal;
  return ((absIndex % 2) + 2) % 2 === 0 ? 1 : -1;
}

export function evaluateSoundShaper(shaper, timeSec, bpm, options = {}) {
  if (!shaper || !shaper.enabled || shaper.depth === 0) return { active: false, mod: 0, stepIndex: 0 };
  const t = Math.max(0, Number(timeSec) || 0);
  const depth = clamp(Number(shaper.depth) || 0, -1, 1);
  const stepSec = stepSecondsFor(shaper.stepDiv, bpm);
  const n = Math.floor(t / stepSec);
  const stepIndex = ((n % STEP_COUNT) + STEP_COUNT) % STEP_COUNT;

  if (shaper.preset === 'free') {
    const cycleSec = freeWaveCycleSec(shaper.rate, bpm);
    return { active: true, mod: Math.sin((2 * Math.PI * t) / cycleSec) * depth, stepIndex };
  }

  const steps = Array.isArray(shaper.steps) ? shaper.steps : [];
  const envSec = stepEnvelopeSeconds(shaper.rate, stepSec);
  for (let k = 0; k < STEP_COUNT; k++) {
    const m = n - k;
    const idx = ((m % STEP_COUNT) + STEP_COUNT) % STEP_COUNT;
    if (steps[idx] === 1) {
      const dt = t - m * stepSec;
      const env = contourValue(shaper.contour, dt, envSec);
      const polarity = options.pingPong ? pingPongPolarity(m, steps) : 1;
      return { active: true, mod: env * depth * polarity, stepIndex };
    }
  }
  return { active: true, mod: 0, stepIndex };
}

/**
 * VOCAL WAH: sweeps cutoff inside the [cutoffLow, cutoffHigh] corridor (65 Hz - 5 kHz vowel band),
 * coupling a second vocal formant peak, Q surge and pre-filter harmonic drive to the excursion.
 * Pure and deterministic: every output is a function of (inputs, timeSec, bpm) only.
 */
export function computeFilterVocalWah(cutoffLowHz, cutoffHighHz, baseQ, shaper, timeSec, bpm, options = {}) {
  const lowHz = clamp(Number(cutoffLowHz) || 2500, VOCAL_BAND_MIN_HZ, CORRIDOR_LOW_MAX_HZ);
  const highHz = clamp(Number(cutoffHighHz) || 3400, lowHz + CORRIDOR_MIN_SPAN_HZ, CORRIDOR_HIGH_MAX_HZ);
  const lowNorm = vocalBandNorm(lowHz);
  const q = Number(baseQ) || 0;

  if (!shaper || !shaper.enabled || shaper.depth === 0) {
    return {
      active: false,
      targetFreqHz: lowHz,
      formantFreqHz: Math.min(FORMANT_MAX_HZ, lowHz * FORMANT_RATIO),
      effectiveQ: q,
      formantGainDb: 0,
      harmonicDrive: 0,
      needleNorm: lowNorm,
    };
  }

  const { mod } = evaluateSoundShaper(shaper, timeSec, bpm);
  const span = highHz / lowHz;
  const pipSnap = Boolean(options.pipSnap ?? shaper.pipSnap);
  let s;
  if (shaper.preset === 'free') s = 0.5 + 0.5 * mod;
  else if (Number(shaper.depth) >= 0) s = Math.max(0, mod);
  else s = 1 - Math.max(0, -mod);
  if (pipSnap) {
    const N = filterPipCount(shaper);
    s = clamp(s - (0.68 / (2 * Math.PI * N)) * Math.sin(2 * Math.PI * s * N), 0, 1);
  }
  const targetFreqHz = lowHz * Math.pow(span, s);

  const excursion = Math.abs(mod);
  const effectiveQ = clamp(q + excursion * 9.5, Q_MIN, Q_MAX);
  const formantFreqHz = Math.min(FORMANT_MAX_HZ, targetFreqHz * FORMANT_RATIO);
  const formantGainDb = clamp((q - 1.5) * 0.9 + excursion * 10.5, 0, 14);
  const harmonicDrive = clamp((q - 1.8) * 0.08 + excursion * 0.65, 0, 1);
  return {
    active: true,
    targetFreqHz,
    formantFreqHz,
    effectiveQ,
    formantGainDb,
    harmonicDrive,
    needleNorm: vocalBandNorm(targetFreqHz),
  };
}

const DELAY_FB_CEILING = 0.88;
const OD_TONE_MIN_HZ = 200;
const OD_TONE_MAX_HZ = 8000;
const OD_TONE_SLIDER_MIN_HZ = 300; // 06 OVERDRIVE Mid Focus slider range (linear); ghost normalization only
const OD_TONE_SLIDER_MAX_HZ = 2500;
const PITCH_STEP_CENTS = Object.freeze([-2400, -1200, -700, 0, 700, 1200, 2400]);
const PITCH_EXCURSION_CENTS = 2400;
const PITCH_GLIDE_MAX_MS = 500;
const PITCH_GLIDE_SLIDER_MAX_MS = 200; // 02 PITCH Glide slider range (linear 0-200 ms); ghost normalization only

/** 06 OVERDRIVE GRIT PULSE: drive and mid-focus tone swept by the shared modulator. */
export function computeOverdriveGritPulse(baseDrive, baseTone, shaper, timeSec, bpm) {
  const { mod } = evaluateSoundShaper(shaper, timeSec, bpm);
  const targetDrive = clamp(Number(baseDrive) + mod * 0.55, 0, 1);
  const rawTone = Number(baseTone) * Math.pow(2, mod * 2.0);
  const targetTone = clamp(rawTone, OD_TONE_MIN_HZ, OD_TONE_MAX_HZ);
  return {
    targetDrive,
    targetTone,
    needle1Norm: targetDrive,
    needle2Norm: clamp((rawTone - OD_TONE_SLIDER_MIN_HZ) / (OD_TONE_SLIDER_MAX_HZ - OD_TONE_SLIDER_MIN_HZ), 0, 1),
  };
}

/** 10 DELAY DUB THROW: wet mix and feedback swept; feedback hard-clamped to 0.88, delayTime never touched. */
export function computeDelayDubThrow(baseMix, baseFeedback, shaper, timeSec, bpm) {
  const { mod } = evaluateSoundShaper(shaper, timeSec, bpm);
  const targetMix = clamp(Number(baseMix) + mod * 0.65, 0, 1);
  const targetFeedback = clamp(Number(baseFeedback) + mod * 0.45, 0, DELAY_FB_CEILING);
  return {
    targetMix,
    targetFeedback,
    needle1Norm: targetFeedback / DELAY_FB_CEILING,
    needle2Norm: targetMix,
  };
}

/** 08 PAN SPATIAL ORBIT: centre offset and stereo depth swept (offset -1..+1). */
export function computePanSpatialOrbit(baseOffset, baseDepth, shaper, timeSec, bpm) {
  const isFree = Boolean(shaper?.enabled) && shaper?.preset === 'free' && Number(shaper.depth) !== 0;
  const { mod } = evaluateSoundShaper(shaper, timeSec, bpm, { pingPong: !isFree });
  let targetOffset;
  if (isFree) {
    const cycleSec = freeWaveCycleSec(shaper.rate, bpm);
    const sweep = Math.sin((2 * Math.PI * Math.max(0, Number(timeSec) || 0)) / cycleSec);
    const sign = Number(shaper.depth) < 0 ? -1 : 1;
    targetOffset = clamp(sweep * sign * PAN_ORBIT_LIMIT, -PAN_ORBIT_LIMIT, PAN_ORBIT_LIMIT);
  } else {
    targetOffset = clamp(Number(baseOffset) + mod * PAN_ORBIT_LIMIT, -PAN_ORBIT_LIMIT, PAN_ORBIT_LIMIT);
  }
  const targetDepth = clamp(Number(baseDepth) + Math.abs(mod) * 0.5, 0, 1);
  return {
    targetOffset,
    targetDepth,
    needle1Norm: targetDepth,
    needle2Norm: (targetOffset + 1) * 0.5,
  };
}

/** 09 RHYTHM RATCHET PULSE: ratchet depth and gate duty cycle swept. */
export function computeDensityRatchetPulse(baseDepth, baseGate, shaper, timeSec, bpm) {
  const { mod } = evaluateSoundShaper(shaper, timeSec, bpm);
  const targetDepth = clamp(Number(baseDepth) + mod * 0.65, 0, 1);
  const targetGate = clamp(Number(baseGate) + mod * 0.5, RATCHET_GATE_FLOOR, 1.0);
  const makeupGain = Math.min(RATCHET_MAKEUP_MAX, 1 / Math.sqrt(Math.max(0.45, targetGate)));
  return {
    targetDepth,
    targetGate,
    makeupGain,
    needle1Norm: targetDepth,
    needle2Norm: clamp((Number(baseGate) + mod * 0.5 - RATCHET_GATE_SLIDER_MIN) / RATCHET_GATE_SLIDER_SPAN, 0, 1),
  };
}

/** 02 PITCH VOCAL GLIDE: +/-2 octave detune excursion; 'step' snaps to the 5th/octave ladder. */
export function computePitchVocalGlide(baseDepth, baseGlide, shaper, timeSec, bpm, glideMode = 'glide') {
  const { mod } = evaluateSoundShaper(shaper, timeSec, bpm);
  const rawCents = clamp(mod * PITCH_EXCURSION_CENTS, -PITCH_EXCURSION_CENTS, PITCH_EXCURSION_CENTS);
  let detuneCents = rawCents;
  if (glideMode === 'step') {
    detuneCents = PITCH_STEP_CENTS.reduce((best, c) => (Math.abs(c - rawCents) < Math.abs(best - rawCents) ? c : best), PITCH_STEP_CENTS[0]);
  }
  const excursion = Math.abs(mod);
  const targetDepth = clamp(Number(baseDepth) + excursion * 0.5, 0, 1);
  const targetGlide = clamp(Number(baseGlide) + excursion * 180, 0, PITCH_GLIDE_MAX_MS);
  return {
    detuneCents,
    targetDepth,
    targetGlide,
    needle1Norm: clamp((Number(baseGlide) + excursion * 180) / PITCH_GLIDE_SLIDER_MAX_MS, 0, 1),
    needle2Norm: targetDepth,
  };
}
