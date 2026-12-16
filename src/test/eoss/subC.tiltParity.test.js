/**
 * Sub-C EOSS Phase 2B: Zone C1 track TILT EQ. Live vs offline parity and RAW bypass.
 * Both paths must use the same computeTiltShelfParams / buildTiltCoeffs source of truth.
 */
import { describe, it, expect } from 'vitest';
import { computeTiltShelfParams, buildTiltCoeffs, applyTiltPCM, TILT_MAX_DB } from '../../dsp/trackTilt.js';
import { biquadMagnitudeDb, lowShelfCoeffs, highShelfCoeffs, DEFAULT_SAMPLE_RATE } from '../../dsp/MasterBusEngine.js';
import { SynthEngine } from '../../dsp/synth-engine.js';
import { measureRmsDb } from '../utils/dspAnalyzer.js';

const SR = 44100;
const PCT_POINTS = [-100, 0, 100];

// Magnitude (dB) of the two-shelf cascade at a frequency, evaluated from the shared coefficients.
const tiltResponseDb = (pct, freqHz) =>
  buildTiltCoeffs(pct, SR).reduce((sum, c) => sum + biquadMagnitudeDb(c, freqHz, SR), 0);

// Live shelf gains as written by the real SynthEngine._applyVoiceTilt (no engine construction needed).
const liveTiltGains = (pct, isBypassed = false, c2Idle = true) => {
  const param = () => ({ value: 0, setTargetAtTime(v) { this.value = v; } });
  const voice = { tiltLow: { gain: param() }, tiltHigh: { gain: param() } };
  const mappingModules = c2Idle ? {} : { filter: { enabled: true, cutoff: 2500, mix: 100 } };
  SynthEngine.prototype._applyVoiceTilt.call(
    { audioCtx: { currentTime: 0 } }, voice, { mixer: { tilt: pct }, mappingModules }, { isBypassed }
  );
  return { low: voice.tiltLow.gain.value, high: voice.tiltHigh.gain.value };
};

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

  it('live shelf gains (SynthEngine._applyVoiceTilt) build the exact offline biquads and response', () => {
    for (const pct of [-100, -40, 0, 60, 100]) {
      const live = liveTiltGains(pct);
      const liveCoeffs = [lowShelfCoeffs(350, live.low, SR), highShelfCoeffs(1800, live.high, SR)];
      expect(liveCoeffs, `pct ${pct}`).toEqual(buildTiltCoeffs(pct, SR));
      for (const f of [100, 800, 8000]) {
        const liveDb = liveCoeffs.reduce((sum, c) => sum + biquadMagnitudeDb(c, f, SR), 0);
        expect(liveDb, `pct ${pct} @ ${f} Hz`).toBeCloseTo(tiltResponseDb(pct, f), 9);
      }
    }
  });

  it('live RAW with C2 modules active (rackBypassed) forces both tilt shelves to 0 dB', () => {
    const raw = liveTiltGains(100, true, false);
    expect(Math.abs(raw.low)).toBe(0);
    expect(Math.abs(raw.high)).toBe(0);
  });

  it('live RAW with every C2 module idle keeps the track tilt on both shelves (Option 1)', () => {
    const idle = liveTiltGains(100, true, true);
    const fx = liveTiltGains(100, false, true);
    expect(idle).toEqual(fx);
    expect(Math.abs(idle.high)).toBeGreaterThan(10);
  });
});
