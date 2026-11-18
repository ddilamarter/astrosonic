/**
 * Sub-C EOSS: 06 OVERDRIVE Mid Focus (tone) is a static EQ control; GRIT PULSE sweeps DRIVE CORRIDOR only.
 */
import { describe, it, expect } from 'vitest';
import { computeOverdriveGritPulse } from '../../dsp/soundShaperEngine.js';

const SHAPER = (over = {}) => ({ enabled: true, preset: '4/4', stepDiv: '1/4', steps: [1, 1, 1, 1, 1, 1, 1, 1], contour: 'swell', rate: 0.5, depth: 1, ...over });
const PHRASE = Array.from({ length: 40 }, (_, k) => k * 0.173);

describe('Sub-C EOSS 06 OVERDRIVE static Mid Focus tone', () => {
  it('targetTone stays locked to baseTone across a full shaper phrase', () => {
    for (const base of [300, 800, 2500]) {
      for (const t of PHRASE) {
        expect(computeOverdriveGritPulse(0.15, base, SHAPER(), t, 120).targetTone).toBe(base);
      }
    }
  });

  it('targetTone clamps the static base to [200, 8000] Hz', () => {
    expect(computeOverdriveGritPulse(0.15, 50, SHAPER(), 0.4, 120).targetTone).toBe(200);
    expect(computeOverdriveGritPulse(0.15, 20000, SHAPER(), 0.4, 120).targetTone).toBe(8000);
  });

  it('DRIVE CORRIDOR still pulses between driveMin and driveMax while tone is static', () => {
    const drives = PHRASE.map((t) => computeOverdriveGritPulse(0.15, 800, SHAPER(), t, 120).targetDrive);
    for (const d of drives) {
      expect(d).toBeGreaterThanOrEqual(0.15 - 1e-9);
      expect(d).toBeLessThanOrEqual(0.85 + 1e-9);
    }
    expect(Math.max(...drives) - Math.min(...drives)).toBeGreaterThan(0.01);
  });
});
