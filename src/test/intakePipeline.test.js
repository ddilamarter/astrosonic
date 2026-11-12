import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import {
  saveCustomDataset,
  getCustomDataset,
  listCustomDatasets,
  updateCustomDatasetMetadata,
  deleteCustomDataset
} from '../store/customDatasetDb.js';
import { useAppStore } from '../store/useAppStore.js';
import { ScratchpadSynthPlayer, renderPreviewLoop, resolvePreviewParams, RAW_PREVIEW_RECIPE } from '../dsp/scratchpad-synth.js';
import { ZONE_INGEST_SLOTS } from '../constants/blueprintManifest.js';

// Minimal in-memory IndexedDB stub (fake-indexeddb is not a project dependency).
function createFakeIndexedDB() {
  const dbs = new Map();
  const later = (fn, ms = 0) => setTimeout(fn, ms);
  const makeReq = (compute) => {
    const listeners = [];
    const req = {
      result: undefined,
      error: null,
      addEventListener: (type, fn) => { if (type === 'success') listeners.push(fn); }
    };
    later(() => {
      req.result = compute();
      listeners.forEach((fn) => fn());
    });
    return req;
  };
  return {
    open(name) {
      const req = { result: null, error: null };
      later(() => {
        let entry = dbs.get(name);
        const fresh = !entry;
        if (fresh) {
          entry = { stores: new Map() };
          dbs.set(name, entry);
        }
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

describe('Vault persistence (AstroSonicVault)', () => {
  beforeAll(() => { vi.stubGlobal('indexedDB', createFakeIndexedDB()); });
  afterAll(() => { vi.unstubAllGlobals(); });

  it('saves, retrieves, lists, updates and deletes a dataset', async () => {
    const samples = new Float32Array([0, 0.25, 0.5, 1]);
    await saveCustomDataset('custom_test_1', { title: 'Test' }, samples);

    const rec = await getCustomDataset('custom_test_1');
    expect(rec.metadata.title).toBe('Test');
    expect(rec.metadata.id).toBe('custom_test_1');
    expect(Array.from(rec.samples)).toEqual(Array.from(samples));

    const list = await listCustomDatasets();
    expect(list.map((m) => m.id)).toContain('custom_test_1');

    expect(await updateCustomDatasetMetadata('custom_test_1', { sizzle: 'story' })).toBe(true);
    expect((await getCustomDataset('custom_test_1')).metadata.sizzle).toBe('story');

    await deleteCustomDataset('custom_test_1');
    expect(await getCustomDataset('custom_test_1')).toBeNull();
  });
});

describe('Reactive customDatasetRevision', () => {
  it('starts at seq 0 and increments on every registration', () => {
    expect(useAppStore.getState().customDatasetRevision).toEqual({ id: null, seq: 0 });

    useAppStore.getState().registerCustomDataset({ id: 'custom_rev_a', title: 'A' });
    expect(useAppStore.getState().customDatasetRevision).toEqual({ id: 'custom_rev_a', seq: 1 });

    useAppStore.getState().registerCustomDataset({ id: 'custom_rev_b', title: 'B' });
    expect(useAppStore.getState().customDatasetRevision).toEqual({ id: 'custom_rev_b', seq: 2 });
    expect(useAppStore.getState().customDatasets.map((d) => d.id)).toEqual(['custom_rev_a', 'custom_rev_b']);
  });

  it('ignores non-custom ids without bumping the sequence', () => {
    const seq = useAppStore.getState().customDatasetRevision.seq;
    useAppStore.getState().registerCustomDataset({ id: 'pulsar-vela' });
    expect(useAppStore.getState().customDatasetRevision.seq).toBe(seq);
  });
});

describe('ScratchpadSynth isolation', () => {
  it('runs on its own context and wires only to its own destination', () => {
    const created = [];
    class FakeCtx {
      constructor() {
        this.sampleRate = 8000;
        this.currentTime = 0;
        this.state = 'running';
        this.destination = { name: 'destination' };
        created.push(this);
      }
      resume() {}
      createGain() {
        return {
          gain: { value: 1, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {} },
          connect: vi.fn(),
          disconnect() {}
        };
      }
      createBuffer(ch, len) { const d = new Float32Array(len); return { getChannelData: () => d }; }
      createBufferSource() { return { connect: vi.fn(), disconnect() {}, start() {}, stop() {} }; }
    }
    vi.stubGlobal('AudioContext', FakeCtx);
    window.AudioContext = FakeCtx;

    const player = new ScratchpadSynthPlayer();
    player.playPreview(new Float32Array([0, 0.5, 1, 0.5]), { timbre: 'sine' });

    expect(created).toHaveLength(1);
    expect(player.audioCtx).toBe(created[0]);
    // Direct to its own context destination, never to a master bus node
    expect(player.previewGainNode.connect).toHaveBeenCalledTimes(1);
    expect(player.previewGainNode.connect).toHaveBeenCalledWith(created[0].destination);
    expect(player.isPlaying).toBe(true);

    const other = new ScratchpadSynthPlayer();
    other.playPreview(new Float32Array([0, 1]), 'sine');
    expect(other.audioCtx).not.toBe(player.audioCtx);

    vi.unstubAllGlobals();
  });
});

describe('True Raw bypass (auditionMode A) vs Mastered (B)', () => {
  const sr = 8000;
  const data = new Float32Array([0.1, 0.3, 0.55, 0.8, 0.4, 0.2]);
  const userRecipe = { register: 'shimmer', quantize: 'chromatic', detrend: true, smoothing: 7, contrast: 4, sigma: 2, deltaMode: true };

  function capturePlayback(opts) {
    let captured = null;
    class FakeCtx {
      constructor() { this.sampleRate = sr; this.currentTime = 0; this.state = 'running'; this.destination = {}; }
      resume() {}
      createGain() {
        return { gain: { value: 1, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {} }, connect() {}, disconnect() {} };
      }
      createBuffer(ch, len) { const d = new Float32Array(len); captured = d; return { getChannelData: () => d }; }
      createBufferSource() { return { connect() {}, disconnect() {}, start() {}, stop() {} }; }
    }
    vi.stubGlobal('AudioContext', FakeCtx);
    window.AudioContext = FakeCtx;
    new ScratchpadSynthPlayer().playPreview(data, { loopSeconds: 1, ...opts });
    vi.unstubAllGlobals();
    return captured;
  }

  const rawRef = () => renderPreviewLoop(data, 'sine', sr, RAW_PREVIEW_RECIPE, null, 1);

  it('RAW neutral recipe is strict', () => {
    expect(RAW_PREVIEW_RECIPE).toEqual({
      register: 'mid', quantize: 'continuous', detrend: false, smoothing: 0, contrast: 1, sigma: 0, deltaMode: false
    });
  });

  it('Raw mode ignores timbre, register and quantization (pure continuous sine)', () => {
    const resolved = resolvePreviewParams({ auditionMode: 'A', timbre: 'bell', recipe: userRecipe });
    expect(resolved.timbre).toBe('sine');
    expect(resolved.recipe).toEqual(RAW_PREVIEW_RECIPE);

    // RAW mode now uses shared renderRawLoopBuffer; verify all timbres produce highly correlated output
    const ref = capturePlayback({ timbre: 'sine', recipe: RAW_PREVIEW_RECIPE, auditionMode: 'A' });
    for (const timbre of ['bell', 'click']) {
      const out = capturePlayback({ timbre, recipe: userRecipe, auditionMode: 'A' });
      expect(out.length).toBe(ref.length);
      let dotProduct = 0, magA = 0, magB = 0;
      for (let i = 0; i < ref.length; i++) {
        dotProduct += ref[i] * out[i];
        magA += ref[i] * ref[i];
        magB += out[i] * out[i];
      }
      const correlation = dotProduct / Math.sqrt(magA * magB + 1e-9);
      expect(correlation).toBeGreaterThan(0.999);
    }
  });

  it('Mastered mode applies the user timbre, register and quantization', () => {
    const resolved = resolvePreviewParams({ auditionMode: 'B', timbre: 'bell', recipe: userRecipe });
    expect(resolved.timbre).toBe('bell');
    expect(resolved.recipe).toBe(userRecipe);

    const mastered = capturePlayback({ timbre: 'sine', recipe: userRecipe, auditionMode: 'B' });
    const expected = renderPreviewLoop(data, 'sine', sr, userRecipe, null, 1);
    expect(Array.from(mastered)).toEqual(Array.from(expected));
    expect(Array.from(mastered)).not.toEqual(Array.from(rawRef()));

    const bell = capturePlayback({ timbre: 'bell', recipe: userRecipe, auditionMode: 'B' });
    expect(Array.from(bell)).toEqual(Array.from(renderPreviewLoop(data, 'bell', sr, userRecipe, null, 1)));
  });
});

describe('EOSS manifest', () => {
  it('registers the ingest audition / induction slots (original 4 preserved)', () => {
    const vals = Object.values(ZONE_INGEST_SLOTS);
    // Original 4 slots must still be present
    expect(vals).toContain('ingest-audition-toggle');
    expect(vals).toContain('ingest-audition-a');
    expect(vals).toContain('ingest-audition-b');
    expect(vals).toContain('ingest-induct-btn');
    // Expanded Phase 1 slots
    expect(vals.length).toBeGreaterThanOrEqual(4);
  });

  it('registers all 9 Phase 2 ZONE_INGEST_SLOTS (blueprint contract)', () => {
    const vals = Object.values(ZONE_INGEST_SLOTS);
    expect(vals).toHaveLength(13); // 4 original + 9 Phase 2 expanded
    // Phase 2 Deep Conditioning Deck slots
    expect(vals).toContain('popover-new-dataset-btn');
    expect(vals).toContain('popover-modify-dataset-btn');
    expect(vals).toContain('ingest-deck-mode-toggle');
    expect(vals).toContain('ingest-raw-audition-btn');
    expect(vals).toContain('ingest-induct-raw-btn');
    expect(vals).toContain('ingest-ab-raw-btn');
    expect(vals).toContain('ingest-ab-mastered-btn');
    expect(vals).toContain('ingest-induct-mastered-btn');
    expect(vals).toContain('ingest-mode-b-dataset-picker');
  });
});
