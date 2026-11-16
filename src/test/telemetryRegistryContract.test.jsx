import React from 'react';
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { render, act, fireEvent } from '@testing-library/react';
import {
  STOCK_CATEGORIES,
  STOCK_TARGETS,
  LEGACY_DATASET_ALIASES,
  loadStockDataset,
  resolveDatasetId,
  getStockSamples
} from '../data/telemetryLoader.js';
import { useAppStore } from '../store/useAppStore.js';
import { ObservatoryModal } from '../components/Modal/ObservatoryModal.jsx';
import { STATIC_DATASET_GROUPS } from '../components/Library/DatasetLibrary.jsx';

HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => {} });

const EXPECTED_CATEGORY_LABELS = [
  'Pulsars & Magnetars',
  'Gravitational Waves',
  'Exoplanet Transits',
  'Solar & Heliophysics',
  'Cosmological Surveys',
  'Orbital Resonances'
];

describe('telemetryRegistry contract: canonical stock targets', () => {
  it('exposes 24 targets across the 6 locked categories (4 each)', () => {
    expect(STOCK_TARGETS).toHaveLength(24);
    expect(STOCK_CATEGORIES.map((c) => c.label)).toEqual(EXPECTED_CATEGORY_LABELS);
    STOCK_CATEGORIES.forEach((c) => {
      expect(STOCK_TARGETS.filter((t) => t.category === c.id)).toHaveLength(4);
    });
  });

  it('all 24 targets load with 1,024 points and the full return shape', () => {
    STOCK_TARGETS.forEach((t) => {
      const ds = loadStockDataset(t.id);
      expect(ds, t.id).not.toBeNull();
      expect(ds.id).toBe(t.id);
      expect(ds.name).toBeTruthy();
      expect(ds.categoryLabel).toBeTruthy();
      expect(ds.datapoints, t.id).toHaveLength(1024);
      expect(ds.metrics.sampleCount).toBe(1024);
      expect(ds.metrics.domainUnit).toBeTruthy();
      expect(ds.metrics.valueRange).toHaveLength(2);
      expect(Object.keys(ds.provenance).sort()).toEqual(
        ['archiveUrl', 'instrument', 'observationDate', 'observatory', 'scienceBlurb']
      );
    });
  });

  it('every target has non-empty provenance.observatory and provenance.scienceBlurb', () => {
    STOCK_TARGETS.forEach((t) => {
      const { provenance } = loadStockDataset(t.id);
      expect(provenance.observatory.trim().length, t.id).toBeGreaterThan(0);
      expect(provenance.scienceBlurb.trim().length, t.id).toBeGreaterThan(0);
    });
  });

  it('every target bakes a valid archetype (and periodMs for pulse-train)', () => {
    const EXPECTED = {
      'pulsars-magnetars': 'pulse-train',
      'gravitational-waves': 'event-sweep',
      'exoplanet-transits': 'event-sweep',
      'solar-heliophysics': 'event-sweep',
      'cosmological-surveys': 'wavetable',
      'orbital-resonances': 'wavetable'
    };
    STOCK_TARGETS.forEach((t) => {
      const ds = loadStockDataset(t.id);
      expect(['pulse-train', 'event-sweep', 'wavetable'], t.id).toContain(ds.archetype);
      expect(ds.archetype, t.id).toBe(EXPECTED[t.category]);
      if (ds.archetype === 'pulse-train') expect(ds.periodMs, t.id).toBeGreaterThan(0);
    });
    expect(loadStockDataset('psr-vela').periodMs).toBe(89.3);
    expect(loadStockDataset('psr-crab').periodMs).toBe(33.5);
    expect(loadStockDataset('psr-b1913').periodMs).toBe(59.03);
    expect(loadStockDataset('mag-sgr1806').periodMs).toBe(120);
  });

  it('setTrackDataType copies the baked archetype + periodMs onto the track', () => {
    const st = useAppStore.getState();
    const id = st.tracks[0].id;
    st.setTrackDataType(id, 'cosmo-cmb');
    expect(useAppStore.getState().tracks.find((t) => t.id === id).archetype).toBe('wavetable');
    st.setTrackDataType(id, 'psr-crab');
    const tr = useAppStore.getState().tracks.find((t) => t.id === id);
    expect(tr.archetype).toBe('pulse-train');
    expect(tr.periodMs).toBe(33.5);
  });

  it('contains zero NaN / null / non-finite values across all 24 targets', () => {
    STOCK_TARGETS.forEach((t) => {
      loadStockDataset(t.id).datapoints.forEach((v, i) => {
        expect(typeof v, `${t.id}[${i}]`).toBe('number');
        expect(Number.isFinite(v), `${t.id}[${i}]`).toBe(true);
      });
      const samples = getStockSamples(t.id);
      expect(samples).toHaveLength(1024);
      expect(samples.every((v) => v >= 0 && v <= 1)).toBe(true);
    });
  });

  it('returns null for unknown ids', () => {
    expect(loadStockDataset('custom_nope')).toBeNull();
  });
});

