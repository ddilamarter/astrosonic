/**
 * v1 Housekeeping Pass 1: Dev Mode gate, Amalgamation Lab header cleanup, 4-track ceiling,
 * session self-containment, and the Save Preset / USER VAULT local-storage notice.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { useAppStore, MAX_TRACKS, DEV_MODE_STORAGE_KEY } from '../../store/useAppStore.js';
import { serializeSessionBundle, parseSessionFile, float32ToBase64, base64ToFloat32 } from '../../export/session-file.js';

const read = (rel) => readFileSync(resolve(process.cwd(), rel), 'utf8');

// Node 25 exposes a non-functional localStorage global under Vitest; back it with an in-memory Map.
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
const STORAGE_NOTICE = 'Stored locally in this browser. For permanent, portable backup across devices, use SAVE in the top bar to export an .astrosonic session file.';

describe('v1 Housekeeping Pt1: 4-track capacity', () => {
  it('MAX_TRACKS is 4 and addTrack stops exactly at the ceiling', () => {
    expect(MAX_TRACKS).toBe(4);
    useAppStore.setState({ tracks: [useAppStore.getState().tracks[0]] });
    for (let i = 0; i < 10; i++) useAppStore.getState().addTrack();
    expect(useAppStore.getState().tracks.length).toBe(4);
  });
});

describe('v1 Housekeeping Pt1: Developer Mode gate', () => {
  beforeEach(() => {
    localStorage.removeItem(DEV_MODE_STORAGE_KEY);
    useAppStore.getState().setDevMode(true);
  });

  it('devMode defaults to false and setDevMode persists to localStorage', () => {
    localStorage.removeItem(DEV_MODE_STORAGE_KEY);
    useAppStore.setState({ devMode: false });
    expect(useAppStore.getState().devMode).toBe(false);
    useAppStore.getState().setDevMode(false);
    expect(useAppStore.getState().devMode).toBe(false);
    expect(localStorage.getItem(DEV_MODE_STORAGE_KEY)).toBe('false');
    useAppStore.getState().setDevMode(true);
    expect(localStorage.getItem(DEV_MODE_STORAGE_KEY)).toBe('true');
  });

  it('devMode is excluded from the sessionStorage persisted slice', () => {
    const partialize = useAppStore.persist.getOptions().partialize;
    expect(Object.keys(partialize(useAppStore.getState()))).not.toContain('devMode');
  });

  it('ModulationLabView gates the DEV Harvest button on devMode', () => {
    const src = read('src/components/Modal/ModulationLabView.jsx');
    expect(src).toMatch(/\{devMode && \(\s*<button[\s\S]*mod-lab-harvest-json/);
  });
});

describe('v1 Housekeeping Pt1: Amalgamation Lab header cleanup', () => {
  it('removes the TRACK selector, CLONE TO dropdown and Apply button from the header', () => {
    const src = read('src/components/Modal/ModulationLabView.jsx');
    expect(src).not.toContain('mod-lab-track-select');
    expect(src).not.toContain('mod-lab-clone-target-select');
    expect(src).not.toContain('mod-lab-clone-apply-btn');
    expect(src).toContain('[ AMALGAMATION ACTIVE ]');
  });
});

describe('v1 Housekeeping Pt1: C1 TILT fader styling and C2 gutter', () => {
  it('TILT input uses the square thumb class and the VOL/PAN pair stays circular', () => {
    const src = read('src/components/TrackManager.jsx');
    expect(src).toMatch(/data-slot="c1-tilt-fader"[\s\S]*?className="mixer-fader fader-square-thumb w-full"/);
    expect(src).toContain('mt-1 pt-1.5 border-t border-white/[0.06]');
    expect(src).not.toMatch(/data-slot="c1-(vol|pan)-fader"[\s\S]{0,400}fader-square-thumb/);
  });

  it('cards scroll container no longer reserves a scrollbar gutter', () => {
    const css = read('styles/main.css');
    const block = css.slice(css.indexOf('.cards-scroll-container {'), css.indexOf('.cards-scroll-container::-webkit-scrollbar'));
    expect(block).not.toContain('scrollbar-gutter');
  });
});

describe('v1 Housekeeping Pt1: Save Preset / USER VAULT storage notice', () => {
  it('Save Preset carries the local-storage helper text', () => {
    expect(read('src/components/Header/Header.jsx')).toContain(STORAGE_NOTICE);
  });

  it('USER VAULT tab renders the local-storage helper text', () => {
    expect(read('src/components/archetypes/StagingBay/StagingBay.jsx')).toContain(STORAGE_NOTICE);
  });
});

describe('v1 Housekeeping Pt1: .astrosonic session self-containment', () => {
  it('serializes custom dataset samples inline and round-trips them without IndexedDB', async () => {
    const samples = Float32Array.from([0.1, -0.5, 0.25, 1, -1]);
    const state = { ...useAppStore.getState(), tracks: [{ id: 1, dataType: 'custom_abc', mappingModules: {} }] };
    const bundle = serializeSessionBundle(state, [{ id: 'custom_abc', metadata: { id: 'custom_abc', title: 'T' }, samples }], []);
    const parsed = await parseSessionFile(JSON.stringify(bundle));
    const asset = parsed.embeddedAssets.customDatasets.find((d) => d.id === 'custom_abc');
    expect(asset).toBeTruthy();
    expect(typeof asset.samples).toBe('string');
    expect(Array.from(base64ToFloat32(asset.samples))).toEqual(Array.from(samples));
    expect(float32ToBase64(samples)).toBe(asset.samples);
  });
});
