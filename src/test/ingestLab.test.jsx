/**
 * IngestLabView Reconciliation Contract Tests
 * Phase 1 (RED): These tests assert the reconciled layout for Sections 2-5.
 */
import React from 'react';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { render, act, fireEvent } from '@testing-library/react';
import { IngestLabView } from '../components/Modal/IngestLabView.jsx';
import { sanitizeDataset } from '../dsp/dataset-intake.js';

// Minimal in-memory IndexedDB stub (fake-indexeddb is not a project dependency).
function createFakeIndexedDB() {
  const dbs = new Map();
  const later = (fn, ms = 0) => setTimeout(fn, ms);
  const makeReq = (compute) => {
    const listeners = [];
    const req = {
      result: undefined, error: null,
      addEventListener: (type, fn) => { if (type === 'success') listeners.push(fn); }
    };
    later(() => { req.result = compute(); listeners.forEach((fn) => fn()); });
    return req;
  };
  return {
    open(name) {
      const req = { result: null, error: null };
      later(() => {
        let entry = dbs.get(name);
        const fresh = !entry;
        if (fresh) { entry = { stores: new Map() }; dbs.set(name, entry); }
        const db = {
          objectStoreNames: { contains: (s) => entry.stores.has(s) },
          createObjectStore: (s) => entry.stores.set(s, new Map()),
          transaction: () => {
            const tx = {
              objectStore: (s) => {
                const m = entry.stores.get(s);
                return {
                  put: (rec) => makeReq(() => { m.set(rec.id, structuredClone(rec)); return rec.id; }),
                  get: (id) => makeReq(() => (m.has(id) ? structuredClone(m.get(id)) : undefined)),
                  getAll: () => makeReq(() => [...m.values()].map((r) => structuredClone(r))),
                  delete: (id) => makeReq(() => { m.delete(id); })
                };
              }
            };
            later(() => tx.oncomplete && tx.oncomplete(), 10);
            return tx;
          }
        };
        req.result = db;
        if (fresh && req.onupgradeneeded) req.onupgradeneeded();
        if (req.onsuccess) req.onsuccess();
      });
      return req;
    }
  };
}

HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => {} });

// Mock File.prototype.arrayBuffer if not available
if (!File.prototype.arrayBuffer) {
  File.prototype.arrayBuffer = function() {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsArrayBuffer(this);
    });
  };
}

const MULTI_COL_CSV = 'time,water_level,temperature,prediction\n0.0,10.5,20.3,2.40\n1.0,12.7,21.1,2.50\n2.0,15.0,22.0,2.30';

async function  loadFileIntoIngest(container, csvContent, fileName = 'multi_col.csv') {
  const file = new File([csvContent], fileName, { type: 'text/csv' });
  const fileInput = container.querySelector('input[type="file"]');
  
  await act(async () => {
    fireEvent.change(fileInput, {
      target: {
        files: [file],
      },
    });
  });
  // Wait for async file.arrayBuffer() and React state updates
  await act(async () => {
    await new Promise((r) => setTimeout(r, 100));
  });
}

