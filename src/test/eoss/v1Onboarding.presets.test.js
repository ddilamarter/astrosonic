/**
 * v1.0 Onboarding Pass 2: 24-preset factory library, Celestial Bird OnLoad default, and devMode default.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { useAppStore, DEV_MODE_STORAGE_KEY } from '../../store/useAppStore.js';
import { FACTORY_GLOBAL_PRESETS, DEFAULT_GLOBAL_PRESET_KEY } from '../../constants/factoryPresets.js';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { resolveDatasetId } from '../../data/telemetryLoader.js';

const REGISTRY_IDS = new Set(
  JSON.parse(readFileSync(resolve(process.cwd(), 'src/data/telemetryRegistry.json'), 'utf8')).map((d) => d.id)
);

const memoryStorage = () => {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    clear: () => m.clear(),
  };
};
globalThis.localStorage = memoryStorage();

describe('v1 Onboarding Pt2: 26-preset factory library', () => {
  it('ships exactly 26 curated factory presets', () => {
    expect(Object.keys(FACTORY_GLOBAL_PRESETS).length).toBe(26);
  });

  it('every preset references only valid registry dataset IDs', () => {
    for (const [key, preset] of Object.entries(FACTORY_GLOBAL_PRESETS)) {
      expect(preset.tracks.length, key).toBeGreaterThan(0);
      for (const t of preset.tracks) {
        expect(REGISTRY_IDS.has(resolveDatasetId(t.dataType)), `${key} -> ${t.dataType}`).toBe(true);
      }
    }
  });

  it('every preset loads cleanly via applyGlobalPreset', () => {
    for (const key of Object.keys(FACTORY_GLOBAL_PRESETS)) {
      useAppStore.getState().applyGlobalPreset(key);
      const s = useAppStore.getState();
      expect(s.globalPresetKey, key).toBe(key);
      expect(s.tracks.length, key).toBeGreaterThan(0);
      expect(s.tracks.length, key).toBeLessThanOrEqual(4);
    }
  });
});

describe('v1 Onboarding Pt2: 01 Battlefield Crackle OnLoad default', () => {
  beforeEach(() => {
    useAppStore.getState().applyGlobalPreset(DEFAULT_GLOBAL_PRESET_KEY);
  });

  it('is the boot default preset and uses 110 BPM / 16 bars / A Minor', () => {
    expect(DEFAULT_GLOBAL_PRESET_KEY).toBe('01-battlefield-crackle');
    const s = useAppStore.getState();
    expect(s.globalPresetKey).toBe('01-battlefield-crackle');
    expect(s.bpm).toBe(110);
    expect(s.totalBars).toBe(16);
    expect(s.scale).toBe('aMinor');
  });

  it('uses the psr-vela single-track patch with the session master bus values', () => {
    const s = useAppStore.getState();
    expect(s.tracks.length).toBe(1);
    expect(s.tracks[0].dataType).toBe('psr-vela');
    expect(s.tracks[0].toneIndex).toBe(1);
    expect(s.tracks[0].mixer.tilt).toBe(0);
    expect(s.masterBus.thresh).toBeCloseTo(-36, 3);
    expect(s.masterBus.ceil).toBeCloseTo(-2.5715, 3);
    expect(s.masterBus.width).toBeCloseTo(1.23, 3);
    expect(s.masterBus.mono).toBe(0);
    expect(s.masterLimiterMode).toBe('warm');
  });
});

describe('v1 Onboarding Pt2: 02 Beat Juice multi-track preservation', () => {
  it('keeps the 3-track session groove intact', () => {
    useAppStore.getState().applyGlobalPreset('02-beat-juice');
    const s = useAppStore.getState();
    expect(s.tracks.length).toBe(3);
    expect(s.tracks.map((t) => t.dataType)).toEqual(['psr-vela', 'gw-150914', 'exo-kepler186f']);
  });
});

describe('v1 Onboarding Pt2: public devMode default', () => {
  it('devMode is false when no localStorage override exists', () => {
    localStorage.removeItem(DEV_MODE_STORAGE_KEY);
    expect(FACTORY_GLOBAL_PRESETS).toBeTruthy();
    expect(useAppStore.getState().devMode).toBe(false);
  });
});
