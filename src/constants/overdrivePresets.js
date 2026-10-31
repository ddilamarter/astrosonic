export const OVERDRIVE_MODES = [
  {
    id: 'silicon',
    name: 'Silicon (Classic Clean Crunch)',
    badge: 'SILI',
    description: 'Symmetrical hard-knee clipping. Bright, modern bite with high dynamic punch (Current Default).',
    cutoffHz: 16000,
    preBoostHz: 0,
    preBoostDb: 0,
    asymmetry: 0.0,
    cleanBlend: 0.0,
  },
  {
    id: 'tube',
    name: 'Tube (Warm Triode Saturation)',
    badge: 'TUBE',
    description: 'Asymmetric soft-knee clipping with rich 2nd-order harmonics and gentle top-end rounding.',
    cutoffHz: 8000,
    preBoostHz: 0,
    preBoostDb: 0,
    asymmetry: 0.18,
    cleanBlend: 0.0,
  },
  {
    id: 'klone',
    name: 'Klone (Transparent Mid-Focused)',
    badge: 'KLON',
    description: 'Active 900Hz mid-hump pre-emphasis with parallel clean blend for articulate transient clarity.',
    cutoffHz: 12000,
    preBoostHz: 900,
    preBoostDb: 4.5,
    asymmetry: 0.05,
    cleanBlend: 0.35,
  },
  {
    id: 'germanium',
    name: 'Germanium (Vintage Spongy Sag)',
    badge: 'GERM',
    description: 'Low-threshold soft-knee clamp with dark 4kHz HF rolloff and velvety dynamic compression.',
    cutoffHz: 4200,
    preBoostHz: 250,
    preBoostDb: 2.0,
    asymmetry: 0.22,
    cleanBlend: 0.0,
  },
];

export const DEFAULT_OVERDRIVE_MODE = 'silicon';

export function resolveOverdriveMode(modeId) {
  return OVERDRIVE_MODES.find((m) => m.id === modeId) || OVERDRIVE_MODES[0];
}

// --- Waveshaping math (shared by the DSP engine) ---------------------------------------------

// Input-stage gain multiplier per topology. Germanium clamps at a lower threshold (hits the knee earlier).
export const OVERDRIVE_INPUT_TRIM = {
  silicon: 1.0,
  tube: 1.0,
  klone: 1.0,
  germanium: 1.6,
};

// Dynamic "sag" depth per topology (envelope-driven gain reduction giving the spongy compression feel).
export const OVERDRIVE_SAG = {
  silicon: 0,
  tube: 0.12,
  klone: 0,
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
