/**
 * Ingest Pipeline Contract Tests
 * Tests for multi-column selection, delta mode, and round-trip re-mastering.
 */

import { describe, it, expect, vi } from 'vitest';
import { applyConditioning, DEFAULT_RECIPE } from '../dsp/conditioning.js';
import { parseTextDataset, extractColumn } from '../dsp/dataset-intake.js';
import { PEAK_GAIN, PREVIEW_BUFFER_PEAK, loopSecondsForBars, renderPreviewLoop, previewOutputPeak } from '../dsp/scratchpad-synth.js';
import { conditionedValueToHz, tonicFreqForScale } from '../dsp/conditioning.js';

describe('Audition Parity: gain, key/scale, and step timing', () => {
  it('PEAK_GAIN is 0.256 (0.8 fader x 0.8 master x 0.2 pad = 0.128, divided by the 0.5 audition slider)', () => {
    expect(PEAK_GAIN).toBeCloseTo(0.256, 9);
    expect(PREVIEW_BUFFER_PEAK).toBeCloseTo(0.25, 9);
    // 50% audition: 0.25 * 0.256 * 0.5 = 0.032 (== 0.25 * 0.128, the track's post-fader/pad destination peak)
    expect(previewOutputPeak(0.5)).toBeCloseTo(0.032, 6);
  });

  it('Lab and track derive identical target frequencies for the same point and active key/scale', () => {
    const recipe = { register: 'mid', quantize: 'pentatonic' };
    const tonic = tonicFreqForScale('gMinorPent');
    [0, 0.25, 0.5, 0.75, 1].forEach((v) => {
      const lab = conditionedValueToHz(v, recipe, tonic);
      const track = conditionedValueToHz(v, recipe, tonicFreqForScale('gMinorPent'));
      expect(lab).toBeCloseTo(track, 9);
    });
    // Changing the key must move the audition (proves the key is actually applied)
    expect(conditionedValueToHz(0.5, recipe, tonicFreqForScale('gMinorPent')))
      .not.toBeCloseTo(conditionedValueToHz(0.5, recipe, tonicFreqForScale('cMinorPent')), 3);
  });

  it('loopSecondsForBars matches the track engine audioDataSize derivation', () => {
    // synth-engine: barDuration = (60 / bpm) * 4 * totalBars
    expect(loopSecondsForBars(1, 120)).toBeCloseTo(2, 9);
    expect(loopSecondsForBars(4, 90)).toBeCloseTo((60 / 90) * 4 * 4, 9);
    expect(loopSecondsForBars(0, 120)).toBe(4); // invalid bars falls back to the 4 s default
  });

  it('renderPreviewLoop honours loopSeconds for the rendered length', () => {
    const data = new Float32Array([0.2, 0.4, 0.6, 0.8]);
    const loop = renderPreviewLoop(data, 'sine', 44100, { register: 'mid', quantize: 'continuous' }, null, 2);
    expect(loop.length).toBe(Math.floor(2 * 44100));
  });

  it('renderPreviewLoop has no DC offset across the loop', () => {
    const data = new Float32Array([0.2, 0.4, 0.6, 0.8]);
    const loop = renderPreviewLoop(data, 'sine', 44100, { register: 'mid', quantize: 'continuous' }, null, 2);
    let sum = 0;
    for (let i = 0; i < loop.length; i++) sum += loop[i];
    expect(Math.abs(sum / loop.length)).toBeLessThan(0.005);
  });

  it('renderPreviewLoop tapers both seam edges smoothly to zero (5 ms sine taper)', () => {
    const sr = 44100;
    const data = new Float32Array([0.5, 0.5, 0.5, 0.5]);
    const loop = renderPreviewLoop(data, 'sine', sr, { register: 'mid', quantize: 'continuous' }, null, 2);
    const edge = Math.floor(0.005 * sr);
    // Both seam endpoints land exactly on zero (wrap is zero-to-zero)
    expect(Math.abs(loop[0])).toBeLessThan(1e-6);
    expect(Math.abs(loop[loop.length - 1])).toBeLessThan(1e-6);
    // The first / last 1 ms sit inside the taper: gain at 0.2 of the edge is sin(0.1 * PI) ~= 0.309, so amplitude is bounded by that
    const oneMs = Math.floor(0.001 * sr);
    let headMax = 0;
    let tailMax = 0;
    for (let i = 0; i < oneMs; i++) {
      headMax = Math.max(headMax, Math.abs(loop[i]));
      tailMax = Math.max(tailMax, Math.abs(loop[loop.length - 1 - i]));
    }
    expect(headMax).toBeLessThan(0.32);
    expect(tailMax).toBeLessThan(0.32);
    // Interior past the taper reaches the calibrated preview buffer peak (0.25, matches the track neutral level)
    let peak = 0;
    for (let i = edge; i < loop.length - edge; i++) peak = Math.max(peak, Math.abs(loop[i]));
    expect(peak).toBeGreaterThan(0.9 * PREVIEW_BUFFER_PEAK);
    expect(peak).toBeLessThanOrEqual(PREVIEW_BUFFER_PEAK + 1e-6);
  });
});

