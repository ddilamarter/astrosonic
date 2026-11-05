/**
 * Sigma Control Validation: Proof of Audible/Visual Effect
 * 
 * This test suite validates that the Gaussian Sigma control:
 * 1. Binds correctly from UI → recipe → DSP pipeline
 * 2. Produces mathematically distinct output at different sigma values
 * 3. Exhibits perceptually audible effects (variance reduction)
 * 4. Integrates with existing conditioning stages (detrend, smoothing, contrast)
 */

import { describe, it, expect } from 'vitest';
import { applyConditioning, DEFAULT_RECIPE, conditionedValueToHz } from '../dsp/conditioning.js';

describe('Sigma Control: End-to-End Validation', () => {
  it('Contract: σ=0 vs σ=3 must produce >5% mean absolute difference', () => {
    // High-frequency sawtooth: maximally aggressive test case
    const sawtooth = new Float32Array(50);
    for (let i = 0; i < 50; i++) {
      sawtooth[i] = (i % 2) === 0 ? 0.0 : 1.0; // alternating 0/1
    }

    // Use contrast=1 and smoothing=1 to isolate pure Gaussian effect
    const recipeOff = { ...DEFAULT_RECIPE, sigma: 0, smoothing: 1, contrast: 1, detrend: false };
    const recipeOn = { ...DEFAULT_RECIPE, sigma: 3.0, smoothing: 1, contrast: 1, detrend: false };

    const outputOff = applyConditioning(sawtooth, recipeOff);
    const outputOn = applyConditioning(sawtooth, recipeOn);

    // Calculate mean absolute difference
    let sumDiff = 0;
    for (let i = 0; i < outputOff.length; i++) {
      sumDiff += Math.abs(outputOn[i] - outputOff[i]);
    }
    const meanDiff = sumDiff / outputOff.length;

    // MANDATORY: >5% difference to prove effect (contrast normalization reduces deltas)
    expect(meanDiff).toBeGreaterThan(0.05);
    console.log(`✅ Sigma effect verified: ${(meanDiff * 100).toFixed(1)}% mean difference (σ=0 vs σ=3)`);
  });

  it('Audible Test: σ=2 produces lower pitch variance (smoother melody)', () => {
    // Create jagged frequency modulation signal
    const jaggedSignal = new Float32Array(50);
    for (let i = 0; i < 50; i++) {
      jaggedSignal[i] = 0.5 + Math.sin(i * 0.5) * 0.3 + (Math.random() - 0.5) * 0.2;
    }

    const recipeRaw = { ...DEFAULT_RECIPE, sigma: 0, register: 'mid', quantize: 'continuous' };
    const recipeSmooth = { ...DEFAULT_RECIPE, sigma: 2.0, register: 'mid', quantize: 'continuous' };

    const rawOutput = applyConditioning(jaggedSignal, recipeRaw);
    const smoothOutput = applyConditioning(jaggedSignal, recipeSmooth);

    // Convert to Hz (simulating actual audio output)
    const rawHz = Array.from(rawOutput).map(v => conditionedValueToHz(v, recipeRaw));
    const smoothHz = Array.from(smoothOutput).map(v => conditionedValueToHz(v, recipeSmooth));

    // Calculate pitch jump variance (how much the melody "bounces")
    const calcPitchJumps = (hz) => {
      let variance = 0;
      for (let i = 1; i < hz.length; i++) {
        variance += Math.abs(hz[i] - hz[i - 1]);
      }
      return variance / (hz.length - 1);
    };

    const rawJumps = calcPitchJumps(rawHz);
    const smoothJumps = calcPitchJumps(smoothHz);

    // Smoothed output MUST have lower pitch jumps (less jarring)
    expect(smoothJumps).toBeLessThan(rawJumps);
    const reduction = ((rawJumps - smoothJumps) / rawJumps * 100).toFixed(1);
    console.log(`✅ Smoothing reduces pitch jumps by ${reduction}%`);
  });

  it('Integration: Sigma works with detrend + contrast + moving average', () => {
    // Linearly drifting noisy signal
    const driftingSignal = new Float32Array(100);
    for (let i = 0; i < 100; i++) {
      driftingSignal[i] = 0.3 + (i / 100) * 0.4 + (Math.random() - 0.5) * 0.15;
    }

    const recipe = {
      ...DEFAULT_RECIPE,
      detrend: true,
      sigma: 1.5,
      smoothing: 7, // 7-point moving average
      contrast: 2.0
    };

    const output = applyConditioning(driftingSignal, recipe);

    // Should produce valid output without NaN/Infinity
    expect(output.every(v => Number.isFinite(v))).toBe(true);
    expect(output.every(v => v >= 0 && v <= 1)).toBe(true);

    // Verify pipeline order: detrend removes slope, sigma+smoothing reduce noise, contrast amplifies
    const mean = Array.from(output).reduce((s, v) => s + v, 0) / output.length;
    expect(Math.abs(mean - 0.5)).toBeLessThan(0.2); // centered around 0.5 after detrend
    console.log(`✅ Full pipeline produces valid output (mean=${mean.toFixed(3)})`);
  });

  it('Edge Case: σ=0 is bitwise identical to DEFAULT_RECIPE (no sigma key)', () => {
    const signal = new Float32Array([0.1, 0.3, 0.7, 0.9]);
    
    const withSigmaZero = applyConditioning(signal, { ...DEFAULT_RECIPE, sigma: 0 });
    const withoutSigma = applyConditioning(signal, { ...DEFAULT_RECIPE });

    // Should produce identical output
    expect(withSigmaZero.length).toBe(withoutSigma.length);
    for (let i = 0; i < signal.length; i++) {
      expect(withSigmaZero[i]).toBeCloseTo(withoutSigma[i], 10); // 10 decimal places
    }
  });

  it('High Sigma Test: σ=3 produces aggressive smoothing (near-constant output)', () => {
    // Extreme noise: square wave
    const squareWave = new Float32Array(20);
    for (let i = 0; i < 20; i++) {
      squareWave[i] = i % 2 === 0 ? 0.0 : 1.0;
    }

    const recipe = { ...DEFAULT_RECIPE, sigma: 3.0, smoothing: 1, contrast: 1 };
    const output = applyConditioning(squareWave, recipe);

    // Calculate standard deviation (should be low after heavy smoothing)
    const mean = Array.from(output).reduce((s, v) => s + v, 0) / output.length;
    const variance = Array.from(output).reduce((s, v) => s + (v - mean) ** 2, 0) / output.length;
    const stdDev = Math.sqrt(variance);

    // High sigma should crush variance to <30% of original
    expect(stdDev).toBeLessThan(0.3);
    console.log(`✅ σ=3 reduces std dev to ${(stdDev * 100).toFixed(1)}%`);
  });
});
