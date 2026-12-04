/**
 * Sub-C EOSS: FREE WAVE phrase sync (Pitch). Default OFF keeps the unbounded elapsed sweep;
 * ON evaluates the sweep on the phrase-wrapped clock. Shared by audio and the UI ghost loop.
 */
import { describe, it, expect } from 'vitest';
import { shaperTimeSec, evaluateSoundShaper, freeWavePhraseCycleSec, getFreeWavePhraseLabel } from '../../dsp/soundShaperEngine.js';
import { createSoundShaper } from '../../store/useAppStore.js';

const FREE = (over = {}) => ({ ...createSoundShaper(), enabled: true, preset: 'free', rate: 0.0, depth: 1, ...over });
const CLOCK = { isPlaying: true, timeSec: 1.5, elapsedSec: 9.25 };

describe('Sub-C EOSS FREE WAVE phrase sync', () => {
  it('defaults phraseSync to false so existing FREE WAVE behavior is unchanged', () => {
    expect(createSoundShaper().phraseSync).toBe(false);
  });

  it('OFF reads the unbounded elapsedSec clock', () => {
    expect(shaperTimeSec(FREE(), CLOCK)).toBe(9.25);
  });

  it('ON reads the phrase-wrapped timeSec clock', () => {
    expect(shaperTimeSec(FREE({ phraseSync: true }), CLOCK)).toBe(1.5);
  });

  it('ON at the slowest step (rate 0 / SLOWER) spans exactly 1 full cycle per phrase (cycle = phraseSec)', () => {
    const P = 2.0;
    expect(freeWavePhraseCycleSec(0, P)).toBeCloseTo(P, 12);
    const on = FREE({ phraseSync: true, rate: 0 });
    const quarter = evaluateSoundShaper(on, P / 4, 120, { phraseSec: P }).mod;
    expect(quarter).toBeCloseTo(1, 9);
    const wrapped = evaluateSoundShaper(on, P * 0.3, 120, { phraseSec: P }).mod;
    const nextPhrase = evaluateSoundShaper(on, P * 0.3 + P, 120, { phraseSec: P }).mod;
    expect(wrapped).toBeCloseTo(nextPhrase, 9);
  });

  it('ON higher rate steps subdivide the phrase: 2x / 4x / 8x / 16x / 32x cycles per phrase', () => {
    const P = 2.0;
    const expected = [1, 2, 4, 8, 16, 32];
    const rates = [0, 0.2, 0.4, 0.6, 0.8, 1];
    rates.forEach((rate, i) => {
      expect(freeWavePhraseCycleSec(rate, P)).toBeCloseTo(P / expected[i], 12);
      const cycle = P / expected[i];
      const atPeak = evaluateSoundShaper(FREE({ phraseSync: true, rate }), cycle / 4, 120, { phraseSec: P }).mod;
      expect(atPeak).toBeCloseTo(1, 9);
    });
    expect(getFreeWavePhraseLabel(0)).toBe('1x / PHRASE');
    expect(getFreeWavePhraseLabel(1)).toBe('32x / PHRASE');
  });

  it('OFF ignores phraseSec and keeps the unbounded free-running bar cycle (4 BARS at 120 BPM = 8 s)', () => {
    const bpm = 120;
    const off = evaluateSoundShaper(FREE({ rate: 0 }), CLOCK.elapsedSec, bpm, { phraseSec: 2.0 }).mod;
    expect(off).toBeCloseTo(Math.sin((2 * Math.PI * 9.25) / 8), 9);
  });

  it('ON without a phrase length falls back to the free-running bar cycle (no divide-by-zero)', () => {
    const bpm = 120;
    const fallback = evaluateSoundShaper(FREE({ phraseSync: true, rate: 0 }), 1.5, bpm).mod;
    expect(fallback).toBeCloseTo(Math.sin((2 * Math.PI * 1.5) / 8), 9);
  });

  it('non-FREE presets ignore phraseSync and keep the phrase-wrapped clock', () => {
    expect(shaperTimeSec({ ...FREE({ phraseSync: true }), preset: '4/4' }, CLOCK)).toBe(1.5);
  });
});
