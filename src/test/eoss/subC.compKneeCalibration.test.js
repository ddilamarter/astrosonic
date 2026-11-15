/**
 * Sub-C EOSS: Master COMP calibration. Threshold -50..0 (default -20), 6 dB soft knee.
 * Verifies the shared static curve used by offline export and live engine, and that
 * pulling THRESHOLD down produces real gain reduction on typical -24..-12 dBFS material.
 */
import { describe, it, expect } from 'vitest';
import { DEFAULT_MASTER_PARAMS, computeCompressorGainReductionDb, sanitizeMasterParams, mapConsoleToMasterParams } from '../../dsp/MasterBusEngine.js';
import { processMasterBusOffline } from '../../dsp/masterBusOffline.js';
import { measureRmsDb } from '../utils/dspAnalyzer.js';

const SR = 48000;
const N = 8192;
const sine = (f, amp) => Float32Array.from({ length: N }, (_, i) => Math.sin(2 * Math.PI * f * i / SR) * amp);

describe('Sub-C EOSS: Master COMP threshold / knee calibration', () => {
  it('defaults to THRESHOLD -20 dB with a 6 dB knee, range -50..0', () => {
    expect(DEFAULT_MASTER_PARAMS.thresholdDb).toBe(-20);
    expect(DEFAULT_MASTER_PARAMS.kneeDb).toBe(6);
    expect(sanitizeMasterParams({ thresholdDb: 5 }).thresholdDb).toBe(0);
    expect(sanitizeMasterParams({ thresholdDb: -99 }).thresholdDb).toBe(-50);
    expect(mapConsoleToMasterParams({ thresh: -40 }).thresholdDb).toBe(-40);
  });

  it('hard-knee region: no reduction below threshold, linear ratio slope above it', () => {
    const cfg = { thresholdDb: -18, ratio: 4, kneeDb: 0 };
    expect(computeCompressorGainReductionDb(-24, cfg)).toBe(0);
    expect(computeCompressorGainReductionDb(-12, cfg)).toBeCloseTo(-6 * (1 - 1 / 4), 9);
  });

  it('soft 3 dB knee: reduction ramps in smoothly around the threshold (no step at -18)', () => {
    const cfg = { thresholdDb: -18, ratio: 4, kneeDb: 3 };
    const grAt = (x) => computeCompressorGainReductionDb(x, cfg);
    expect(grAt(-21)).toBe(0);
    expect(grAt(-15)).toBeLessThan(0);
    expect(grAt(-19.5)).toBeGreaterThan(grAt(-17.5));
    // Continuity: the knee meets the hard-knee slope at the top edge of the knee.
    expect(grAt(-16.5)).toBeCloseTo(computeCompressorGainReductionDb(-16.5, { ...cfg, kneeDb: 0 }), 6);
  });

  it('typical -24..-12 dBFS material compresses at a lowered threshold and restores with MAKEUP', () => {
    const x = sine(1000, 0.25); // about -12 dBFS peak
    const quiet = processMasterBusOffline(x, x, { compBypass: false, thresholdDb: -18, ratio: 4, makeupDb: 0, limiterMode: 'brickwall', ceilingDb: -0.1, eqBypass: true, spatialEnabled: false, limiterEnabled: true }, { sampleRate: SR });
    const pulled = processMasterBusOffline(x, x, { compBypass: false, thresholdDb: -40, ratio: 4, makeupDb: 0, limiterMode: 'brickwall', ceilingDb: -0.1, eqBypass: true, spatialEnabled: false, limiterEnabled: true }, { sampleRate: SR });
    const madeUp = processMasterBusOffline(x, x, { compBypass: false, thresholdDb: -40, ratio: 4, makeupDb: 12, limiterMode: 'brickwall', ceilingDb: -0.1, eqBypass: true, spatialEnabled: false, limiterEnabled: true }, { sampleRate: SR });
    const rms = (o) => measureRmsDb(o.left.slice(N / 2));
    // Lowering THRESHOLD must visibly reduce level (gain reduction is real, not a no-op).
    expect(rms(quiet) - rms(pulled)).toBeGreaterThan(2);
    // MAKEUP restores output level after compression.
    expect(rms(madeUp)).toBeGreaterThan(rms(pulled) + 8);
  });
});