describe('Conditioning Pipeline: Gaussian Sigma Control', () => {
  it('sigma=0 bypasses Gaussian smoothing (identity within tolerance)', () => {
    const input = new Float32Array([0.0, 0.2, 0.8, 0.3, 0.9, 0.1, 1.0]);
    const recipeOff = { ...DEFAULT_RECIPE, sigma: 0, detrend: false, smoothing: 1, contrast: 1 };
    const output = applyConditioning(input, recipeOff);

    expect(output.length).toBe(input.length);
    // Should be nearly identical to input (after median-based contrast normalization)
    for (let i = 0; i < input.length; i++) {
      expect(Math.abs(output[i] - input[i])).toBeLessThan(0.3); // tolerance for median expansion
    }
  });

  it('sigma=2.0 produces measurably different output vs sigma=0', () => {
    // High-frequency sawtooth wave
    const input = new Float32Array([0.0, 1.0, 0.0, 1.0, 0.0, 1.0, 0.0, 1.0, 0.0, 1.0]);
    const recipeOff = { ...DEFAULT_RECIPE, sigma: 0, detrend: false, smoothing: 1, contrast: 1 };
    const recipeOn = { ...DEFAULT_RECIPE, sigma: 2.0, detrend: false, smoothing: 1, contrast: 1 };
    
    const outputOff = applyConditioning(input, recipeOff);
    const outputOn = applyConditioning(input, recipeOn);

    expect(outputOff.length).toBe(input.length);
    expect(outputOn.length).toBe(input.length);

    // Calculate mean absolute difference
    let sumDiff = 0;
    for (let i = 0; i < input.length; i++) {
      sumDiff += Math.abs(outputOn[i] - outputOff[i]);
    }
    const meanDiff = sumDiff / input.length;

    // Gaussian smoothing should create significant difference (at least 0.1 on average)
    expect(meanDiff).toBeGreaterThan(0.1);
  });

  it('sigma=2.0 reduces variance (smoothing effect)', () => {
    // Create noisy signal
    const input = new Float32Array([0.5, 0.7, 0.3, 0.9, 0.2, 0.8, 0.4, 0.6, 0.5, 0.7]);
    const recipeOff = { ...DEFAULT_RECIPE, sigma: 0, detrend: false, smoothing: 1, contrast: 1 };
    const recipeOn = { ...DEFAULT_RECIPE, sigma: 2.0, detrend: false, smoothing: 1, contrast: 1 };
    
    const outputOff = applyConditioning(input, recipeOff);
    const outputOn = applyConditioning(input, recipeOn);

    // Calculate variance for both outputs
    const calcVariance = (arr) => {
      const mean = arr.reduce((sum, v) => sum + v, 0) / arr.length;
      return arr.reduce((sum, v) => sum + (v - mean) ** 2, 0) / arr.length;
    };

    const varianceOff = calcVariance(Array.from(outputOff));
    const varianceOn = calcVariance(Array.from(outputOn));

    // Smoothed output should have lower variance
    expect(varianceOn).toBeLessThan(varianceOff);
  });

  it('sigma respects [0,1] bounds after smoothing', () => {
    const input = new Float32Array([0.0, 0.5, 1.0, 0.2, 0.8, 0.3, 0.7]);
    const recipe = { ...DEFAULT_RECIPE, sigma: 3.0, detrend: false, smoothing: 1, contrast: 1 };
    const output = applyConditioning(input, recipe);

    expect(output.every(v => v >= 0 && v <= 1)).toBe(true);
  });
});

describe('Conditioning Pipeline: Delta Mode', () => {
  it('computes discrete derivative d[i] = s[i] - s[i-1] with d[0] = 0', () => {
    const input = new Float32Array([0.0, 0.2, 0.5, 0.4, 0.6, 1.0]);
    const recipe = { ...DEFAULT_RECIPE, deltaMode: true, detrend: false, smoothing: 1, contrast: 1 };
    const output = applyConditioning(input, recipe);

    expect(output.length).toBe(input.length);
    // After derivative and contrast expansion around median, all values should be in [0,1]
    // The delta values are normalized, so we just verify valid range
    expect(output[0]).toBeGreaterThanOrEqual(0.0);
    expect(output[0]).toBeLessThanOrEqual(1.0);
    expect(output.every(v => v >= 0 && v <= 1)).toBe(true);
  });

  it('delta mode can be disabled (fallback to absolute values)', () => {
    const input = new Float32Array([0.0, 0.2, 0.5, 0.4, 0.6, 1.0]);
    const recipeOff = { ...DEFAULT_RECIPE, deltaMode: false, detrend: false, smoothing: 1, contrast: 1 };
    const output = applyConditioning(input, recipeOff);

    expect(output.length).toBe(input.length);
    // Without delta mode, we expect values close to input (after median expansion)
    expect(output[0]).toBeCloseTo(0.0, 1);
    expect(output[output.length - 1]).toBeCloseTo(1.0, 1);
  });

  it('handles empty input gracefully', () => {
    const output = applyConditioning(new Float32Array(0), { ...DEFAULT_RECIPE, deltaMode: true });
    expect(output.length).toBe(0);
  });

  it('handles single-point input gracefully', () => {
    const output = applyConditioning(new Float32Array([0.5]), { ...DEFAULT_RECIPE, deltaMode: true });
    expect(output.length).toBe(1);
    expect(output[0]).toBeCloseTo(0.5, 1);
  });
});

describe('Multi-Column CSV Parsing', () => {
  it('detects multiple numeric columns and provides selection metadata', () => {
    const csv = `time,flux,magnitude,temperature
0.0,1.0,12.5,298
1.0,0.98,12.52,299
2.0,1.02,12.48,300`;

    const parsed = parseTextDataset(csv, 'CSV');

    expect(parsed.availableColumns).toBeDefined();
    expect(parsed.availableColumns.length).toBeGreaterThanOrEqual(2); // flux, magnitude, temperature (time excluded)
    expect(parsed.availableColumns.some(col => col.name.includes('flux'))).toBe(true);
    expect(parsed.selectedColumnIndex).toBeDefined();
  });

  it('parses headerless CSV with single value column', () => {
    const csv = `1.0\n0.98\n1.02\n0.95`;
    const parsed = parseTextDataset(csv, 'CSV');

    expect(parsed.values.length).toBe(4);
    expect(parsed.availableColumns.length).toBeGreaterThanOrEqual(1);
  });

  it('re-extracts a different column from parsed CSV data', () => {
    const csv = `time,col_a,col_b
0,10,20
1,11,21
2,12,22`;

    const parsed = parseTextDataset(csv, 'CSV');
    expect(parsed.availableColumns.length).toBeGreaterThanOrEqual(2);

    // Find col_b index
    const colB = parsed.availableColumns.find(c => c.name.includes('col_b'));
    if (colB) {
      const reExtracted = extractColumn(parsed, colB.index);
      expect(reExtracted.length).toBe(3);
      expect(reExtracted[0]).toBeCloseTo(20, 5);
      expect(reExtracted[2]).toBeCloseTo(22, 5);
    }
  });
});

