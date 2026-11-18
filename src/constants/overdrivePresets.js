// Three distinct analog circuit personalities. Offline PCM (overdrive-engine.js) and the live
// saturation bank (synth-engine.js) both read these fields; EQ voicing (preHpfHz / preBoost / cutoffHz /
// postPoles) is applied in the offline processor only (the live strip graph has no pre/post filter nodes).
export const OVERDRIVE_MODES = [
  {
    id: 'tube',
    name: 'Tweed',
    badge: 'TWED',
    description: 'Single-ended 6V6 bark: strong asymmetric 2nd-harmonic waveshaping, tight 95 Hz bass trim and +4.5 dB 2.2 kHz presence.',
    preHpfHz: 95,
    cutoffHz: 9000,
    postPoles: 1,
    preBoostHz: 2200,
    preBoostDb: 4.5,
    asymmetry: 0.42,
    fold: 0,
    gate: 0,
    cleanBlend: 0.0,
  },
  {
    id: 'octal',
    name: 'Octal',
    badge: 'OCTL',
    description: 'Dark, woody 1950s pentode/triode compression: creamy symmetric saturation, steep 3.2 kHz top-end roll-off and +5.0 dB 250 Hz bloom.',
    preHpfHz: 250,
    cutoffHz: 3200,
    postPoles: 2,
    preBoostHz: 250,
    preBoostDb: 5.0,
    asymmetry: 0.06,
    fold: 0,
    gate: 0,
    cleanBlend: 0.0,
  },
  {
    id: 'germanium',
    name: 'Fuzz',
    badge: 'FUZZ',
    description: 'Gated octave fold and sci-fi grit: aggressive hard-knee wavefolding with gated bias and 1.4 kHz bite.',
    preHpfHz: 250,
    cutoffHz: 4200,
    postPoles: 1,
    preBoostHz: 1400,
    preBoostDb: 4.0,
    asymmetry: 0.22,
    fold: 0.6,
    gate: 0.05,
    cleanBlend: 0.0,
  },
];

// Backward-compatible saved-preset IDs: SILICON and KLONE were folded into the Tweed circuit.
export const OVERDRIVE_LEGACY_ALIASES = Object.freeze({ silicon: 'tube', klone: 'tube' });

// --- Harmonic Warmth (analog tube character; w = warmth / 100, 0..1) -----------------------------
export const WARMTH_EVEN_COEF = 0.45;
export const WARMTH_SHELF_HZ = 240;
export const WARMTH_SHELF_MAX_DB = 6.5;

/** Even-order (2nd-harmonic) term on a unit-range shaper output y. DC is removed at y = 0. */
export function warmthEvenOrder(y, w) {
  if (!w) return 0;
  const raw = (x) => WARMTH_EVEN_COEF * (x * x - 0.35);
  return w * (raw(y) - raw(0));
}

/** Low-mid body shelf gain (dB): 0 dB at w = 0, +6.5 dB at w = 1. */
export function warmthShelfDb(w) {
  return Math.max(0, Math.min(1, Number(w) || 0)) * WARMTH_SHELF_MAX_DB;
}

/** Normalised RBJ peaking biquad coefficients (Q = 1). Exact identity at 0 dB. */
export function warmthPeakingCoefs(dB, f0, sampleRate, Q = 1.0) {
  const A = Math.pow(10, dB / 40);
  const w0 = (2 * Math.PI * f0) / sampleRate;
  const alpha = Math.sin(w0) / (2 * Q);
  const cosW = Math.cos(w0);
  const a0 = 1 + alpha / A;
  return {
    b0: (1 + alpha * A) / a0,
    b1: (-2 * cosW) / a0,
    b2: (1 - alpha * A) / a0,
    a1: (-2 * cosW) / a0,
    a2: (1 - alpha / A) / a0,
  };
}

export const DEFAULT_OVERDRIVE_MODE = 'tube';

/** Resolves a mode id (including legacy silicon/klone aliases) to its circuit; unknown ids fall back to Tweed. */
export function resolveOverdriveMode(modeId) {
  const id = OVERDRIVE_LEGACY_ALIASES[modeId] || modeId;
  return OVERDRIVE_MODES.find((m) => m.id === id) || OVERDRIVE_MODES[0];
}

// --- Waveshaping math (shared by the DSP engine) ---------------------------------------------

// Input-stage gain multiplier per topology. Germanium clamps at a lower threshold (hits the knee earlier).
export const OVERDRIVE_INPUT_TRIM = {
  tube: 1.2,
  octal: 1.0,
  germanium: 1.6,
};

// Dynamic "sag" depth per topology (envelope-driven gain reduction giving the spongy compression feel).
export const OVERDRIVE_SAG = {
  tube: 0.12,
  octal: 0.3,
  germanium: 0.55,
};

/**
 * Transfer curve. With asymmetry = 0 this is exactly tanh(x) (the legacy Silicon curve).
 * With asymmetry > 0 the negative half-wave is clipped earlier/softer than the positive half,
 * generating even-order (2nd) harmonics. Re-normalised so the small-signal slope stays 1.
 */
export function overdriveTransfer(x, asymmetry) {
  if (!asymmetry) return Math.tanh(x);
  if (x >= 0) return Math.tanh(x);
  const k = 1 + asymmetry;
  return Math.tanh(x * k) / k;
}

/**
 * Shared circuit waveshaper (offline PCM + live saturation bank use this exact function).
 * 1. Asymmetric soft clip (overdriveTransfer, 2nd-harmonic bark for Tweed / Fuzz).
 * 2. Wavefold blend (FUZZ): sin fold beyond the unity knee, mixed by mode.fold (0 = off).
 * 3. Gate (FUZZ): soft expander below mode.gate so the tail collapses to silence.
 */
export function overdriveWaveshape(x, mode) {
  let y = overdriveTransfer(x, mode.asymmetry);
  const fold = Number(mode.fold) || 0;
  if (fold > 0) y = (1 - fold) * y + fold * Math.sin(y * (Math.PI / 2) * (1 + 2 * fold));
  const gate = Number(mode.gate) || 0;
  if (gate > 0) {
    const a = Math.abs(y);
    if (a < gate) y *= a / gate;
  }
  return y;
}