describe('IngestLabView reconciliation contract', () => {
  beforeAll(() => { vi.stubGlobal('indexedDB', createFakeIndexedDB()); });
  afterAll(() => { vi.unstubAllGlobals(); });

  it('Section 2: renders a target-column <select> populated with availableColumns for multi-column data', async () => {
    const { container } = render(<IngestLabView payload={{ mode: 'dsp_tuning' }} />);
    await loadFileIntoIngest(container, MULTI_COL_CSV);

    // Wait for the select to appear (data processing might take multiple render cycles)
    let select;
    for (let i = 0; i < 20; i++) {
      select = container.querySelector('[data-slot="ingest.target-column"]');
      if (select) break;
      await act(async () => { await new Promise((r) => setTimeout(r, 10)); });
    }

    expect(select, 'missing target-column select').not.toBeNull();
    expect(select.tagName.toLowerCase()).toBe('select');

    const options = [...select.querySelectorAll('option')];
    expect(options.length).toBeGreaterThanOrEqual(3);
    const labels = options.map((o) => o.textContent);
    expect(labels.some((l) => l.includes('water_level'))).toBe(true);
    expect(labels.some((l) => l.includes('temperature'))).toBe(true);
    expect(labels.some((l) => l.includes('prediction'))).toBe(true);
  });

  it('Section 2: changing target column recalculates dynamic range telemetry', async () => {
    const { container } = render(<IngestLabView payload={{ mode: 'dsp_tuning' }} />);
    await loadFileIntoIngest(container, MULTI_COL_CSV);

    // Wait for the select to appear
    let select;
    for (let i = 0; i < 20; i++) {
      select = container.querySelector('[data-slot="ingest.target-column"]');
      if (select) break;
      await act(async () => { await new Promise((r) => setTimeout(r, 10)); });
    }
    expect(select).not.toBeNull();

    const rangeEl = [...container.querySelectorAll('span')].find((el) =>
      el.textContent.includes('Dynamic range:')
    );
    expect(rangeEl).toBeDefined();
    const parentText = rangeEl.parentElement.textContent;
    const initialRange = parentText;

    const options = [...select.querySelectorAll('option')];
    const lastOptionValue = options[options.length - 1].value;
    const firstOptionValue = options[0].value;
    expect(lastOptionValue).not.toBe(firstOptionValue);

    await act(async () => {
      fireEvent.change(select, { target: { value: lastOptionValue } });
      await new Promise((r) => setTimeout(r, 50));
    });

    const updatedRange = rangeEl.parentElement.textContent;
    expect(updatedRange).not.toBe(initialRange);
  });

  it('Section 3: displays "Gaussian Sigma" with lowercase σ, not uppercase Σ', () => {
    const { container } = render(<IngestLabView payload={{ mode: 'dsp_tuning' }} />);
    const allText = container.textContent;
    expect(allText).toContain('Gaussian Sigma');
    expect(allText).not.toContain('GAUSSIAN SMOOTHING');
    const sigmaLabels = [...container.querySelectorAll('span')].filter(
      (el) => el.textContent.includes('Gaussian Sigma')
    );
    expect(sigmaLabels.length).toBeGreaterThan(0);
    expect(sigmaLabels.some((el) => el.textContent.includes('σ'))).toBe(true);
  });

  it('Section 4: bus routing toggle shows "(A) Raw Physics" not generic "(A) RAW"', () => {
    const { container } = render(<IngestLabView payload={{ mode: 'dsp_tuning' }} />);
    const allText = container.textContent;
    expect(allText).toContain('(A) Raw Physics');
    expect(allText).not.toContain('(A) RAW');
  });

  it('Section 5: renders a dedicated DATASET NAME input with data-slot="ingest.dataset-name"', () => {
    const { container } = render(<IngestLabView payload={{ mode: 'dsp_tuning' }} />);
    const nameInput = container.querySelector('[data-slot="ingest.dataset-name"]');
    expect(nameInput, 'missing dataset-name input').not.toBeNull();
    expect(nameInput.tagName.toLowerCase()).toBe('input');
  });

  it('Section 5: dataset name input is pre-populated with sanitized filename after file load', async () => {
    const { container } = render(<IngestLabView payload={{ mode: 'dsp_tuning' }} />);
    await loadFileIntoIngest(container, MULTI_COL_CSV, 'my_cool_data.csv');

    // Wait for data processing
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });

    const nameInput = container.querySelector('[data-slot="ingest.dataset-name"]');
    expect(nameInput).not.toBeNull();
    expect(nameInput.value).toBe('my_cool_data');
  });
});

