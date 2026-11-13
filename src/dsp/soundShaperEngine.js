/**
 * RFC-010 Sound Shaper: shared pure evaluator for UI ghost needles and the L3 audio engine.
 * Deterministic and sample-rate invariant: every output is a function of (timeSec, bpm, shaper) only.
 */
export const STEP_DIV_SECONDS_MULT = Object.freeze({ '1/2': 2, '1/4': 1, '1/8': 0.5 });
export const DEFAULT_STEP_DIV = '1/4';
export const VOCAL_BAND_MIN_HZ = 65;
export const VOCAL_BAND_MAX_HZ = 5000;
const STEP_COUNT = 8;
const PLUCK_ATTACK_SEC = 0.014;
const CUTOFF_SWEEP_CENTS = 4560;
const Q_SURGE_GAIN = 10.5;
const Q_MIN = 0.5;
const Q_MAX = 18;

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

/** Seconds per 8-step sequencer step for a clock division (1/4 = one beat). */
export function stepSecondsFor(stepDiv, bpm) {
  const mult = STEP_DIV_SECONDS_MULT[stepDiv] ?? STEP_DIV_SECONDS_MULT[DEFAULT_STEP_DIV];
  return (60 / Math.max(40, Number(bpm) || 120)) * mult;
}

/** FREE WAVE frequency: rate 0 -> 0.08 Hz (12.5 s cycle), rate 1 -> 2.5 Hz (0.4 s cycle). */
export function freeWaveHz(rate) {
  return 0.08 * Math.pow(31.25, clamp(Number(rate) || 0, 0, 1));
}

/** Step envelope duration: rate 0 -> 0.22 s, rate 1 -> 3.52 s. */
export function stepEnvelopeSeconds(rate) {
  return 0.22 * Math.pow(16.0, clamp(Number(rate) || 0, 0, 1));
}

/** Unit-range envelope value for elapsed time dt since a lit step triggered. */
function contourValue(contour, dt, envSec) {
  if (dt < 0 || dt >= envSec) return 0;
  if (contour === 'swell') {
    const bloom = 0.45 * envSec;
    const tail = 0.55 * envSec;
    if (dt < bloom) return 0.5 - 0.5 * Math.cos(Math.PI * dt / bloom);
    if (dt >= bloom + tail) return 0;
    return 0.5 + 0.5 * Math.cos(Math.PI * (dt - bloom) / tail);
  }
  if (contour === 'wave') return 0.5 - 0.5 * Math.cos(2 * Math.PI * dt / envSec);
  if (dt < PLUCK_ATTACK_SEC) return dt / PLUCK_ATTACK_SEC;
  return Math.exp(-4 * (dt - PLUCK_ATTACK_SEC) / envSec);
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
  const envSec = stepEnvelopeSeconds(shaper.rate);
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
 * VOCAL WAH: sweeps cutoff up to +/-3.8 octaves inside the 65 Hz - 5 kHz vowel band and surges Q.
 * Returns the live filter targets plus Left-Bay slider-normalized ghost-needle positions (0..1).
 */
export function computeFilterVocalWah(baseCutoffHz, baseQ, shaper, timeSec, bpm) {
  const { mod } = evaluateSoundShaper(shaper, timeSec, bpm);
  const baseHz = Math.max(1, Number(baseCutoffHz) || 2500);
  const rawHz = baseHz * Math.pow(2, (mod * CUTOFF_SWEEP_CENTS) / 1200);
  const targetFreqHz = clamp(rawHz, VOCAL_BAND_MIN_HZ, VOCAL_BAND_MAX_HZ);
  const effectiveQ = clamp((Number(baseQ) || 0) + Math.abs(mod) * Q_SURGE_GAIN, Q_MIN, Q_MAX);
  // Slider scales: Base Cutoff 20..5000 Hz, Resonance 0.1..10 (clamped to 1 for Q above 10).
  const cutoffNorm = clamp((targetFreqHz - 20) / (5000 - 20), 0, 1);
  const resonanceNorm = clamp((effectiveQ - 0.1) / (10 - 0.1), 0, 1);
  return { cutoffNorm, resonanceNorm, targetFreqHz, effectiveQ, mod };
}
