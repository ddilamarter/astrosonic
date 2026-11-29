/**
 * Sub-C EOSS regression guards (3 locked fixes):
 *  (a) 04 REVERB Lab has no in-situ audition bus / window-coupled audition path.
 *  (b) SPECTRAL playhead compensates for output + base latency, safely clamped.
 *  (c) Sound Shaper REVERB target label stays 'WET' and the TARGET row is not clipped.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { computePlayheadRatio, getOutputLatencySec } from '../../ui/spectral-visualizer.js';

const readSrc = (rel) => readFileSync(resolve(process.cwd(), rel), 'utf8');

describe('(a) no window-coupled Reverb Lab audition path', () => {
  it('synth-engine has no createLabAudition / _labAuditions registry', () => {
    const src = readSrc('src/dsp/synth-engine.js');
    expect(src).not.toMatch(/createLabAudition/);
    expect(src).not.toMatch(/_labAuditions/);
  });

  it('ReverbLabView does not start or stop an audition bus on transport or knob changes', () => {
    const src = readSrc('src/components/Modal/ReverbLabView.jsx');
    expect(src).not.toMatch(/createLabAudition|auditionRef|auditionParamsRef|getActiveSynthEngine/);
  });

  it('EOSS probe exposes no labAuditions diagnostics', () => {
    const src = readSrc('src/utils/eossProbe.js');
    expect(src).not.toMatch(/labAuditions/);
  });
});

describe('(b) playhead output/base latency compensation', () => {
  it('sums outputLatency and baseLatency when both are finite', () => {
    expect(getOutputLatencySec({ outputLatency: 0.02, baseLatency: 0.005 })).toBeCloseTo(0.025, 9);
  });

  it('treats undefined, NaN, Infinity and negative latency as zero', () => {
    expect(getOutputLatencySec({})).toBe(0);
    expect(getOutputLatencySec(null)).toBe(0);
    expect(getOutputLatencySec({ outputLatency: NaN, baseLatency: Infinity })).toBe(0);
    expect(getOutputLatencySec({ outputLatency: -0.5, baseLatency: 0.01 })).toBeCloseTo(0.01, 9);
  });

  it('lags the raw clock by the latency so the needle matches speaker output', () => {
    const duration = 4;
    const raw = computePlayheadRatio({ currentTime: 1, playStartTime: 0, duration, audioCtx: {} });
    const comp = computePlayheadRatio({ currentTime: 1, playStartTime: 0, duration, audioCtx: { outputLatency: 0.1, baseLatency: 0.05 } });
    expect(raw).toBeCloseTo(0.25, 9);
    expect(comp).toBeCloseTo(0.2125, 9);
    expect(comp).toBeLessThan(raw);
  });

  it('never goes negative before playback has latency-caught-up', () => {
    const r = computePlayheadRatio({ currentTime: 0.01, playStartTime: 0, duration: 4, audioCtx: { outputLatency: 0.5 } });
    expect(r).toBe(0);
    expect(r).toBeGreaterThanOrEqual(0);
  });

  it('wraps the loop and stays within [0, 1] for non-finite or zero duration', () => {
    expect(computePlayheadRatio({ currentTime: 5, playStartTime: 0, duration: 4, audioCtx: {} })).toBeCloseTo(0.25, 9);
    expect(computePlayheadRatio({ currentTime: NaN, playStartTime: 0, duration: 4, audioCtx: {} })).toBe(0);
    expect(computePlayheadRatio({ currentTime: 2, playStartTime: 0, duration: 0, audioCtx: {} })).toBe(0);
  });

  it('spectral visualizer routes the playhead through the compensated helper', () => {
    const src = readSrc('src/ui/spectral-visualizer.js');
    expect(src).toMatch(/computePlayheadRatio\(\{/);
    expect(src).not.toMatch(/const rawElapsed = synth\.audioCtx\.currentTime - synth\.playStartTime;\s*const elapsed/);
  });
});

describe('(c) Sound Shaper REVERB target label and layout', () => {
  it('REVERB_TARGET_LABEL.wet stays WET (no regression to raw or circled variants)', () => {
    const src = readSrc('src/components/Deck/ShaperSplit.jsx');
    expect(src).toMatch(/const REVERB_TARGET_LABEL = Object\.freeze\(\{ wet: 'WET', size: 'SIZE', diffusion: 'DIFF', highDamp: 'DAMP' \}\);/);
  });

  it('TARGET row keeps inset padding so the pill border and header are not clipped', () => {
    const src = readSrc('src/components/Deck/ShaperSplit.jsx');
    expect(src).toMatch(/data-slot="c2-shaper-target-row"/);
    expect(src).toMatch(/gap-3 px-1 py-0\.5/);
    expect(src).not.toMatch(/gap-3 pl-px /);
  });
});