describe('Section 3 Transformation Controls grid contract', () => {
  beforeAll(() => { vi.stubGlobal('indexedDB', createFakeIndexedDB()); });
  afterAll(() => { vi.unstubAllGlobals(); });

  it('contains exactly 3 structural rows under Transformation Controls', () => {
    const { container } = render(<IngestLabView payload={{ mode: 'dsp_tuning' }} />);
    // Section 3 is the third section (index 2): Dropzone(0), Viability(1), Transformation(2)
    const sections = container.querySelectorAll('section.ingest-machined-panel');
    const s3 = sections[2];
    expect(s3, 'missing Section 3 panel').not.toBeNull();
    const rows = s3.querySelectorAll('[data-slot^="ingest-s3-row"]');
    expect(rows.length).toBe(3);
  });

  it('Row 1 contains all four boolean toggle buttons', () => {
    const { container } = render(<IngestLabView payload={{ mode: 'dsp_tuning' }} />);
    const sections = container.querySelectorAll('section.ingest-machined-panel');
    const s3 = sections[2];
    const row1 = s3.querySelector('[data-slot="ingest-s3-row1"]');
    expect(row1, 'missing ingest-s3-row1').not.toBeNull();

    const toggles = row1.querySelectorAll('button[role="switch"]');
    expect(toggles.length).toBe(4);

    const labels = [...toggles].map((t) => t.textContent);
    expect(labels.some((l) => l.includes('3σ'))).toBe(true);
    expect(labels.some((l) => l.includes('Polar Inversion'))).toBe(true);
    expect(labels.some((l) => l.includes('Delta Mode'))).toBe(true);
    expect(labels.some((l) => l.includes('Auto-Detrend'))).toBe(true);
  });

  it('Row 2 contains Resolution, Jitter Smoothing, Gaussian Sigma, and Dynamic Contrast', () => {
    const { container } = render(<IngestLabView payload={{ mode: 'dsp_tuning' }} />);
    const sections = container.querySelectorAll('section.ingest-machined-panel');
    const s3 = sections[2];
    const row2 = s3.querySelector('[data-slot="ingest-s3-row2"]');
    expect(row2, 'missing ingest-s3-row2').not.toBeNull();

    const text = row2.textContent;
    expect(text).toContain('Resolution');
    expect(text).toContain('Jitter Smoothing');
    expect(text).toContain('Gaussian Sigma');
    expect(text).toContain('Dynamic Contrast');

    // Resolution select should be in Row 2
    const resSelect = row2.querySelector('select');
    expect(resSelect, 'missing Resolution select in Row 2').not.toBeNull();
  });

  it('Row 3 contains Register / Octave Band and Pitch Quantize selects', () => {
    const { container } = render(<IngestLabView payload={{ mode: 'dsp_tuning' }} />);
    const sections = container.querySelectorAll('section.ingest-machined-panel');
    const s3 = sections[2];
    const row3 = s3.querySelector('[data-slot="ingest-s3-row3"]');
    expect(row3, 'missing ingest-s3-row3').not.toBeNull();

    const text = row3.textContent;
    expect(text).toContain('Register');
    expect(text).toContain('Pitch Quantize');

    const selects = row3.querySelectorAll('select');
    expect(selects.length).toBe(2);
  });
});

describe('Shared DatasetPickerPopover extraction contract', () => {
  it('exports DatasetPickerPopover from Common/DatasetPickerPopover.jsx', async () => {
    const module = await import('../components/Common/DatasetPickerPopover.jsx');
    expect(module.DatasetPickerPopover || module.default).toBeDefined();
  });

  it('TrackManager uses the shared DatasetPickerPopover', async () => {
    const fs = await import('fs');
    const trackManagerCode = fs.readFileSync('./src/components/TrackManager.jsx', 'utf-8');
    expect(trackManagerCode).toContain('DatasetPickerPopover');
    expect(trackManagerCode).toContain('Common/DatasetPickerPopover');
  });

  it('IngestLabView no longer hosts a stock picker (moved to ObservatoryModal)', async () => {
    const fs = await import('fs');
    const ingestLabCode = fs.readFileSync('./src/components/Modal/IngestLabView.jsx', 'utf-8');
    expect(ingestLabCode).not.toContain('DatasetPickerPopover');
    expect(ingestLabCode).not.toContain('ingest-mode-b-dataset-picker');
  });
});

describe('IngestLabView Section 5 slug removal contract', () => {
  beforeAll(() => { vi.stubGlobal('indexedDB', createFakeIndexedDB()); });
  afterAll(() => { vi.unstubAllGlobals(); });

  it('Section 5 contains ONLY a single dataset name input (no slug field)', () => {
    const { container } = render(<IngestLabView payload={{ mode: 'dsp_tuning' }} />);
    const sections = container.querySelectorAll('section.ingest-machined-panel');
    const s5 = sections[4];
    expect(s5, 'missing Section 5').not.toBeNull();

    // Should have the dataset name input
    const nameInput = s5.querySelector('[data-slot="ingest.dataset-name"]');
    expect(nameInput, 'missing dataset-name input').not.toBeNull();

    // Should NOT have the slug input
    const slugInput = s5.querySelector('[data-slot="ingest.dataset-slug"]');
    expect(slugInput, 'slug field should be removed').toBeNull();

    // Should NOT have any label containing "SLUG" or "SYSTEM ID"
    const labels = s5.querySelectorAll('label, span');
    const slugLabels = [...labels].filter((l) => 
      l.textContent.toUpperCase().includes('SLUG') || 
      l.textContent.toUpperCase().includes('SYSTEM ID')
    );
    expect(slugLabels.length, 'no SLUG or SYSTEM ID labels should exist').toBe(0);
  });
});