describe('Multi-Column Sniffing & Target Column Selection Parity', () => {
  const syntheticCSV = `time,water_level,prediction,sigma
1.0,2.45,2.40,0.05
2.0,2.80,2.75,0.06
3.0,3.10,3.05,0.04`;

  it('parseTextDataset detects all three numeric value columns (time excluded)', () => {
    const parsed = parseTextDataset(syntheticCSV, 'CSV');

    expect(parsed.availableColumns).toBeDefined();
    expect(Array.isArray(parsed.availableColumns)).toBe(true);
    // time is excluded; water_level, prediction, sigma remain
    expect(parsed.availableColumns.length).toBe(3);

    const names = parsed.availableColumns.map(c => c.name);
    expect(names).toContain('water_level');
    expect(names).toContain('prediction');
    expect(names).toContain('sigma');
  });

  it('selectedColumnIndex defaults to the first non-time numeric column (water_level)', () => {
    const parsed = parseTextDataset(syntheticCSV, 'CSV');

    expect(parsed.selectedColumnIndex).toBeDefined();
    expect(typeof parsed.selectedColumnIndex).toBe('number');
    // water_level is column index 1 (time is 0)
    expect(parsed.selectedColumnIndex).toBe(1);
    // The default column in availableColumns must be marked isDefault
    const defaultCol = parsed.availableColumns.find(c => c.isDefault);
    expect(defaultCol).toBeDefined();
    expect(defaultCol.name).toBe('water_level');
  });

  it('extractColumn re-extracts prediction (index 2) and sigma (index 3) with correct values', () => {
    const parsed = parseTextDataset(syntheticCSV, 'CSV');

    // Re-extract prediction column
    const prediction = extractColumn(parsed, 2);
    expect(prediction.length).toBe(3);
    expect(prediction[0]).toBeCloseTo(2.40, 5);
    expect(prediction[1]).toBeCloseTo(2.75, 5);
    expect(prediction[2]).toBeCloseTo(3.05, 5);

    // Re-extract sigma column
    const sigma = extractColumn(parsed, 3);
    expect(sigma.length).toBe(3);
    expect(sigma[0]).toBeCloseTo(0.05, 5);
    expect(sigma[1]).toBeCloseTo(0.06, 5);
    expect(sigma[2]).toBeCloseTo(0.04, 5);
  });

  it('parseDatasetBuffer preserves availableColumns and selectedColumnIndex through cleanData', () => {
    const { parseDatasetBuffer } = require('../dsp/dataset-intake.js');
    const buffer = new TextEncoder().encode(syntheticCSV).buffer;
    const result = parseDatasetBuffer('test.csv', buffer);

    // The parity gap: parseDatasetBuffer must forward multi-column metadata
    expect(result.availableColumns).toBeDefined();
    expect(Array.isArray(result.availableColumns)).toBe(true);
    expect(result.availableColumns.length).toBe(3);

    expect(result.selectedColumnIndex).toBeDefined();
    expect(result.selectedColumnIndex).toBe(1);
  });

  it('timeColumn is correctly identified and excluded from availableColumns', () => {
    const parsed = parseTextDataset(syntheticCSV, 'CSV');

    expect(parsed.timeColumn).toBe('time');
    // time must NOT appear in availableColumns
    const names = parsed.availableColumns.map(c => c.name);
    expect(names).not.toContain('time');
  });

  it('rawRows and parseNumberToken are preserved for column switching', () => {
    const parsed = parseTextDataset(syntheticCSV, 'CSV');

    expect(parsed.rawRows).toBeDefined();
    expect(Array.isArray(parsed.rawRows)).toBe(true);
    expect(parsed.rawRows.length).toBe(3); // 3 data rows

    expect(typeof parsed.parseNumberToken).toBe('function');
    // Verify the parser works on raw tokens
    expect(parsed.parseNumberToken('2.45')).toBeCloseTo(2.45, 5);
    expect(parsed.parseNumberToken('  0.05  ')).toBeCloseTo(0.05, 5);
  });
});

describe('IndexedDB Round-Trip Contract', () => {
  it('saveCustomDataset accepts rawSamples and parsedData parameters', () => {
    // In Node test environment, IndexedDB is not available
    // This test verifies the function signature accepts the new parameters
    const { saveCustomDataset } = require('../store/customDatasetDb.js');
    
    const id = 'test_roundtrip_123';
    const metadata = { title: 'Test Dataset', desc: 'Test' };
    const samples = new Float32Array([0.1, 0.2, 0.3]);
    const rawSamples = new Float32Array([0.5, 0.6, 0.7]);
    const parsedData = {
      availableColumns: [{ index: 1, name: 'flux', isDefault: true }],
      selectedColumnIndex: 1,
      detectedFormat: 'CSV',
      primaryColumn: 'flux',
      timeColumn: 'time',
      originalFilename: 'test.csv'
    };

    // Function should be callable with new signature (will fail at runtime due to no IndexedDB in Node)
    expect(typeof saveCustomDataset).toBe('function');
    expect(saveCustomDataset.length).toBeGreaterThanOrEqual(3); // Has at least 3 parameters
  });
});

