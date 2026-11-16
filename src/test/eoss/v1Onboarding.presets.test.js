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

describe('v1 Onboarding Pt2: 24-preset factory library', () => {
  it('ships exactly 24 curated factory presets', () => {
    expect(Object.keys(FACTORY_GLOBAL_PRESETS).length).toBe(24);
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

describe('v1 Onboarding Pt2: Celestial Bird OnLoad default', () => {
  beforeEach(() => {
    useAppStore.getState().applyGlobalPreset(DEFAULT_GLOBAL_PRESET_KEY);
  });

  it('is the boot default preset and uses 90 BPM / 8 bars / C Minor Pentatonic', () => {
    expect(DEFAULT_GLOBAL_PRESET_KEY).toBe('01-celestial-bird');
    const s = useAppStore.getState();
    expect(s.globalPresetKey).toBe('01-celestial-bird');
    expect(s.bpm).toBe(90);
    expect(s.totalBars).toBe(8);
    expect(s.scale).toBe('cMinorPent');
  });

  it('uses the gw-200115 single-track patch with the exact master bus values', () => {
    const s = useAppStore.getState();
    expect(s.tracks.length).toBe(1);
    expect(s.tracks[0].dataType).toBe('gw-200115');
    expect(s.tracks[0].toneIndex).toBe(3);
    expect(s.tracks[0].mixer.tilt).toBe(42);
    expect(s.masterBus.thresh).toBe(-31.5);
    expect(s.masterBus.ceil).toBe(-3.073);
    expect(s.masterBus.width).toBe(1.52);
    expect(s.masterBus.mono).toBe(148.5);
  });
});

describe('v1 Onboarding Pt2: 09 Interstellar Ensemble preservation', () => {
  it('keeps the original 3-track flagship groove intact', () => {
    useAppStore.getState().applyGlobalPreset('09-interstellar-ensemble');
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
