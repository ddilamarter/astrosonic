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
// SYNC PHRASE (FREE WAVE, 02 PITCH): sine cycles per C0 phrase (phraseDurationSec). rate 0 = SLOWER = 1 full cycle per phrase.
const FREE_PHRASE_CYCLES = [1, 2, 4, 8, 16, 32];
const FREE_PHRASE_LABELS = ['1x / PHRASE', '2x / PHRASE', '4x / PHRASE', '8x / PHRASE', '16x / PHRASE', '32x / PHRASE'];

/** FREE WAVE bar-cycle index: rate 0 -> 4 BARS, rate 1 -> 1/8 BAR (bar-locked, never arbitrary Hz). */
function freeWaveIndex(rate) {
  return Math.min(5, Math.max(0, Math.floor(clamp(Number(rate) || 0, 0, 1) * 5.999)));
}

/** FREE WAVE cycle length in seconds: bar-cycle multiple of 4 beats at the current tempo. */
export function freeWaveCycleSec(rate, bpm) {
  return FREE_BAR_CYCLES[freeWaveIndex(rate)] * FREE_BEATS_PER_BAR * (60 / Math.max(40, Number(bpm) || 120));
}

/** Transport time for one Sound Shaper. FREE WAVE reads the unwrapped elapsed clock (no sine reset at a phrase wrap) unless `phraseSync` is ON, which reads the phrase-wrapped clock so the sweep is phrase-aligned; patterns keep the phrase-wrapped step clock. Accepts a {timeSec, elapsedSec} clock or a bare number. */
export function shaperTimeSec(shaper, clock) {
  if (typeof clock === 'number') return Number.isFinite(clock) ? clock : 0;
  if (shaper?.preset === 'free' && shaper?.phraseSync !== true) return Math.max(0, Number(clock?.elapsedSec) || 0);
  return Number.isFinite(clock?.timeSec) ? clock.timeSec : 0;
}

/** SYNC PHRASE FREE WAVE cycle length: phraseSec / N, where N = 1..32 cycles per C0 phrase (rate 0 = 1 full cycle per phrase). */
export function freeWavePhraseCycleSec(rate, phraseSec) {
  return phraseSec / FREE_PHRASE_CYCLES[freeWaveIndex(rate)];
}

/** UI readout for SYNC PHRASE ON FREE WAVE (e.g. '1x / PHRASE', '32x / PHRASE'). */
export function getFreeWavePhraseLabel(rate) {
  return FREE_PHRASE_LABELS[freeWaveIndex(rate)];
}

/** UI badge for the FREE WAVE bar-locked cycle (e.g. '1 BAR', '2 BARS'). */
export function getFreeWaveBarLabel(rate) {
  return FREE_BAR_LABELS[freeWaveIndex(rate)];
}