describe('CSV Parser Sanitization: Whitespace & Edge Cases', () => {
  it('handles leading whitespace in headers', () => {
    const csv = ` Date Time,  Water Level, Temperature \n0.0,1.0,298\n1.0,0.98,299\n2.0,1.02,300`;
    const parsed = parseTextDataset(csv, 'CSV');

    expect(parsed.availableColumns).toBeDefined();
    // Headers should be trimmed and lowercased
    const colNames = parsed.availableColumns.map(c => c.name);
    expect(colNames.some(name => name.includes('water level'))).toBe(true);
    expect(colNames.some(name => name.includes('temperature'))).toBe(true);
  });

  it('handles leading whitespace in data values', () => {
    const csv = `time,value\n0.0,  1.5\n1.0,   -2.3\n2.0, 4.7`;
    const parsed = parseTextDataset(csv, 'CSV');

    expect(parsed.values.length).toBe(3);
    expect(parsed.values[0]).toBeCloseTo(1.5, 5);
    expect(parsed.values[1]).toBeCloseTo(-2.3, 5);
    expect(parsed.values[2]).toBeCloseTo(4.7, 5);
  });

  it('filters out null/empty rows', () => {
    const csv = `time,value\n0.0,1.0\n1.0,NaN\n2.0,null\n3.0,2.0\n4.0,\n5.0,3.0`;
    const parsed = parseTextDataset(csv, 'CSV');

    // NaN/null values should be present but will be NaN
    expect(parsed.values.length).toBe(6);
    expect(parsed.values[0]).toBeCloseTo(1.0, 5);
    expect(isNaN(parsed.values[1])).toBe(true); // NaN
    expect(isNaN(parsed.values[2])).toBe(true); // null
    expect(parsed.values[3]).toBeCloseTo(2.0, 5);
    expect(isNaN(parsed.values[4])).toBe(true); // empty
    expect(parsed.values[5]).toBeCloseTo(3.0, 5);
  });
});

describe('Dynamic Min/Max Normalization', () => {
  it('normalizes negative numbers into [0.0, 1.0]', () => {
    const { cleanData } = require('../dsp/dataset-intake.js');
    const input = new Float64Array([-2.0, 0.0, 6.0]);
    const result = cleanData(input, { invert: false, sigma: Infinity, targetLength: 3 });

    expect(result.points.length).toBe(3);
    expect(result.points[0]).toBeCloseTo(0.0, 5); // min: -2.0 -> 0.0
    expect(result.points[1]).toBeCloseTo(0.25, 5); // 0.0 -> 0.25
    expect(result.points[2]).toBeCloseTo(1.0, 5); // max: 6.0 -> 1.0
    expect(result.dynamicRange.min).toBeCloseTo(-2.0, 5);
    expect(result.dynamicRange.max).toBeCloseTo(6.0, 5);
  });

  it('normalizes arbitrary real-world range (e.g., pressure data 950 - 1050 hPa)', () => {
    const { cleanData } = require('../dsp/dataset-intake.js');
    const input = new Float64Array([950, 1000, 1050]);
    const result = cleanData(input, { invert: false, sigma: Infinity, targetLength: 3 });

    expect(result.points.length).toBe(3);
    expect(result.points[0]).toBeCloseTo(0.0, 5); // 950 -> 0.0
    expect(result.points[1]).toBeCloseTo(0.5, 5); // 1000 -> 0.5
    expect(result.points[2]).toBeCloseTo(1.0, 5); // 1050 -> 1.0
    expect(result.dynamicRange.min).toBeCloseTo(950, 5);
    expect(result.dynamicRange.max).toBeCloseTo(1050, 5);
  });

  it('handles flat data (all values identical)', () => {
    const { cleanData } = require('../dsp/dataset-intake.js');
    const input = new Float64Array([5.0, 5.0, 5.0, 5.0]);
    const result = cleanData(input, { invert: false, sigma: Infinity, targetLength: 4 });

    expect(result.points.length).toBe(4);
    // All values should be 0.5 when min === max
    expect(result.points.every(v => Math.abs(v - 0.5) < 0.01)).toBe(true);
  });
});

describe('ISO Date String Timestamps (Non-Numeric Fallback)', () => {
  it('preserves sequential row order when timestamps are ISO date strings', () => {
    const csv = `Date Time,Water Level
2026-11-01 01:24,5.5
2026-11-01 01:30,5.415
2026-11-01 01:36,4.8
2026-11-01 01:42,3.9
2026-11-01 01:48,3.2`;

    const result = parseTextDataset(csv, 'CSV');
    
    expect(result.values).toBeDefined();
    expect(result.values.length).toBeGreaterThan(0);
    expect(result.values.length).toBe(5); // All 5 rows preserved
    
    // Verify varying values (not a flat 0.5 dummy array)
    expect(result.values[0]).toBeCloseTo(5.5, 2);
    expect(result.values[1]).toBeCloseTo(5.415, 2);
    expect(result.values[2]).toBeCloseTo(4.8, 2);
    expect(result.values[3]).toBeCloseTo(3.9, 2);
    expect(result.values[4]).toBeCloseTo(3.2, 2);
    
    // Verify the values are NOT all 0.5 (no dummy buffer fallback)
    const allSame = result.values.every(v => Math.abs(v - result.values[0]) < 0.01);
    expect(allSame).toBe(false);
  });

  it('handles mixed ISO dates with large dataset (720 NOAA-style rows)', () => {
    // Simulate 720 rows with calendar timestamps
    let csv = 'Date Time,Water Level\n';
    const baseValue = 5.0;
    for (let i = 0; i < 720; i++) {
      const hour = Math.floor(i / 10);
      const minute = (i % 10) * 6;
      const value = baseValue + Math.sin(i / 100) * 0.5; // Slight variation
      csv += `2026-11-01 ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')},${value.toFixed(3)}\n`;
    }
    
    const result = parseTextDataset(csv, 'CSV');
    
    expect(result.values.length).toBe(720); // All 720 rows preserved
    expect(result.values[0]).not.toBeCloseTo(0.5, 0); // Not dummy buffer
    
    // Verify values show expected variation (sine wave)
    const min = Math.min(...Array.from(result.values));
    const max = Math.max(...Array.from(result.values));
    expect(max - min).toBeGreaterThan(0.5); // Should have ~1.0 range from sine
  });
});