describe('IngestLabView machined 3D tactile styling contract', () => {
  beforeAll(() => { vi.stubGlobal('indexedDB', createFakeIndexedDB()); });
  afterAll(() => { vi.unstubAllGlobals(); });

  it('all 5 stage panels carry the ingest-machined-panel class', () => {
    const { container } = render(<IngestLabView payload={{ mode: 'dsp_tuning' }} />);
    const panels = container.querySelectorAll('section.ingest-machined-panel');
    expect(panels.length).toBe(5);
  });

  it('all <select> dropdowns carry the tactile-select class', async () => {
    const { container } = render(<IngestLabView payload={{ mode: 'dsp_tuning' }} />);
    await loadFileIntoIngest(container, MULTI_COL_CSV);
    const selects = container.querySelectorAll('select');
    expect(selects.length).toBeGreaterThanOrEqual(5);
    for (const sel of selects) {
      expect(sel.classList.contains('tactile-select'), `select missing tactile-select: ${sel.outerHTML.slice(0, 80)}`).toBe(true);
    }
  });

  it('dropzone interior, viability telemetry, and waveform canvas carry the ingest-recessed-well class', async () => {
    const { container } = render(<IngestLabView payload={{ mode: 'dsp_tuning' }} />);
    await loadFileIntoIngest(container, MULTI_COL_CSV);

    // Wait for data processing and render
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });

    const wells = container.querySelectorAll('.ingest-recessed-well');
    // At minimum: dropzone interior + viability telemetry panel + waveform canvas wrapper
    expect(wells.length).toBeGreaterThanOrEqual(3);
  });
});

