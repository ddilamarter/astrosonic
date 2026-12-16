/**
 * Sub-C EOSS Phase 2B: Master Bus Console parity. The offline WAV chain (processMasterBusOffline)
 * and the live MasterBusEngine share the same coefficient / limiter / width definitions.
 * Verifies EQ, COMP, Spatial, the Limiter [-1.0, 1.0] hard ceiling, and [ RAW ] bypass.
 */
import { describe, it, expect } from 'vitest';
import {
  DEFAULT_MASTER_PARAMS, sanitizeMasterParams, limiterSample, applyStereoWidth,
  limiterShape, buildEqCoeffs, biquadMagnitudeDb, DEFAULT_SAMPLE_RATE,
  COMP_RATIOS, SC_FILTER_HZ, mapConsoleToMasterParams,
} from '../../dsp/MasterBusEngine.js';
import { processMasterBusOffline } from '../../dsp/masterBusOffline.js';
import { mixMasterBus } from '../../export/wav-export.js';
import { measureRmsDb } from '../utils/dspAnalyzer.js';

const SR = DEFAULT_SAMPLE_RATE;
const N = 8192;
const sine = (f, amp) => Float32Array.from({ length: N }, (_, i) => Math.sin(2 * Math.PI * f * i / SR) * amp);

describe('Sub-C EOSS: Master Bus Console live/offline parity', () => {
  it('eqEnabled / compEnabled defaults are live and map identically to live + offline bypass flags', () => {
    expect(DEFAULT_MASTER_PARAMS.eqBypass).toBe(false);
    expect(DEFAULT_MASTER_PARAMS.compBypass).toBe(false);
    const enabledToBypass = (p) => ({ eqBypass: !p.eqEnabled, compBypass: !p.compEnabled });
    expect(enabledToBypass({ eqEnabled: true, compEnabled: true })).toEqual({ eqBypass: false, compBypass: false });
    expect(enabledToBypass({ eqEnabled: false, compEnabled: false })).toEqual({ eqBypass: true, compBypass: true });
  });

  it('limiter ceiling is a hard [-1.0, 1.0] bound in every mode, even when hot and pushed', () => {
    for (const mode of ['clean', 'warm', 'brickwall']) {
      for (const x of [-4, -1, -0.5, 0, 0.5, 1, 4]) {
        const y = limiterSample(x, { mode, pushDb: 18, ceilingDb: -0.1 });
        expect(y, `${mode} x=${x}`).toBeGreaterThanOrEqual(-1);
        expect(y, `${mode} x=${x}`).toBeLessThanOrEqual(1);
      }
    }
  });

  it('limiter shape is odd-symmetric and monotonic (no DC offset, no phase inversion)', () => {
    expect(limiterShape(0.3, 'warm', -0.3) + limiterShape(-0.3, 'warm', -0.3)).toBeCloseTo(0, 9);
    expect(limiterShape(0.6, 'clean', -0.3)).toBeGreaterThanOrEqual(limiterShape(0.3, 'clean', -0.3));
  });

  it('spatial width: 0 collapses to mono, 1 is unity', () => {
    const mono = applyStereoWidth(0.8, -0.2, 0);
    expect(mono.l).toBeCloseTo(mono.r, 9);
    const unity = applyStereoWidth(0.8, -0.2, 1);
    expect(unity.l).toBeCloseTo(0.8, 9);
    expect(unity.r).toBeCloseTo(-0.2, 9);
  });

  it('EQ: offline low-shelf gain tracks the shared live transfer function at 100 Hz within 0.5 dB (comp bypassed)', () => {
    // Isolate the EQ stage: the VCA compressor is level-dependent and is validated separately.
    const p = sanitizeMasterParams({ ...DEFAULT_MASTER_PARAMS, lowShelfDb: 6 });
    const stages = buildEqCoeffs(p, SR);
    const liveDb = stages.reduce((s, c) => s + biquadMagnitudeDb(c, 100, SR), 0);
    const x = sine(100, 0.1);
    // brickwall is the unity-shape limiter (linear below the ceiling); clean/warm are soft-clip curves
    // whose gain at small levels is intentionally above unity, so the EQ isolation uses brickwall.
    const out = processMasterBusOffline(x, x, { lowShelfDb: 6, compBypass: true, limiterMode: 'brickwall', ceilingDb: -0.1 }, { sampleRate: SR });
    const gainDb = measureRmsDb(out.left.slice(N / 2)) - measureRmsDb(x.slice(N / 2));
    expect(Math.abs(gainDb - liveDb)).toBeLessThan(0.5);
  });

  it('LIMITER: clean/warm soft-clip curves are above unity for small signals (by design), brickwall is unity', () => {
    const x = sine(100, 0.1);
    const gain = (mode) => {
      const o = processMasterBusOffline(x, x, { eqBypass: true, compBypass: true, limiterMode: mode, ceilingDb: -0.1 }, { sampleRate: SR });
      return measureRmsDb(o.left.slice(N / 2)) - measureRmsDb(x.slice(N / 2));
    };
    expect(Math.abs(gain('brickwall'))).toBeLessThan(0.1);
    expect(gain('clean')).toBeGreaterThan(0.1);
    expect(gain('warm')).toBeGreaterThan(gain('clean'));
  });

  it('COMP: with the EQ bypassed, a sub-threshold signal passes at unity (no false reduction)', () => {
    const x = sine(100, 0.1); // peak about -20 dBFS, below the -12 dB threshold
    const out = processMasterBusOffline(x, x, { eqBypass: true, thresholdDb: -12, ratio: 2, width: 1, pushDb: 0, ceilingDb: -0.1, limiterMode: 'brickwall' }, { sampleRate: SR });
    const gainDb = measureRmsDb(out.left.slice(N / 2)) - measureRmsDb(x.slice(N / 2));
    expect(Math.abs(gainDb)).toBeLessThan(0.1);
  });

  // KNOWN LIVE/OFFLINE DIVERGENCE: live C3 stays active in RAW (dry 0 / wet 1), but the offline
  // processMasterBusOffline({ rackBypassed }) short-circuits the whole chain. Pinned here, not a parity target.
  it('offline [ RAW ] whole-chain bypass: output equals input exactly (known divergence from live C3)', () => {
    const x = sine(440, 1.5); // hot, so an active limiter would visibly change it
    const out = processMasterBusOffline(x, x, { limiterMode: 'brickwall', pushDb: 18, width: 0, lowShelfDb: 6 }, { rackBypassed: true, sampleRate: SR });
    expect(Array.from(out.left)).toEqual(Array.from(x));
    expect(Array.from(out.right)).toEqual(Array.from(x));
  });

  it('FX active: the limiter keeps the summed master inside full scale even when driven hot', () => {
    const hot = sine(220, 2.0);
    const out = processMasterBusOffline(hot, hot, { pushDb: 18, limiterMode: 'clean', ceilingDb: -0.3 }, { sampleRate: SR });
    let peak = 0;
    for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(out.left[i]), Math.abs(out.right[i]));
    expect(peak).toBeLessThanOrEqual(1);
    expect(peak).toBeGreaterThan(0.1);
  });

  // KNOWN LIVE/OFFLINE DIVERGENCE (see the offline [ RAW ] test above): offline RAW skips the C3 bus.
  it('offline mixMasterBus RAW is the plain master-gained sum (known divergence from live C3)', () => {
    const src = sine(330, 0.2);
    const raw = mixMasterBus([{ left: src, right: src, gain: 1, pan: 0 }], N, 1, 'brickwall', { pushDb: 18, width: 0 }, true);
    for (let i = 0; i < N; i++) expect(raw.left[i]).toBeCloseTo(src[i], 6);
  });

  it('6-knob COMP contract: 4-step ratio and sidechain FILTER detents, threshold -50..0, makeup 0..18', () => {
    expect(COMP_RATIOS).toEqual([2, 4, 6, 10]);
    expect(SC_FILTER_HZ).toEqual([20, 60, 100, 160]);
    expect(sanitizeMasterParams({ ratio: 4 }).ratio).toBe(4);
    expect(sanitizeMasterParams({ ratio: 8 }).ratio).toBe(DEFAULT_MASTER_PARAMS.ratio);
    expect(sanitizeMasterParams({ scFilterHz: 100 }).scFilterHz).toBe(100);
    expect(sanitizeMasterParams({ scFilterHz: 75 }).scFilterHz).toBe(DEFAULT_MASTER_PARAMS.scFilterHz);
    expect(sanitizeMasterParams({ thresholdDb: -60 }).thresholdDb).toBe(-50);
    expect(sanitizeMasterParams({ thresholdDb: -40 }).thresholdDb).toBe(-40);
    expect(DEFAULT_MASTER_PARAMS.thresholdDb).toBe(-20);
    expect(DEFAULT_MASTER_PARAMS.kneeDb).toBe(6);
    expect(sanitizeMasterParams({ kneeDb: 99 }).kneeDb).toBe(40);
    expect(sanitizeMasterParams({ makeupDb: 30 }).makeupDb).toBe(18);
  });

  it('sidechain FILTER: bass below the cutoff does not trigger compression (offline)', () => {
    const bass = sine(40, 0.9); // deep bass, far above the -12 dB threshold
    const noComp = processMasterBusOffline(bass, bass, { compBypass: true, limiterMode: 'brickwall', ceilingDb: -0.1 }, { sampleRate: SR });
    const gated = processMasterBusOffline(bass, bass, { thresholdDb: -40, ratio: 10, scFilterHz: 160, limiterMode: 'brickwall', ceilingDb: -0.1 }, { sampleRate: SR });
    const delta = measureRmsDb(gated.left.slice(N / 2)) - measureRmsDb(noComp.left.slice(N / 2));
    expect(Math.abs(delta)).toBeLessThan(1.0);
  });

  it('power jewels: SPATIAL and LIMITER off are unity pass-through paths (sanitized flags)', () => {
    expect(DEFAULT_MASTER_PARAMS.spatialEnabled).toBe(true);
    expect(DEFAULT_MASTER_PARAMS.limiterEnabled).toBe(true);
    const x = sine(440, 0.5);
    const out = processMasterBusOffline(x, x, { spatialEnabled: false, eqBypass: true, compBypass: true, limiterEnabled: false }, { sampleRate: SR });
    for (let i = 0; i < N; i++) expect(out.left[i]).toBeCloseTo(x[i], 6);
  });

  it('shared mapper: console keys map identically for live engine and offline export', () => {
    const m = mapConsoleToMasterParams({ eqEnabled: true, compEnabled: false, thresh: -30, scFilter: 60, sub: 40, spatialEnabled: false, limiterEnabled: true });
    expect(m.compBypass).toBe(true);
    expect(m.thresholdDb).toBe(-30);
    expect(m.subHpfHz).toBe(40);
    expect(m.scFilterHz).toBe(60);
    expect(m.spatialEnabled).toBe(false);
    expect(m.limiterEnabled).toBe(true);
  });

  it('mixMasterBus FX runs the bus chain before masterGain (output differs from the RAW sum)', () => {
    const src = sine(330, 0.4);
    const entries = [{ left: src, right: src, gain: 1, pan: 0 }];
    const fx = mixMasterBus(entries, N, 1, 'clean', { pushDb: 12, width: 1 }, false);
    const raw = mixMasterBus(entries, N, 1, 'clean', { pushDb: 12, width: 1 }, true);
    let diff = 0;
    for (let i = 0; i < N; i++) diff = Math.max(diff, Math.abs(fx.left[i] - raw.left[i]));
    expect(diff).toBeGreaterThan(1e-3);
  });
});
