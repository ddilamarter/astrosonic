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

/** FREE WAVE frequency: rate 0 -> 0.08 Hz (12.5 s cycle), rate 1 -> 2.0 Hz (0.5 s cycle). */
export function freeWaveHz(rate) {
  return 0.08 * Math.pow(25, clamp(Number(rate) || 0, 0, 1));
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
export function evaluateSoundShaper(shaper, timeSec, bpm) {
  if (!shaper || !shaper.enabled || shaper.depth === 0) return { active: false, mod: 0, stepIndex: 0 };
  const t = Math.max(0, Number(timeSec) || 0);
  const depth = clamp(Number(shaper.depth) || 0, -1, 1);
  const stepSec = stepSecondsFor(shaper.stepDiv, bpm);
  const n = Math.floor(t / stepSec);
  const stepIndex = ((n % STEP_COUNT) + STEP_COUNT) % STEP_COUNT;

  if (shaper.preset === 'free') {
    const hz = freeWaveHz(shaper.rate);
    return { active: true, mod: Math.sin(2 * Math.PI * hz * t) * depth, stepIndex };
  }

  const steps = Array.isArray(shaper.steps) ? shaper.steps : [];
  const envSec = stepEnvelopeSeconds(shaper.rate, stepSec);
  for (let k = 0; k < STEP_COUNT; k++) {
    const m = n - k;
    const idx = ((m % STEP_COUNT) + STEP_COUNT) % STEP_COUNT;
    if (steps[idx] === 1) {
      const dt = t - m * stepSec;
      const env = contourValue(shaper.contour, dt, envSec);
      return { active: true, mod: env * depth, stepIndex };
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
