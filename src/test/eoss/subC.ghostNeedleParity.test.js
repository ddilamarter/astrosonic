/**
 * Sub-C EOSS: ghost needle normalization parity.
 * Each ghost needle's [0,1] position must use the same scale (linear / log) and bounds as its UI slider thumb.
 */
import { describe, it, expect } from 'vitest';
import {
  computePitchVocalGlide, computeOverdriveGritPulse, computeDensityRatchetPulse,
  computeFilterVocalWah, vocalBandNorm, VOCAL_BAND_MIN_HZ, computePanSpatialOrbit,
} from '../../dsp/soundShaperEngine.js';
import { GHOST_FADER_KEYS, GHOST_NEEDLE_COUNT, GHOST_EVALUATORS } from '../../components/Deck/VolcaShaperSplit.jsx';

const BPM = 120;
const NO_SHAPER = null; // evaluateSoundShaper(null) => mod 0: the ghost sits on the base slider value

// Linear slider thumb position over [min, max].
const linearPos = (v, min, max) => (v - min) / (max - min);
// 05 FILTER corridor thumb position: log scale over the 65 Hz - 5 kHz track (FilterDrawerView hzToPos).
const corridorPos = (hz) => Math.log(hz / 65) / Math.log(5000 / 65);

describe('Sub-C EOSS ghost needle normalization parity', () => {
  it('02 PITCH Glide ghost uses the linear 0-200 ms slider range', () => {
    const at = (ms) => computePitchVocalGlide(0.5, ms, NO_SHAPER, 0, BPM).needle1Norm;
    expect(at(0)).toBeCloseTo(linearPos(0, 0, 200), 6);
    expect(at(100)).toBeCloseTo(linearPos(100, 0, 200), 6);
    expect(at(200)).toBeCloseTo(1, 6);
  });

  it('06 OVERDRIVE Tone ghost uses the linear 300-2500 Hz slider range and clamps to [0, 1]', () => {
    const at = (hz) => computeOverdriveGritPulse(0.5, hz, NO_SHAPER, 0, BPM).needle2Norm;
    expect(at(300)).toBeCloseTo(0, 6);
    expect(at(1400)).toBeCloseTo(linearPos(1400, 300, 2500), 6);
    expect(at(2500)).toBeCloseTo(1, 6);
    expect(at(100)).toBe(0);
    expect(at(3000)).toBe(1);
  });

  it('09 RHYTHM Gate ghost uses the linear 10-95% slider range and clamps to [0, 1]', () => {
    const at = (pct) => computeDensityRatchetPulse(0.5, pct / 100, NO_SHAPER, 0, BPM).needle2Norm;
    expect(at(10)).toBeCloseTo(0, 6);
    expect(at(52.5)).toBeCloseTo(linearPos(52.5, 10, 95), 6);
    expect(at(95)).toBeCloseTo(1, 6);
    expect(at(0)).toBe(0);
    expect(at(100)).toBe(1);
  });

  it('05 FILTER LOW ghost tracks the corridor thumb on the 65 Hz - 4800 Hz log range', () => {
    const at = (hz) => computeFilterVocalWah(hz, 5000, 1.5, { enabled: false }, 0, BPM).needleNorm;
    const mid = Math.sqrt(VOCAL_BAND_MIN_HZ * 4800); // log midpoint of the LOW range
    expect(at(65)).toBeCloseTo(corridorPos(65), 6);
    expect(at(mid)).toBeCloseTo(corridorPos(mid), 6);
    expect(at(4800)).toBeCloseTo(corridorPos(4800), 6);
    expect(at(4800)).toBeCloseTo(vocalBandNorm(4800), 6);
    expect(at(4800)).toBeLessThan(1); // the corridor track extends to 5 kHz
    expect(at(9000)).toBeCloseTo(corridorPos(4800), 6); // LOW ceiling clamp
  });

  it('08 PAN pins 1 active ghost needle inside ORBIT CORRIDOR (panLeft..panRight) when shaper.enabled', () => {
    expect(GHOST_NEEDLE_COUNT.pan).toBe(1);
    expect(GHOST_FADER_KEYS.pan).toEqual(['panLeft', 'panRight']);
    const shaper = { enabled: true, preset: '4/4', stepDiv: '1/4', steps: [1, 0, 1, 0, 1, 0, 1, 0], contour: 'pluck', rate: 0.35, depth: 0.65 };
    const corridors = [[-50, 50], [-80, 20], [10, 90]];
    for (const [panLeft, panRight] of corridors) {
      for (let t = 0; t < 8; t += 0.37) {
        const { needleNorm } = GHOST_EVALUATORS.pan(panLeft, panRight, shaper, t, BPM);
        expect(needleNorm).toBeGreaterThanOrEqual(0);
        expect(needleNorm).toBeLessThanOrEqual(1);
        const panPct = needleNorm * 200 - 100; // invert (pct + 100) / 200
        expect(panPct).toBeGreaterThanOrEqual(panLeft - 1e-6);
        expect(panPct).toBeLessThanOrEqual(panRight + 1e-6);
      }
    }
    const orbit = computePanSpatialOrbit(0, 0.5, shaper, 0.3, BPM);
    expect(orbit.needleNorm).toBeCloseTo((orbit.targetOffset * 100 + 100) / 200, 6);
  });
});
