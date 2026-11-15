// Track-level TILT EQ (Zone C1). Pure, hermetic helper shared by the live per-track
// BiquadFilterNode shelves (synth-engine.js) and the offline PCM renderer, so both paths
// use the exact same coefficients.
//   tiltPct -100..+100  ->  tiltDb = (pct / 100) * 11.0  (+/-11 dB max)
//   Low shelf  @ 350 Hz  gain = -tiltDb  (darkens when tilting up)
//   High shelf @ 1800 Hz gain = +tiltDb  (brightens when tilting up)
//   Pivot near 800 Hz (geometric mean of the two shelf corners, ~790 Hz).
import { lowShelfCoeffs, highShelfCoeffs, DEFAULT_SAMPLE_RATE, clamp } from './MasterBusEngine.js';

export const TILT_MAX_DB = 11.0;
export const TILT_LOW_SHELF_HZ = 350;
export const TILT_HIGH_SHELF_HZ = 1800;
export const TILT_PIVOT_HZ = 800;

export function computeTiltShelfParams(tiltPct) {
  const pct = Number.isFinite(Number(tiltPct)) ? Number(tiltPct) : 0;
  const tiltDb = (clamp(pct, -100, 100) / 100) * TILT_MAX_DB;
  return {
    tiltDb,
    lowShelf: { freqHz: TILT_LOW_SHELF_HZ, gainDb: -tiltDb },
    highShelf: { freqHz: TILT_HIGH_SHELF_HZ, gainDb: tiltDb },
  };
}

// Biquad coefficient sets (normalized a0 = 1) for the two complementary tilt shelves.
export function buildTiltCoeffs(tiltPct, sampleRate = DEFAULT_SAMPLE_RATE) {
  const p = computeTiltShelfParams(tiltPct);
  return [
    lowShelfCoeffs(p.lowShelf.freqHz, p.lowShelf.gainDb, sampleRate),
    highShelfCoeffs(p.highShelf.freqHz, p.highShelf.gainDb, sampleRate),
  ];
}

// Offline TILT on a mono PCM buffer (in place). Two direct-form-I biquads in series, using the
// exact coefficients of buildTiltCoeffs. RAW (`bypass`) is a true bypass (buffer untouched).
export function applyTiltPCM(buffer, tiltPct, { bypass = false, sampleRate = DEFAULT_SAMPLE_RATE } = {}) {
  if (bypass || !buffer || !buffer.length) return buffer;
  if (Math.abs(Number(tiltPct) || 0) < 1e-9) return buffer;
  const stages = buildTiltCoeffs(tiltPct, sampleRate);
  for (const c of stages) {
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < buffer.length; i++) {
      const x0 = buffer[i];
      const y0 = c.b0 * x0 + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
      x2 = x1; x1 = x0; y2 = y1; y1 = y0;
      buffer[i] = y0;
    }
  }
  return buffer;
}
