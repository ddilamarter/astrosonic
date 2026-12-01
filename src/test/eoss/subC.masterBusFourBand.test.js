/**
 * Sub-C EOSS: Master Bus 4-band wide-Q EQ contract. Four fixed-Q peaking bells with continuous
 * frequency and +/-6 dB gain. The shared computeEqResponseCurve must equal the coefficient sum used by DSP.
 */
import { describe, it, expect } from 'vitest';
import {
  buildEqCoeffs, computeEqResponseCurve, biquadMagnitudeDb, clampBandHz, EQ_HZ_RANGE, EQ_Q,
  EQ_GAIN_MAX_DB, DEFAULT_SAMPLE_RATE, mapConsoleToMasterParams,
} from '../../dsp/MasterBusEngine.js';

const SR = DEFAULT_SAMPLE_RATE;

describe('Sub-C EOSS: Master Bus 4-band wide-Q EQ', () => {
  it('builds Sub HPF plus four peaking bells with one shared fixed Q', () => {
    const stages = buildEqCoeffs({}, SR);
    expect(stages).toHaveLength(5);
    expect(EQ_Q).toBeCloseTo(0.8, 6);
    expect(EQ_GAIN_MAX_DB).toBe(6);
  });

  it('four flat bells (all gains 0) are unity at every frequency; only the Sub HPF shapes the bottom', () => {
    const stages = buildEqCoeffs({}, SR);
    const bells = stages.slice(1);
    for (const hz of [120, 500, 2000, 8000, 16000]) {
      for (const c of bells) expect(Math.abs(biquadMagnitudeDb(c, hz, SR))).toBeLessThan(0.05);
    }
    // Sub HPF default 20 Hz: the audible band above 200 Hz is untouched by the HPF.
    expect(Math.abs(biquadMagnitudeDb(stages[0], 1000, SR))).toBeLessThan(0.05);
  });

  it('a +6 dB LOW bell lifts its own centre frequency and leaves the top band flat', () => {
    const params = { lowShelfDb: 6, lowHz: 120 };
    const atCentre = computeEqResponseCurve(params, [120], SR)[0];
    const far = computeEqResponseCurve(params, [12000], SR)[0];
    expect(atCentre).toBeGreaterThan(5);
    expect(Math.abs(far)).toBeLessThan(0.1);
  });

  it('bell centre follows the continuous frequency (moving HIGH node relocates its peak)', () => {
    const a = computeEqResponseCurve({ airShelfDb: 6, airHz: 4000 }, [4000], SR)[0];
    const b = computeEqResponseCurve({ airShelfDb: 6, airHz: 12000 }, [4000], SR)[0];
    expect(a).toBeGreaterThan(b);
  });

  it('clamps each band frequency to its own range and gains to +/-6 dB', () => {
    expect(clampBandHz(5, EQ_HZ_RANGE.low)).toBe(EQ_HZ_RANGE.low.min);
    expect(clampBandHz(99999, EQ_HZ_RANGE.air)).toBe(EQ_HZ_RANGE.air.max);
    expect(clampBandHz(NaN, EQ_HZ_RANGE.midHigh)).toBe(EQ_HZ_RANGE.midHigh.def);
    const stages = buildEqCoeffs({ lowShelfDb: 99 }, SR);
    expect(biquadMagnitudeDb(stages[1], EQ_HZ_RANGE.low.def, SR)).toBeLessThan(EQ_GAIN_MAX_DB + 0.1);
  });

  it('maps console node keys (lowHz / lowMid / airHz) through the shared mapper', () => {
    const m = mapConsoleToMasterParams({ low: 1, lowMid: 3, mid: 0, air: -2, lowHz: 90, airHz: 9000 });
    expect(m.lowHz).toBe(90);
    expect(m.midLowDb).toBe(3);
    expect(m.airHz).toBe(9000);
    expect(m.airShelfDb).toBe(-2);
  });
});
