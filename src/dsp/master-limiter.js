/**
 * Event Horizon Ceiling: shared master-bus ceiling math.
 * Used by the live WaveShaperNode (curve) and the offline WAV summing (per-sample), so both
 * paths shape the signal identically.
 *   clean     : transparent below a -3 dBFS ceiling, hard clamp at the ceiling
 *   warm      : tanh saturation (smooth, always below full scale)
 *   brickwall : hard clamp at -0.1 dBFS
 */
export const LIMITER_MODES = Object.freeze(['clean', 'warm', 'brickwall']);
export const DEFAULT_LIMITER_MODE = 'warm';

const CLEAN_CEILING = Math.pow(10, -3 / 20);
const BRICKWALL_CEILING = Math.pow(10, -0.1 / 20);

export const normalizeLimiterMode = (mode) => (LIMITER_MODES.includes(mode) ? mode : DEFAULT_LIMITER_MODE);

export function applyMasterCeiling(x, mode) {
  switch (normalizeLimiterMode(mode)) {
    case 'clean':
      return Math.max(-CLEAN_CEILING, Math.min(CLEAN_CEILING, x));
    case 'brickwall':
      return Math.max(-BRICKWALL_CEILING, Math.min(BRICKWALL_CEILING, x));
    default:
      return Math.tanh(x);
  }
}

/** WaveShaperNode transfer curve (odd length so 0 maps to exactly 0). */
export function makeLimiterCurve(mode, length = 2049) {
  const curve = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const x = (i / (length - 1)) * 2 - 1;
    curve[i] = applyMasterCeiling(x, mode);
  }
  return curve;
}