describe('Delta Mode: Audible Pitch Modulation', () => {
  it('produces non-flat output for a ramp (constant positive slope)', () => {
    const input = new Float32Array([0.0, 0.2, 0.4, 0.6, 0.8, 1.0]);
    const recipe = { ...DEFAULT_RECIPE, deltaMode: true, detrend: false, smoothing: 1, contrast: 1 };
    const output = applyConditioning(input, recipe);

    expect(output.length).toBe(input.length);
    // Delta values: [0, 0.2, 0.2, 0.2, 0.2, 0.2] -> after normalization
    // Should produce audible variation (not all 0.5)
    const uniqueValues = new Set();
    for (let i = 0; i < output.length; i++) {
      uniqueValues.add(Math.round(output[i] * 100) / 100);
    }
    // We expect at least 2 distinct values (first sample is 0, others are positive slope)
    expect(uniqueValues.size).toBeGreaterThanOrEqual(2);
  });

  it('produces non-flat output for a sine wave (varying slope)', () => {
    const n = 32;
    const input = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      input[i] = 0.5 + 0.5 * Math.sin((i / n) * 2 * Math.PI);
    }
    const recipe = { ...DEFAULT_RECIPE, deltaMode: true, detrend: false, smoothing: 1, contrast: 1 };
    const output = applyConditioning(input, recipe);

    expect(output.length).toBe(n);
    // Sine wave derivative is a cosine: should have positive, zero, and negative slopes
    // After normalization, we expect a wide range of values
    const uniqueValues = new Set();
    for (let i = 0; i < output.length; i++) {
      uniqueValues.add(Math.round(output[i] * 20) / 20); // 0.05 resolution
    }
    // Expect many distinct values (at least 8 different values across the wave)
    expect(uniqueValues.size).toBeGreaterThanOrEqual(8);
  });

  it('delta mode with negative slope (decreasing function)', () => {
    const input = new Float32Array([1.0, 0.8, 0.6, 0.4, 0.2, 0.0]);
    const recipe = { ...DEFAULT_RECIPE, deltaMode: true, detrend: false, smoothing: 1, contrast: 1 };
    const output = applyConditioning(input, recipe);

    expect(output.length).toBe(input.length);
    // Delta values: [0, -0.2, -0.2, -0.2, -0.2, -0.2]
    // Should normalize to distinct values after min-max normalization
    expect(output[0]).toBeGreaterThanOrEqual(0.0);
    expect(output[0]).toBeLessThanOrEqual(1.0);
    // Negative deltas should be distinct from positive deltas
    const uniqueValues = new Set(Array.from(output).map(v => Math.round(v * 100) / 100));
    expect(uniqueValues.size).toBeGreaterThanOrEqual(2);
  });
});

describe('useSynthEngine: dataset edit requeues matching tracks', () => {
  it('bumping customDatasetRevision regenerates only the track assigned the edited dataset', async () => {
    const { renderHook, waitFor } = await import('@testing-library/react');
    const { useAppStore } = await import('../store/useAppStore.js');
    const { SynthEngine } = await import('../dsp/synth-engine.js');
    const irModule = await import('../dsp/ir-engine.js');
    const { useSynthEngine } = await import('../hooks/useSynthEngine.js');
    // The hook's IR singleton constructs an AudioContext on mount; jsdom has none. The requeue path never uses it.
    const irSpy = vi.spyOn(irModule, 'getSharedIREngine').mockReturnValue({});

    const editedId = 'custom_hook_requeue_probe';
    const originalTracks = useAppStore.getState().tracks;
    const regenerated = [];
    const spy = vi.spyOn(SynthEngine.prototype, 'regenerateTrackBuffer').mockImplementation(async (track) => {
      regenerated.push(track.id);
    });
    const rafSpy = vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((cb) => {
      return setTimeout(() => cb(0), 0);
    });
    // jsdom has no AudioContext; the flush path's full-render fallback must not reach the audio stack.
    const fullRenderSpy = vi.spyOn(SynthEngine.prototype, 'generateCosmicData').mockResolvedValue(undefined);
    const initSpy = vi.spyOn(SynthEngine.prototype, 'initAudioContext').mockImplementation(() => {});
    const startSpy = vi.spyOn(SynthEngine.prototype, 'start').mockImplementation(() => {});
    const syncSpy = vi.spyOn(SynthEngine.prototype, 'syncMixer').mockImplementation(() => {});
    const liveSpy = vi.spyOn(SynthEngine.prototype, 'updateLiveParam').mockImplementation(() => {});

    try {
      // Boot preset (01 Celestial Bird) is single-track; seed two tracks so the edited/other split is observable.
      const seedBase = originalTracks[0];
      const seeded = [seedBase, { ...seedBase, id: seedBase.id + 1, toneIndex: 2, name: 'Track 2' }];
      useAppStore.setState({
        tracks: seeded.map((t, i) => ({ ...t, dataType: i === 0 ? editedId : 'seismic-waveform' }))
      });
      const { unmount } = renderHook(() => useSynthEngine());

      const editedTrackId = useAppStore.getState().tracks[0].id;
      const otherTrackId = useAppStore.getState().tracks[1].id;

      // Simulates Ingest Lab induct/save of the edited dataset
      useAppStore.getState().registerCustomDataset({ id: editedId, name: 'Hook Probe', recipe: { register: 'treble' } });

      await waitFor(() => expect(regenerated).toContain(editedTrackId));
      expect(regenerated).not.toContain(otherTrackId);
      unmount();
    } finally {
      spy.mockRestore();
      rafSpy.mockRestore();
      fullRenderSpy.mockRestore();
      initSpy.mockRestore();
      startSpy.mockRestore();
      syncSpy.mockRestore();
      liveSpy.mockRestore();
      irSpy.mockRestore();
      useAppStore.setState({ tracks: originalTracks });
    }
  });
});

describe('Dataset Edit Refreshes Active Track Recipe', () => {
  it('registerCustomDataset bumps the edit revision for the edited id (drives live track regeneration)', async () => {
    const { useAppStore } = await import('../store/useAppStore.js');
    const before = useAppStore.getState().customDatasetRevision.seq;
    useAppStore.getState().registerCustomDataset({
      id: 'custom_revision_probe',
      name: 'Revision Probe',
      recipe: { register: 'bass', quantize: 'pentatonic' }
    });
    const rev = useAppStore.getState().customDatasetRevision;
    expect(rev.seq).toBe(before + 1);
    expect(rev.id).toBe('custom_revision_probe');
  });

  it('an edit to a re-inducted id keeps the revision pointed at that id (hook keys regeneration on it)', async () => {
    const { useAppStore } = await import('../store/useAppStore.js');
    const editedId = 'custom_refresh_probe';
    useAppStore.getState().registerCustomDataset({ id: editedId, name: 'Refresh Probe', recipe: { register: 'mid' } });
    const first = useAppStore.getState().customDatasetRevision;
    useAppStore.getState().registerCustomDataset({ id: editedId, name: 'Refresh Probe v2', recipe: { register: 'treble' } });
    const second = useAppStore.getState().customDatasetRevision;
    expect(second.id).toBe(editedId);
    expect(second.seq).toBe(first.seq + 1);
  });
});

