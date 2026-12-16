import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import REGISTRY from '../data/telemetryRegistry.json';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SYNTH_ENGINE_PATH = path.resolve(HERE, '../dsp/synth-engine.js');
const VALID_ORIGINS = ['observed_archive', 'physical_model'];

describe('dataIntegrity contract: telemetry registry provenance', () => {
  it('exposes 24 registry entries', () => {
    expect(Array.isArray(REGISTRY)).toBe(true);
    expect(REGISTRY).toHaveLength(24);
  });

  it('every entry has 1,024 finite numeric points', () => {
    REGISTRY.forEach((entry) => {
      expect(Array.isArray(entry.points), entry.id).toBe(true);
      expect(entry.points, entry.id).toHaveLength(1024);
      entry.points.forEach((v, i) => {
        expect(typeof v, `${entry.id}[${i}]`).toBe('number');
        expect(Number.isFinite(v), `${entry.id}[${i}]`).toBe(true);
      });
    });
  });

  it('every entry declares a valid dataOrigin', () => {
    REGISTRY.forEach((entry) => {
      expect(VALID_ORIGINS, entry.id).toContain(entry.dataOrigin);
    });
  });

  it('isAuthenticTelemetry is a boolean on every entry', () => {
    REGISTRY.forEach((entry) => {
      expect(typeof entry.metrics.isAuthenticTelemetry, entry.id).toBe('boolean');
    });
  });

  it('every observed_archive entry carries a real https archiveUrl', () => {
    REGISTRY.filter((entry) => entry.dataOrigin === 'observed_archive').forEach((entry) => {
      expect(entry.provenance.archiveUrl, entry.id).toMatch(/^https:\/\//);
    });
  });

  it('isAuthenticTelemetry === true if and only if dataOrigin === observed_archive', () => {
    REGISTRY.forEach((entry) => {
      const authentic = entry.metrics.isAuthenticTelemetry === true;
      const observed = entry.dataOrigin === 'observed_archive';
      expect(authentic, entry.id).toBe(observed);
    });
  });
});

describe('dataIntegrity contract: synth-engine synthetic dataset branches', () => {
  const source = fs.readFileSync(SYNTH_ENGINE_PATH, 'utf-8');

  it('contains no relativisticChirp synthetic generator', () => {
    expect(source).not.toMatch(/relativisticChirp/);
  });

  it('contains no subDrone synthetic generator', () => {
    expect(source).not.toMatch(/subDrone/);
  });

  it('has no dedicated smbh-perseus or quasar-3c273 generator branches', () => {
    expect(source).not.toMatch(/currentDataType === 'smbh-perseus'/);
    expect(source).not.toMatch(/currentDataType === 'quasar-3c273'/);
  });
});