describe('telemetryRegistry contract: legacy id aliasing', () => {
  it('every legacy alias resolves to a loadable canonical target', () => {
    Object.entries(LEGACY_DATASET_ALIASES).forEach(([legacy, canonical]) => {
      expect(resolveDatasetId(legacy)).toBe(canonical);
      expect(loadStockDataset(legacy).id).toBe(canonical);
    });
    expect(loadStockDataset('pulsar-vela').id).toBe('psr-vela');
    expect(loadStockDataset('pulsar-crab').id).toBe('psr-crab');
  });

  it('store tracks carry datapoints + provenance, and legacy ids are normalized on assignment', () => {
    const st = useAppStore.getState();
    const track = st.tracks[0];
    expect(track.datapoints).toHaveLength(1024);
    expect(track.provenance.observatory).toBeTruthy();

    st.setTrackDataType(track.id, 'pulsar-vela');
    const after = useAppStore.getState().tracks.find((t) => t.id === track.id);
    expect(after.dataType).toBe('psr-vela');
    expect(after.datapoints).toHaveLength(1024);
    expect(after.points).toBe(after.datapoints);
    expect(after.telemetryData).toBe(after.datapoints);

    st.setTrackDataType(track.id, 'gw-170817');
    const gw = useAppStore.getState().tracks.find((t) => t.id === track.id);
    expect(gw.provenance.scienceBlurb).toBe(loadStockDataset('gw-170817').provenance.scienceBlurb);
  });
});

describe('telemetryRegistry contract: pickers', () => {
  beforeAll(() => { vi.stubGlobal('indexedDB', undefined); });
  afterAll(() => { vi.unstubAllGlobals(); });

  it('STATIC_DATASET_GROUPS lists all 24 targets under the 6 categories', () => {
    expect(STATIC_DATASET_GROUPS.map((g) => g.category)).toEqual(EXPECTED_CATEGORY_LABELS);
    expect(STATIC_DATASET_GROUPS.flatMap((g) => g.items)).toHaveLength(24);
  });

  it('ObservatoryModal renders 24 stock cards in 6 categories with metadata and both actions', () => {
    const { container } = render(<ObservatoryModal onClose={() => {}} />);
    const cards = container.querySelectorAll('[data-slot="observatory-stock-card"]');
    expect(cards).toHaveLength(24);
    EXPECTED_CATEGORY_LABELS.forEach((l) => expect(container.textContent).toContain(l));
    cards.forEach((card) => {
      ['Observatory:', 'Instrument:', 'Date:', 'Archive URL:', 'Science Blurb:'].forEach((k) =>
        expect(card.textContent).toContain(k));
      expect(card.querySelector('[data-slot="observatory-load-track-btn"]').textContent).toMatch(/\[ Load to (Active Track|Track .+) \]/);
      expect(card.querySelector('[data-slot="observatory-test-sanitizer-btn"]').textContent).toContain('Test in Sanitizer');
    });
  });

  it('Test in Sanitizer clones the stock target into ingestDraft and routes it to the unified Observatory sanitizer', () => {
    act(() => {
      useAppStore.getState().openFloatingLab('OBSERVATORY');
    });
    const { container } = render(<ObservatoryModal onClose={() => {}} />);
    const card = container.querySelector('[data-slot="observatory-stock-card"][data-dataset-id="psr-vela"]');
    act(() => { fireEvent.click(card.querySelector('[data-slot="observatory-test-sanitizer-btn"]')); });
    const st = useAppStore.getState();
    expect(st.ingestDraft.points).toHaveLength(1024);
    expect(st.ingestDraft.name).toBe(`${loadStockDataset('psr-vela').name} (Sanitizer Test)`);
    expect(st.ingestDraft.archetype).toBe('pulse-train');
    expect(st.floatingLabs.OBSERVATORY.open).toBe(true);
    expect(st.floatingLabs.OBSERVATORY.payload).toEqual({ view: 'sanitizer' });
    expect(st.floatingLabs.INGEST).toBeUndefined();
    act(() => { st.clearIngestDraft(); st.closeFloatingLab('OBSERVATORY'); });
  });
});