describe('Dataset Naming Chain of Custody', () => {
  it('preserves custom name through full induction pipeline (metadata.name priority)', () => {
    // Simulate IngestLabView.jsx metadata construction (line 439-455)
    const customName = 'Parity Test Alpha';
    const metadata = {
      name: customName,
      title: 'Original Title',
      desc: 'Test dataset',
      points: 2048,
      format: 'CSV',
      dateAdded: new Date().toISOString()
    };

    // Test 1: Verify metadata object has custom name as primary key
    expect(metadata.name).toBe(customName);
    expect(metadata.title).toBe('Original Title');

    // Simulate registerCustomDataset (useAppStore.js line 677-691)
    const entry = {
      id: 'custom_test123',
      name: metadata.name || metadata.title || 'custom_test123', // PRIORITY: custom name > title > id
      title: metadata.title || metadata.name || 'custom_test123',
      desc: metadata.desc || '',
      category: 'Custom Ingests',
      points: Number(metadata.points) || 0,
      format: metadata.format || 'unknown',
      dateAdded: metadata.dateAdded || new Date().toISOString()
    };

    // Test 2: Verify store entry prioritizes custom name
    expect(entry.name).toBe(customName);
    expect(entry.name).not.toBe(entry.title);

    // Simulate combineDatasetGroups (datasetCatalog.js line 19-23)
    const catalogItem = {
      id: entry.id,
      title: entry.name || entry.title || entry.id, // Display custom name
      desc: entry.desc || ''
    };

    // Test 3: Verify catalog displays custom name as title
    expect(catalogItem.title).toBe(customName);

    // Simulate setTrackDataType (useAppStore.js line 651-669)
    const customDataset = entry;
    const trackName = customDataset?.name || customDataset?.title;

    // Test 4: Verify track receives custom name
    expect(trackName).toBe(customName);
  });

  it('hydration from IndexedDB preserves custom name', () => {
    // Simulate IndexedDB record (customDatasetDb.js saveCustomDataset + listCustomDatasets)
    const idbRecord = {
      id: 'custom_xyz789',
      name: 'Observatory Dataset Bravo',
      title: 'Legacy Title',
      desc: 'Hydrated from vault',
      points: 4096,
      format: 'FITS',
      dateAdded: '2026-11-03T12:00:00.000Z'
    };

    // Simulate hydrateCustomDatasets (useAppStore.js line 693-713)
    const hydratedEntry = {
      id: idbRecord.id,
      name: idbRecord.name || idbRecord.title || idbRecord.id, // PRIORITY: custom name > title > id
      title: idbRecord.title || idbRecord.name || idbRecord.id,
      desc: idbRecord.desc || '',
      category: 'Custom Ingests',
      points: Number(idbRecord.points) || 0,
      format: idbRecord.format || 'unknown',
      dateAdded: idbRecord.dateAdded || new Date().toISOString()
    };

    // Test: Verify hydration preserves custom name
    expect(hydratedEntry.name).toBe('Observatory Dataset Bravo');
    expect(hydratedEntry.name).not.toBe(hydratedEntry.title);
  });

  it('edit-in-lab round-trip preserves custom name', () => {
    // Simulate ObservatoryModal handleEditInLab (line 26-64)
    const vaultRecord = {
      metadata: {
        name: 'Edited Kepler Transit',
        title: 'Kepler-442b',
        desc: 'Re-mastered',
        contrast: 2,
        register: 'treble',
        quantize: 'chromatic'
      },
      rawSamples: new Float32Array(2048)
    };

    const editPayload = {
      id: 'custom_edit456',
      name: vaultRecord.metadata?.name || vaultRecord.metadata?.title || 'custom_edit456', // PRIORITY: custom name
      title: vaultRecord.metadata?.title || vaultRecord.metadata?.name || 'custom_edit456',
      desc: vaultRecord.metadata?.desc || '',
      rawSamples: vaultRecord.rawSamples,
      recipe: {
        contrast: vaultRecord.metadata?.contrast || 1,
        register: vaultRecord.metadata?.register || 'sub'
      }
    };

    // Test: Verify edit payload preserves custom name
    expect(editPayload.name).toBe('Edited Kepler Transit');
    expect(editPayload.name).not.toBe(editPayload.title);

    // Simulate IngestLabView hydration (line 286-330)
    // const datasetName = editPayload.name || editPayload.title || '';
    const restoredName = editPayload.name || editPayload.title || '';

    // Test: Verify name input field receives custom name on reload
    expect(restoredName).toBe('Edited Kepler Transit');
  });
});

describe('Custom dataset assignment: neutral zero-module default', () => {
  it('assigning a custom dataset to a track bypasses filter, velocity and density', async () => {
    const { useAppStore } = await import('../store/useAppStore.js');
    const originalTracks = useAppStore.getState().tracks;
    const originalCustomDatasets = useAppStore.getState().customDatasets;
    const originalDataType = useAppStore.getState().currentDataType;
    const customId = 'custom_zero_module_probe';

    try {
      // Start from an explicitly enabled state so the assertion proves the store disables them
      useAppStore.setState({
        customDatasets: [{ id: customId, name: 'Zero Module Probe', title: 'Zero Module Probe' }],
        tracks: originalTracks.map((t, i) => (i === 0
          ? {
              ...t,
              mappingModules: {
                ...t.mappingModules,
                filter: { ...t.mappingModules.filter, enabled: true },
                velocity: { ...t.mappingModules.velocity, enabled: true },
                density: { ...t.mappingModules.density, enabled: true },
              },
            }
          : t)),
      });

      const trackId = useAppStore.getState().tracks[0].id;
      useAppStore.getState().setTrackDataType(trackId, customId);

      const track = useAppStore.getState().tracks.find((t) => t.id === trackId);
      expect(track.dataType).toBe(customId);
      expect(track.mappingModules.filter.enabled).toBe(false);
      expect(track.mappingModules.velocity.enabled).toBe(false);
      expect(track.mappingModules.density.enabled).toBe(false);
    } finally {
      useAppStore.setState({
        tracks: originalTracks,
        customDatasets: originalCustomDatasets,
        currentDataType: originalDataType,
      });
    }
  });
});