/** Step envelope duration (non-free presets) scaled to the step length: rate 0 -> 0.25 x step (punchy transient), rate 1 -> 1.55 x step (full sustain). */
export function stepEnvelopeSeconds(rate, stepSec) {
  return stepSec * (0.25 + clamp(Number(rate) || 0, 0, 1) * 1.30);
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
const RATCHET_CLOSED_FLOOR = 0.05; // 09 RHYTHM off-step floor at |depth| = 1.0 (-26 dB): sharp chop between lit steps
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
    // SYNC PHRASE ON + phraseSec supplied: cycles scale to the C0 phrase (t is phrase-wrapped). Otherwise the free-running bar cycle.
    const phraseSec = Number(options.phraseSec) || 0;
    const cycleSec = shaper.phraseSync === true && phraseSec > 0
      ? freeWavePhraseCycleSec(shaper.rate, phraseSec)
      : freeWaveCycleSec(shaper.rate, bpm);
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
  const depth = clamp(Number(shaper.depth) || 0, -1, 1);
  const absMod = clamp(Math.abs(evaluateSoundShaper({ ...shaper, depth: 1 }, timeSec, bpm).mod), 0, 1);
  let s;
  if (shaper.preset === 'free') s = 0.5 + 0.5 * mod;
  // depth >= 0: s rises from the low corridor edge. depth < 0: s rests at the high edge and falls toward low.
  else if (depth >= 0) s = absMod * depth;
  else s = 1 - absMod * Math.abs(depth);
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

// 06 OVERDRIVE contrast: exponent < 1 keeps small TALK DEPTH near the calm driveMin floor and surges harder toward +/-100%.
const OD_SURGE_EXPONENT = 0.6;

/**
 * 06 OVERDRIVE GRIT PULSE (RFC-014 corridor): drive pulses from driveMin up to driveMax. Mid Focus tone is a static EQ control (targetTone = baseTone, clamped); only DRIVE CORRIDOR is swept.
 * Inputs are normalized 0..1. Shaper muted => static driveMin. Active => mod in [0,1] maps onto [driveMin, driveMax].
 */
export function computeOverdriveGritPulse(driveMin, baseTone, shaper, timeSec, bpm, driveMax = 0.85) {
  const lo = clamp(Number(driveMin) || 0, 0, 1);
  const hi = clamp(Math.max(lo, Number(driveMax) || 0), 0, 1);
  const depth = clamp(Number(shaper?.depth) || 0, -1, 1);
  const engaged = Boolean(shaper?.enabled) && depth !== 0;
  // Unsigned unit envelope (0..1) of the step contour; TALK DEPTH magnitude is applied exactly once via |depth|.
  const absMod = engaged ? clamp(Math.abs(evaluateSoundShaper({ ...shaper, depth: 1 }, timeSec, bpm).mod), 0, 1) : 0;
  const pulse = absMod * Math.abs(depth);
  // Contrast-shaped surge: calm at 0%, bold at +/-100% (bounded to [0,1] by construction).
  const surge = Math.pow(pulse, OD_SURGE_EXPONENT);
  // depth >= 0: sweeps up from driveMin. depth < 0: rests on driveMax and sweeps down toward driveMin.
  const targetDrive = engaged && depth < 0 ? hi - (hi - lo) * surge : lo + (hi - lo) * surge;
  // Pre-gain surge: capped at +6 dB (x2.0 linear) at full GRIT PULSE, so the sweep is audible before the shaper curve.
  const preGain = 1 + surge * 1.0;
  const rawTone = Number(baseTone);
  const targetTone = clamp(rawTone, OD_TONE_MIN_HZ, OD_TONE_MAX_HZ);
  return {
    targetDrive,
    targetTone,
    preGain,
    needle1Norm: targetDrive,
    needle2Norm: clamp((rawTone - OD_TONE_SLIDER_MIN_HZ) / (OD_TONE_SLIDER_MAX_HZ - OD_TONE_SLIDER_MIN_HZ), 0, 1),
  };
}

/** 10 DELAY DUB THROW: wet mix and feedback swept; feedback hard-clamped to 0.88, delayTime never touched. */
export function computeDelayDubThrow(baseMix, baseFeedback, shaper, timeSec, bpm) {
  const { mod } = evaluateSoundShaper(shaper, timeSec, bpm);
  const mixDelta = mod * 0.65;
  const mix = clamp(Number(baseMix), 0, 1);
  // Positive throw is scaled by the DRY/WET level: 0% wet stays 0% wet, 100% keeps full depth.
  const targetMix = !(mix > 0) ? 0 : clamp(mix + (mixDelta > 0 ? mixDelta * mix : mixDelta), 0, 1);
  const targetFeedback = clamp(Number(baseFeedback) + mod * 0.45, 0, DELAY_FB_CEILING);
  return {
    targetMix,
    targetFeedback,
    needle1Norm: targetFeedback / DELAY_FB_CEILING,
    needle2Norm: targetMix,
  };
}

/**
 * 08 PAN SPATIAL ORBIT (RFC-014 corridor): the orbit travels between panLeft and panRight.
 * Inputs: baseOffset = centre (L+R)/2 in -1..+1, baseDepth = half-width (R-L)/2 in 0..1.
 * Shaper muted => static centre, depth untouched. Active => the centre orbits within the corridor so the
 * excursion never exceeds [panLeft, panRight].
 */
export function computePanSpatialOrbit(baseOffset, baseDepth, shaper, timeSec, bpm) {
  const isFree = Boolean(shaper?.enabled) && shaper?.preset === 'free' && Number(shaper.depth) !== 0;
  const engaged = Boolean(shaper?.enabled) && Number(shaper?.depth) !== 0;
  const { mod } = evaluateSoundShaper(shaper, timeSec, bpm, { pingPong: !isFree });
  const center = clamp(Number(baseOffset) || 0, -1, 1);
  const halfWidth = clamp(Number(baseDepth) || 0, 0, 1);
  const panLeft = clamp(center - halfWidth, -1, 1);
  const panRight = clamp(center + halfWidth, -1, 1);
  // TALK DEPTH (shaper.depth, -1..+1) scales the live excursion amplitude around the corridor midpoint:
  // depth 0 => no sweep (swing 0), depth +1 => full panLeft <-> panRight sweep.
  const amp = engaged ? clamp(Math.abs(Number(shaper?.depth) || 0), 0, 1) : 0;
  const polarity = Number(shaper?.depth) < 0 ? -1 : 1;
  let unit = 0.5;
  if (engaged) {
    if (isFree) {
      const cycleSec = freeWaveCycleSec(shaper.rate, bpm);
      const sweep = Math.sin((2 * Math.PI * Math.max(0, Number(timeSec) || 0)) / cycleSec);
      unit = (sweep + 1) * 0.5; // 0 = panLeft, 1 = panRight
    } else {
      // Unit-depth envelope (-1..+1); TALK DEPTH is applied exactly once via `amp`, so scaling stays linear.
      const unitMod = evaluateSoundShaper({ ...shaper, depth: 1 }, timeSec, bpm, { pingPong: true }).mod;
      unit = clamp(0.5 + unitMod * 0.5, 0, 1);
    }
  }
  const excursion = (unit - 0.5) * 2 * amp * polarity; // -1..+1 of the corridor half-width
  const targetOffset = clamp(center + excursion * halfWidth, -PAN_ORBIT_LIMIT, PAN_ORBIT_LIMIT);
  const targetDepth = halfWidth;
  return {
    targetOffset,
    targetDepth,
    needle1Norm: targetDepth,
    needle2Norm: (targetOffset + 1) * 0.5,
    // Single ORBIT CORRIDOR ghost needle: targetOffset (-1..+1) mapped to the -100..+100 pan scale, normalized 0..1.
    needleNorm: clamp(((targetOffset * 100) + 100) / 200, 0, 1),
  };
}

/** 09 RHYTHM closed-gate level: off-steps drop to max(0.05, 1 - 0.95 * |depth|); depth 0 keeps unity (no gating). */
export function ratchetClosedGain(targetDepth) {
  const absDepth = clamp(Math.abs(Number(targetDepth) || 0), 0, 1);
  return Math.max(RATCHET_CLOSED_FLOOR, 1 - absDepth * 0.95);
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
    // Visual-only ghost excursion: |mod| = 1 sweeps the needles across the track (depth +/-0.45, gate +/-0.40); audio curves above are unchanged.
    needle1Norm: clamp(Number(baseDepth) + mod * 0.45, 0, 1),
    needle2Norm: clamp((Number(baseGate) - RATCHET_GATE_SLIDER_MIN) / RATCHET_GATE_SLIDER_SPAN + mod * 0.40, 0, 1),
  };
}

/** 02 PITCH VOCAL GLIDE: +/-2 octave detune excursion; 'step' snaps to the 5th/octave ladder. */
export function computePitchVocalGlide(baseDepth, baseGlide, shaper, timeSec, bpm, glideMode = 'glide', phraseSec = 0) {
  const { mod } = evaluateSoundShaper(shaper, timeSec, bpm, { phraseSec });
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