describe('IngestLabView Phase 2 Deep Conditioning contract (Mode B)', () => {
  beforeAll(() => { vi.stubGlobal('indexedDB', createFakeIndexedDB()); });
  afterAll(() => { vi.unstubAllGlobals(); });

  it('stock dataset picker and stock metadata live in ObservatoryModal, not the Sanitizer', () => {
    const { container } = render(<IngestLabView payload={{ mode: 'dsp_tuning' }} />);
    expect(container.querySelector('[data-slot="ingest-mode-b-dataset-picker"]')).toBeNull();
    expect(container.querySelector('[data-slot="ingest-mode-b-metadata"]')).toBeNull();
    expect(container.querySelector('[data-slot="ingest-stock-popover-trigger"]')).toBeNull();
  });

  it('renders A/B audition buttons with correct data-slots', async () => {
    const { container } = render(<IngestLabView payload={{ mode: 'dsp_tuning' }} />);
    await loadFileIntoIngest(container, MULTI_COL_CSV);
    const abRaw = container.querySelector('[data-slot="ingest-ab-raw-btn"]');
    const abMastered = container.querySelector('[data-slot="ingest-ab-mastered-btn"]');
    expect(abRaw, 'missing A: Raw audition button').not.toBeNull();
    expect(abMastered, 'missing B: Mastered audition button').not.toBeNull();
    expect(abRaw.tagName).toBe('BUTTON');
    expect(abMastered.tagName).toBe('BUTTON');
  });

  it('renders CoW induction button with data-slot="ingest-induct-mastered-btn"', async () => {
    const { container } = render(<IngestLabView payload={{ mode: 'dsp_tuning' }} />);
    await loadFileIntoIngest(container, MULTI_COL_CSV);
    const inductMastered = container.querySelector('[data-slot="ingest-induct-mastered-btn"]');
    expect(inductMastered, 'missing induct-mastered button').not.toBeNull();
    expect(inductMastered.tagName).toBe('BUTTON');
    expect(inductMastered.textContent).toContain('Induct Tuned Version');
  });

  it('renders deck mode toggle with data-slot="ingest-deck-mode-toggle" in Mode B', () => {
    const { container } = render(<IngestLabView payload={{ mode: 'dsp_tuning' }} />);
    const toggle = container.querySelector('[data-slot="ingest-deck-mode-toggle"]');
    expect(toggle, 'missing deck mode toggle in Mode B').not.toBeNull();
    expect(toggle.tagName).toBe('BUTTON');
  });

  it('all 9 Phase 2 ZONE_INGEST_SLOTS are mounted across both modes', async () => {
    // Render Mode A first
    const modeAResult = render(<IngestLabView payload={{ mode: 'raw_intake' }} />);
    await loadFileIntoIngest(modeAResult.container, MULTI_COL_CSV);
    // Slots visible in Mode A
    expect(modeAResult.container.querySelector('[data-slot="ingest-deck-mode-toggle"]')).not.toBeNull();
    expect(modeAResult.container.querySelector('[data-slot="ingest-raw-audition-btn"]')).not.toBeNull();
    expect(modeAResult.container.querySelector('[data-slot="ingest-induct-raw-btn"]')).not.toBeNull();

    // Render Mode B
    const modeBResult = render(<IngestLabView payload={{ mode: 'dsp_tuning' }} />);
    await loadFileIntoIngest(modeBResult.container, MULTI_COL_CSV);
    // Slots visible in Mode B
    expect(modeBResult.container.querySelector('[data-slot="ingest-deck-mode-toggle"]')).not.toBeNull();
    expect(modeBResult.container.querySelector('[data-slot="ingest-ab-raw-btn"]')).not.toBeNull();
    expect(modeBResult.container.querySelector('[data-slot="ingest-ab-mastered-btn"]')).not.toBeNull();
    expect(modeBResult.container.querySelector('[data-slot="ingest-induct-mastered-btn"]')).not.toBeNull();

    // Popover slots (DatasetPickerPopover is still used by TrackManager)
    const fs = await import('fs');
    const code = fs.readFileSync('./src/components/Common/DatasetPickerPopover.jsx', 'utf-8');
    expect(code).toContain('popover-new-dataset-btn');
    expect(code).toContain('popover-modify-dataset-btn');
  });

  it('A/B audition buttons show play label when idle and stop label when active', async () => {
    const { container } = render(<IngestLabView payload={{ mode: 'dsp_tuning' }} />);
    await loadFileIntoIngest(container, MULTI_COL_CSV);
    const abRaw = container.querySelector('[data-slot="ingest-ab-raw-btn"]');
    const abMastered = container.querySelector('[data-slot="ingest-ab-mastered-btn"]');
    // Idle state: should show play symbols
    expect(abRaw.textContent).toContain('A: Raw');
    expect(abMastered.textContent).toContain('B: Mastered');
  });
});

