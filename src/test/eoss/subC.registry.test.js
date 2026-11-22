/**
 * Sub-C EOSS: registry + dataset-resolution contract.
 * Validates the 10 C2 modules and the Amalgamation Lab against MODULE_REGISTRY and telemetryLoader.
 */
import { describe, it, expect } from 'vitest';
import { MODULE_REGISTRY } from '../../constants/moduleRegistry.js';
import { resolveDatasetId, getStockSamples } from '../../data/telemetryLoader.js';
import { useAppStore } from '../../store/useAppStore.js';

// C2-01..C2-09 in rack order (matches the bypass-matrix iteration order). 01 SCULPT is retired.
const C2_MODULES = Object.freeze([
  ['C2-01', 'pitch'], ['C2-02', 'velocity'], ['C2-03', 'filter'], ['C2-04', 'overdrive'],
  ['C2-05', 'eq'], ['C2-06', 'pan'], ['C2-07', 'delay'], ['C2-08', 'density'], ['C2-09', 'reverb']
]);

describe('Sub-C EOSS registry: C2 modules', () => {
  it('registers exactly the 9 C2 module keys (sculpt retired)', () => {
    const keys = Object.keys(MODULE_REGISTRY).sort();
    const expected = C2_MODULES.map(([, key]) => key).sort();
    expect(keys).toEqual(expected);
    expect(keys.length).toBe(9);
    expect(keys).not.toContain('sculpt');
  });

  it.each(C2_MODULES)('%s (%s) has a well-formed MODULE_REGISTRY entry', (_label, key) => {
    const entry = MODULE_REGISTRY[key];
    expect(entry).toBeDefined();
    expect(entry.key).toBe(key);
    expect(typeof entry.id).toBe('string');
    expect(entry.id.length).toBeGreaterThan(0);
    expect(typeof entry.title).toBe('string');
    expect(entry.title.length).toBeGreaterThan(0);
    expect(typeof entry.hasMode).toBe('boolean');
  });

  it('is frozen (immutable single source of truth)', () => {
    expect(Object.isFrozen(MODULE_REGISTRY)).toBe(true);
    expect(Object.isFrozen(MODULE_REGISTRY.pitch)).toBe(true);
  });
});

describe('Sub-C EOSS registry: Amalgamation Lab', () => {
  it('is not a MODULE_REGISTRY key; its master power lives in the store as a volatile toggle', () => {
    expect(MODULE_REGISTRY.amalgamation).toBeUndefined();
    const state = useAppStore.getState();
    expect(typeof state.amalgamationEnabled).toBe('boolean');
    expect(typeof state.toggleAmalgamationEnabled).toBe('function');
  });

  it('toggleAmalgamationEnabled flips the master A/B state and restores it', () => {
    const initial = useAppStore.getState().amalgamationEnabled;
    useAppStore.getState().toggleAmalgamationEnabled();
    expect(useAppStore.getState().amalgamationEnabled).toBe(!initial);
    useAppStore.getState().toggleAmalgamationEnabled();
    expect(useAppStore.getState().amalgamationEnabled).toBe(initial);
  });
});

describe('Sub-C EOSS registry: telemetryLoader canonical + legacy ids', () => {
  it('resolves legacy pulsar-vela and cmb-planck to canonical ids', () => {
    expect(resolveDatasetId('pulsar-vela')).toBe('psr-vela');
    expect(resolveDatasetId('cmb-planck')).toBe('cosmo-cmb');
  });

  it('passes canonical ids through unchanged', () => {
    expect(resolveDatasetId('psr-vela')).toBe('psr-vela');
    expect(resolveDatasetId('cosmo-cmb')).toBe('cosmo-cmb');
  });

  it('returns unknown ids unchanged', () => {
    expect(resolveDatasetId('no-such-dataset')).toBe('no-such-dataset');
  });

  it('getStockSamples(legacy) returns the same normalized series as the canonical id', () => {
    const canonical = getStockSamples('psr-vela');
    const legacy = getStockSamples('pulsar-vela');
    expect(canonical).not.toBeNull();
    expect(legacy).not.toBeNull();
    expect(legacy.length).toBe(canonical.length);
    expect(legacy.length).toBeGreaterThan(0);
    for (let i = 0; i < canonical.length; i++) {
      if (legacy[i] !== canonical[i]) throw new Error(`legacy/canonical mismatch at index ${i}`);
    }
  });

  it('getStockSamples output is normalized to [0, 1]', () => {
    const samples = getStockSamples('psr-vela');
    let min = Infinity;
    let max = -Infinity;
    for (let i = 0; i < samples.length; i++) {
      if (samples[i] < min) min = samples[i];
      if (samples[i] > max) max = samples[i];
    }
    expect(min).toBeGreaterThanOrEqual(0);
    expect(max).toBeLessThanOrEqual(1);
  });

  it('getStockSamples returns null for an unknown id', () => {
    expect(getStockSamples('no-such-dataset')).toBeNull();
  });
});
