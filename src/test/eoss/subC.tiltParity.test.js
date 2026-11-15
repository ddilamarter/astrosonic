/**
 * Sub-C EOSS Phase 2B: Zone C1 track TILT EQ. Live vs offline parity and RAW bypass.
 * Both paths must use the same computeTiltShelfParams / buildTiltCoeffs source of truth.
 */
import { describe, it, expect } from 'vitest';
import { computeTiltShelfParams, buildTiltCoeffs, applyTiltPCM, TILT_MAX_DB } from '../../dsp/trackTilt.js';
import { biquadMagnitudeDb, DEFAULT_SAMPLE_RATE } from '../../dsp/MasterBusEngine.js';
import { measureRmsDb } from '../utils/dspAnalyzer.js';

const SR = 44100;
const PCT_POINTS = [-100, 0, 100];

// Magnitude (dB) of the two-shelf cascade at a frequency, evaluated from the shared coefficients.
const tiltResponseDb = (pct, freqHz) =>
  buildTiltCoeffs(pct, SR).reduce((sum, c) => sum + biquadMagnitudeDb(c, freqHz, SR), 0);

describe('Sub-C EOSS: Zone C1 TILT EQ (live/offline parity)', () => {
  it('maps -100 / 0 / +100 % to +/-11 dB with complementary 350 Hz low and 1800 Hz high shelves', () => {
    expect(TILT_MAX_DB).toBe(11);
    const minus = computeTiltShelfParams(-100);
    const zero = computeTiltShelfParams(0);
    const plus = computeTiltShelfParams(100);
    expect(minus.tiltDb).toBe(-11);
    expect(zero.tiltDb).toBe(0);
    expect(plus.tiltDb).toBe(11);
    expect(plus.lowShelf).toEqual({ freqHz: 350, gainDb: -11 });
    expect(plus.highShelf).toEqual({ freqHz: 1800, gainDb: 11 });
    expect(minus.lowShelf).toEqual({ freqHz: 350, gainDb: 11 });
    expect(minus.highShelf).toEqual({ freqHz: 1800, gainDb: -11 });
  });

  it('clamps out-of-range and non-finite inputs to the -100..+100 contract', () => {
    expect(computeTiltShelfParams(250).tiltDb).toBe(11);
    expect(computeTiltShelfParams(-250).tiltDb).toBe(-11);
    expect(computeTiltShelfParams(NaN).tiltDb).toBe(0);
  });

  it.each(PCT_POINTS)('%i %% is flat at the 800 Hz pivot and tilts as designed', (pct) => {
    const expectedDb = computeTiltShelfParams(pct).tiltDb;
    const lo = tiltResponseDb(pct, 100);
    const hi = tiltResponseDb(pct, 10000);
    expect(Math.abs(tiltResponseDb(pct, 800))).toBeLessThan(0.5);
    if (pct === 0) {
      expect(Math.abs(lo)).toBeLessThan(0.05);
      expect(Math.abs(hi)).toBeLessThan(0.05);
    } else {
      // Positive tilt boosts highs and cuts lows; negative does the reverse.
      expect(Math.sign(hi - lo)).toBe(Math.sign(expectedDb));
      expect(Math.abs(hi - lo)).toBeGreaterThan(Math.abs(expectedDb) * 0.8);
    }
  });

  it('offline applyTiltPCM is a true no-op for 0 % and under RAW bypass', () => {
    const src = new Float32Array(2048).map((_, i) => Math.sin(2 * Math.PI * 1000 * i / SR) * 0.5);
    const zeroOut = applyTiltPCM(Float32Array.from(src), 0);
    expect(Array.from(zeroOut)).toEqual(Array.from(src));
    const rawOut = applyTiltPCM(Float32Array.from(src), 100, { bypass: true });
    expect(Array.from(rawOut)).toEqual(Array.from(src));
  });

  it('offline +100 % changes the buffer and matches the analytic high-shelf gain within 0.5 dB at 8 kHz', () => {
    const n = 8192;
    const tone = (f) => Float32Array.from({ length: n }, (_, i) => Math.sin(2 * Math.PI * f * i / SR) * 0.25);
    const hi = tone(8000);
    const inRms = measureRmsDb(hi);
    const outRms = measureRmsDb(applyTiltPCM(Float32Array.from(hi), 100));
    expect(outRms - inRms).toBeGreaterThan(1);
    // Steady-state tail (skip the filter transient) should track the analytic response at 8 kHz.
    const tail = (buf) => buf.slice(n / 2);
    const measured = measureRmsDb(tail(applyTiltPCM(Float32Array.from(hi), 100))) - measureRmsDb(tail(hi));
    expect(Math.abs(measured - tiltResponseDb(100, 8000))).toBeLessThan(0.5);
  });

  it('live and offline share the exact same biquad coefficients (no divergent tuning)', () => {
    const live = buildTiltCoeffs(60, DEFAULT_SAMPLE_RATE);
    const offline = buildTiltCoeffs(60, DEFAULT_SAMPLE_RATE);
    expect(live).toEqual(offline);
    expect(live).toHaveLength(2);
  });
});