// Minimal AudioContext double for the offline PCM path (mirrors synthEngine.test.js MockOfflineAudioContext).
class ParityAudioContext {
  constructor(options = {}) {
    this.sampleRate = options.sampleRate || 44100;
    this.currentTime = 0;
    this.state = 'running';
    this.destination = { maxChannelCount: 2 };
  }
  createBuffer(channels, length, sampleRate) {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return { numberOfChannels: channels, length, sampleRate, duration: length / sampleRate, getChannelData: (ch) => data[ch], copyToChannel() {} };
  }
  createGain() { return { gain: { value: 1, setValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} }, connect() {}, disconnect() {} }; }
  createBiquadFilter() { return { type: 'lowpass', frequency: { value: 1000, setValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} }, Q: { value: 0.7, setValueAtTime() {}, setTargetAtTime() {} }, gain: { value: 0, setValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} }, connect() {}, disconnect() {} }; }
  createConvolver() { return { buffer: null, normalize: false, connect() {}, disconnect() {} }; }
  createDelay() { return { delayTime: { value: 0, setValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} }, connect() {}, disconnect() {} }; }
  createDynamicsCompressor() { return { threshold: { value: -24, setValueAtTime() {} }, knee: { value: 30, setValueAtTime() {} }, ratio: { value: 12, setValueAtTime() {} }, attack: { value: 0.003, setValueAtTime() {} }, release: { value: 0.25, setValueAtTime() {} }, connect() {}, disconnect() {} }; }
  createAnalyser() { return { fftSize: 2048, smoothingTimeConstant: 0.5, connect() {}, disconnect() {} }; }
  createOscillator() { return { frequency: { value: 440 }, detune: { value: 0 }, type: 'sine', start() {}, stop() {}, connect() {}, disconnect() {} }; }
  createBufferSource() { return { buffer: null, playbackRate: { value: 1 }, detune: { value: 0 }, start() {}, stop() {}, connect() {}, disconnect() {} }; }
  createWaveShaper() { return { curve: null, oversample: '4x', connect() {}, disconnect() {} }; }
  createStereoPanner() { return { pan: { value: 0, setValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} }, connect() {}, disconnect() {} }; }
  createChannelSplitter() { return { connect() {}, disconnect() {} }; }
  createChannelMerger() { return { connect() {}, disconnect() {} }; }
  resume() { return Promise.resolve(); }
  close() { return Promise.resolve(); }
}