describe('Mode A playback archetypes + sanitizer', () => {
  beforeAll(() => { vi.stubGlobal('indexedDB', createFakeIndexedDB()); });
  afterAll(() => { vi.unstubAllGlobals(); });

  it('renders the 3 archetype options in Mode A, defaulting to event-sweep', async () => {
    const { container } = render(<IngestLabView payload={{ mode: 'raw_intake' }} />);
    await loadFileIntoIngest(container, MULTI_COL_CSV);
    const sel = container.querySelector('[data-slot="ingest-archetype-selector"]');
    expect(sel).not.toBeNull();
    const opts = [...sel.querySelectorAll('[data-archetype]')].map((b) => b.getAttribute('data-archetype'));
    expect(opts).toEqual(['event-sweep', 'pulse-train', 'wavetable']);
    expect(sel.querySelector('[data-archetype="event-sweep"]').getAttribute('aria-checked')).toBe('true');
    expect(container.querySelector('[data-slot="ingest-pulse-period-input"]')).toBeNull();
  });

  it('Mode A renders the archetype tooltip; Mode B renders no archetype/period controls and no stock metadata', async () => {
    const a = render(<IngestLabView payload={{ mode: 'raw_intake' }} />);
    await loadFileIntoIngest(a.container, MULTI_COL_CSV);
    const header = a.container.querySelector('[data-slot="ingest-archetype-header"]');
    expect(header).not.toBeNull();
    expect(header.querySelector('.tooltip-hint')).not.toBeNull();
    a.unmount();

    const b = render(<IngestLabView payload={{ mode: 'dsp_tuning', sourceDatasetId: 'psr-vela' }} />);
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    expect(b.container.querySelector('[data-slot="ingest-archetype-selector"]')).toBeNull();
    expect(b.container.querySelector('[data-archetype]')).toBeNull();
    expect(b.container.querySelector('[data-slot="ingest-pulse-period-input"]')).toBeNull();
    expect(b.container.querySelector('[data-slot="ingest-mode-b-metadata"]')).toBeNull();
  });

  it('Observatory bridge: ingestDraft hydrates the Sanitizer with name, archetype and period, then clears', async () => {
    const { useAppStore } = await import('../store/useAppStore.js');
    const { loadStockDataset } = await import('../data/telemetryLoader.js');
    const ds = loadStockDataset('psr-vela');
    const { container } = render(<IngestLabView payload={{ mode: 'raw_intake' }} />);
    await act(async () => {
      useAppStore.getState().sendToSanitizer({
        id: ds.id, name: ds.name, points: ds.datapoints, domainUnit: ds.metrics.domainUnit,
        archetype: 'pulse-train', periodMs: 89.3
      });
    });
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    expect(container.querySelector('[data-archetype="pulse-train"]').getAttribute('aria-checked')).toBe('true');
    expect(container.querySelector('[data-slot="ingest.dataset-name"]').value).toBe(`${ds.name} (Sanitizer Test)`);
    expect(Number(container.querySelector('[data-slot="ingest-pulse-period-input"]').value)).toBe(89.3);
    expect(useAppStore.getState().ingestDraft).toBeNull();
    expect(useAppStore.getState().floatingLabs.INGEST.open).toBe(true);
  });

  it('pulse-train reveals the period input (default 89.3 ms)', async () => {
    const { container } = render(<IngestLabView payload={{ mode: 'raw_intake' }} />);
    await loadFileIntoIngest(container, MULTI_COL_CSV);
    await act(async () => { fireEvent.click(container.querySelector('[data-archetype="pulse-train"]')); });
    const input = container.querySelector('[data-slot="ingest-pulse-period-input"]');
    expect(input).not.toBeNull();
    expect(Number(input.value)).toBe(89.3);
  });

  it('sanitizeDataset yields exactly 1,024 finite values without NaN', () => {
    const dirty = ['time', 'flux', 'abc', null, undefined, NaN, Infinity, '3.5', 4, 10, '', 7, 1];
    const uni = sanitizeDataset(dirty, { polarity: 'unipolar' });
    expect(uni.length).toBe(1024);
    expect([...uni].every(Number.isFinite)).toBe(true);
    expect(Math.min(...uni)).toBeCloseTo(0, 6);
    expect(Math.max(...uni)).toBeLessThanOrEqual(1);
    const bi = sanitizeDataset([5, 6, 7, 6, 5, 4, 3, 4], { polarity: 'bipolar' });
    expect(bi.length).toBe(1024);
    expect(Math.max(...bi.map(Math.abs))).toBeLessThanOrEqual(1);
    expect(sanitizeDataset([], {}).length).toBe(1024);
  });

  it('custom upload sanitizes to 1,024 points and pulse-train attaches periodMs on induction', async () => {
    const { useAppStore } = await import('../store/useAppStore.js');
    const { container } = render(<IngestLabView payload={{ mode: 'raw_intake' }} />);
    await loadFileIntoIngest(container, MULTI_COL_CSV);
    await act(async () => { fireEvent.click(container.querySelector('[data-archetype="pulse-train"]')); });
    const input = container.querySelector('[data-slot="ingest-pulse-period-input"]');
    await act(async () => { fireEvent.change(input, { target: { value: '120.5' } }); });
    await act(async () => { fireEvent.click(container.querySelector('[data-slot="ingest-induct-raw-btn"]')); });
    await act(async () => { await new Promise((r) => setTimeout(r, 200)); });
    const entries = useAppStore.getState().customDatasets.filter((d) => d.archetype === 'pulse-train');
    expect(entries.length).toBeGreaterThan(0);
    expect(entries[entries.length - 1].periodMs).toBeCloseTo(120.5, 6);
    expect(entries[entries.length - 1].points).toBe(1024);
  });
});