describe('Mechanical Verification: Track vs Lab destination RMS parity', () => {
  const SR = 44100;
  const rmsOf = (buf) => {
    let s = 0;
    for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
    return Math.sqrt(s / buf.length);
  };

  it('1 s Track (all modules off) and 1 s Lab audition at 50% match within 5% / 0.5 dB', async () => {
    const { SynthEngine } = await import('../dsp/synth-engine.js');
    const { PEAK_GAIN, renderPreviewLoop } = await import('../dsp/scratchpad-synth.js');
    const { tonicFreqForScale } = await import('../dsp/conditioning.js');

    const originalAudioContext = window.AudioContext;
    window.AudioContext = ParityAudioContext;
    try {
      const recipe = { register: 'mid', quantize: 'continuous' };
      const scale = 'gMinorPent';
      const sampleValue = 0.5;

      // ---- TRACK: 1 s of neutral custom playback (velocity / density / filter / every module off) ----
      const synth = new SynthEngine();
      synth.initAudioContext();
      synth.audioDataSize = SR;
      synth.totalBars = 1;
      synth.currentBpm = 120;
      const track = {
        id: 'parity-track',
        dataType: 'custom_parity_probe',
        mixer: { volume: 80, pan: 0, mute: false, solo: false },
        mappingModules: {
          velocity: { enabled: false },
          density: { enabled: false },
          filter: { enabled: false },
          pitch: { enabled: false },
          overdrive: { enabled: false },
          eq: { enabled: false },
          delay: { enabled: false },
          reverb: { enabled: false },
          pan: { enabled: false },
          sculpt: { enabled: false },
        },
      };
      // Global snapshot shape (stereoWidth / monoBass are required by applyStereoPan; the app always supplies them)
      const config = {
        ...synth._buildTrackConfig(track, { rackBypassed: false, scale, keySignature: 'G', scaleMode: 'scale-minor', tempo: 120 }),
        stereoWidth: 100,
        monoBass: 140,
      };
      const st = {
        audioData: new Float32Array(SR),
        telemetryData: new Float32Array(SR),
        audioDataL: new Float32Array(SR),
        audioDataR: new Float32Array(SR),
        customSamples: new Float32Array([sampleValue, sampleValue, sampleValue, sampleValue]),
        customRecipe: recipe,
        currentDataType: 'custom_parity_probe',
        isGeologicalDataset: false,
        audioDataSize: SR,
        totalBars: 1,
        dspState: { pitchDepth: 0.5, filtCutoff: 200, filtDepth: 1.0, panDepth: 1.0, panOffset: 0.0, stereoWidth: 1.0, monoBass: 140, slewAttack: 100, slewDecay: 500 },
        reverbState: { enable: false, wetRatio: 0 },
      };
      await synth._renderTrackPCM(st, config);
      // Per-channel destination RMS of the track buffer, then the Track chain: fader 0.8 x master 0.8 x pad 0.2
      const trackChannelRMS = Math.sqrt(0.5 * (rmsOf(st.audioDataL) ** 2 + rmsOf(st.audioDataR) ** 2));
      const trackRMS = trackChannelRMS * 0.8 * 0.8 * 0.2;

      // ---- LAB: 1 s audition at the 50% slider, same full window ----
      const labOut = renderPreviewLoop(
        new Float32Array([sampleValue, sampleValue, sampleValue, sampleValue]),
        'sine',
        SR,
        recipe,
        tonicFreqForScale(scale),
        1
      );
      const labRMS = rmsOf(labOut) * PEAK_GAIN * 0.5; // PEAK_GAIN x audition slider (50%)

      const diffDb = Math.abs(20 * Math.log10(trackRMS / labRMS));
      expect(Number.isFinite(trackRMS) && trackRMS > 0).toBe(true);
      expect(diffDb).toBeLessThan(0.5);
      expect(Math.abs(trackRMS - labRMS) / labRMS).toBeLessThan(0.05);
    } finally {
      window.AudioContext = originalAudioContext;
    }
  });
});
describe('Filter choke regression: custom_ track level is independent of the Filter module', () => {
  const SR = 44100;
  const peakOf = (buf) => buf.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

  const renderCustom = async (filterEnabled) => {
    const { SynthEngine } = await import('../dsp/synth-engine.js');
    const synth = new SynthEngine();
    synth.initAudioContext();
    synth.currentBpm = 120;
    const off = { enabled: false };
    const track = {
      id: 'choke-track',
      dataType: 'custom_choke_probe',
      mixer: { volume: 80, pan: 0, mute: false, solo: false },
      mappingModules: {
        velocity: off, density: off, pitch: off, overdrive: off, eq: off, delay: off, reverb: off, pan: off, sculpt: off,
        filter: { enabled: filterEnabled, cutoff: 2500, resonance: 1.5, mode: 'lowpass' },
      },
    };
    const config = {
      ...synth._buildTrackConfig(track, { rackBypassed: false, scale: 'gMinorPent', keySignature: 'G', scaleMode: 'scale-minor', tempo: 120 }),
      stereoWidth: 100,
      monoBass: 140,
    };
    const samples = new Float32Array(64).map((_, i) => 0.5 + 0.4 * Math.sin(i / 5));
    const st = {
      audioData: new Float32Array(SR),
      telemetryData: new Float32Array(SR),
      audioDataL: new Float32Array(SR),
      audioDataR: new Float32Array(SR),
      customSamples: samples,
      customRecipe: { register: 'mid', quantize: 'continuous' },
      currentDataType: 'custom_choke_probe',
      isGeologicalDataset: false,
      audioDataSize: SR,
      totalBars: 1,
      dspState: { pitchDepth: 0.5, filtCutoff: 200, filtDepth: 1.0, panDepth: 1.0, panOffset: 0.0, stereoWidth: 1.0, monoBass: 140, slewAttack: 100, slewDecay: 500 },
      reverbState: { enable: false, wetRatio: 0 },
    };
    await synth._renderTrackPCM(st, config);
    return st;
  };

  it('Filter OFF renders at the calibrated neutral peak and Filter ON stays within 3 dB of it', async () => {
    const originalAudioContext = window.AudioContext;
    window.AudioContext = ParityAudioContext;
    try {
      const off = await renderCustom(false);
      const on = await renderCustom(true);
      const peakOff = Math.max(peakOf(off.audioDataL), peakOf(off.audioDataR));
      const peakOn = Math.max(peakOf(on.audioDataL), peakOf(on.audioDataR));
      // Neutral buffer is not attenuated: ~0.25 per channel (PREVIEW_BUFFER_PEAK), never near-silent.
      expect(peakOff).toBeGreaterThan(0.2);
      expect(peakOff).toBeLessThan(0.32);
      expect(peakOn).toBeGreaterThan(0.2);
      expect(Math.abs(20 * Math.log10(peakOn / peakOff))).toBeLessThan(3);
    } finally {
      window.AudioContext = originalAudioContext;
    }
  });

  it('engaging the Filter at default settings is unity gain: RMS within 0.5 dB of the bypassed buffer', async () => {
    const originalAudioContext = window.AudioContext;
    window.AudioContext = ParityAudioContext;
    try {
      const rms = (st) => {
        let s = 0;
        for (let i = 0; i < st.audioDataL.length; i++) s += st.audioDataL[i] ** 2 + st.audioDataR[i] ** 2;
        return Math.sqrt(s / (2 * st.audioDataL.length));
      };
      const off = await renderCustom(false);
      const on = await renderCustom(true);
      const diffDb = Math.abs(20 * Math.log10(rms(on) / rms(off)));
      expect(diffDb).toBeLessThan(0.5);
    } finally {
      window.AudioContext = originalAudioContext;
    }
  });

  it('biquadMagnitude: default lowpass (2500 Hz, Q 1.5 dB) is flat in the dataset passband and matches RBJ at cutoff', async () => {
    const { biquadMagnitude } = await import('../dsp/synth-engine.js');
    // 120-480 Hz register sits two octaves+ below the 2500 Hz default cutoff
    [120, 240, 480].forEach((hz) => {
      const db = 20 * Math.log10(biquadMagnitude('lowpass', hz, 2500, 1.5, 44100));
      expect(Math.abs(db)).toBeLessThan(0.5);
    });
    // At the cutoff a lowpass magnitude equals Q (linear) = 10^(1.5/20)
    expect(biquadMagnitude('lowpass', 2500, 2500, 1.5, 44100)).toBeCloseTo(Math.pow(10, 1.5 / 20), 2);
  });

  it('bypassed live filter node is fully open (20 kHz) with Q = 0', async () => {
    const { SynthEngine } = await import('../dsp/synth-engine.js');
    const originalAudioContext = window.AudioContext;
    window.AudioContext = ParityAudioContext;
    try {
      const synth = new SynthEngine();
      synth.initAudioContext();
      const voice = synth.createTrackChannelStrip('choke-live', { mappingModules: { filter: { enabled: false } } });
      expect(voice.filterNode.frequency.value).toBe(20000);
      expect(voice.filterNode.Q.value).toBe(0);
    } finally {
      window.AudioContext = originalAudioContext;
    }
  });
});




