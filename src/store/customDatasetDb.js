/**
 * AstroSonicVault: native IndexedDB object vault for ingested datasets.
 * Holds multi-megabyte Float32Array payloads outside sessionStorage quota.
 * Record shape: { id, metadata, samples: Float32Array }.
 */

const DB_NAME = 'AstroSonicVault';
const DB_VERSION = 1;
const STORE = 'custom_datasets';

let dbPromise = null;

function openVault() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available in this environment.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => { db.close(); dbPromise = null; };
      resolve(db);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('AstroSonicVault open was blocked by another tab.'));
  }).catch((err) => {
    dbPromise = null; // allow a later retry
    throw err;
  });
  return dbPromise;
}

function runTx(mode, work) {
  return openVault().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const store = tx.objectStore(STORE);
    let result;
    const req = work(store);
    if (req) {
      req.addEventListener('success', () => {
        result = req.result;
      });
    }
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error || (req && req.error));
    tx.onabort = () => reject(tx.error || new Error('AstroSonicVault transaction aborted.'));
  }));
}

export function saveCustomDataset(id, metadata, float32Array, rawFloat32Array = null) {
  const samples = float32Array instanceof Float32Array ? float32Array : Float32Array.from(float32Array || []);
  // Copy so the stored payload owns an exact-size buffer (never a view into a larger one).
  const record = { id, metadata: { ...metadata, id }, samples: new Float32Array(samples) };
  // Optional un-conditioned trace (Edit Prep RAW monitor); `samples` remains the prepared signal tracks play.
  if (rawFloat32Array) {
    record.raw = new Float32Array(rawFloat32Array instanceof Float32Array ? rawFloat32Array : Float32Array.from(rawFloat32Array));
  }
  return runTx('readwrite', (store) => store.put(record)).then(() => undefined);
}

export function getCustomDataset(id) {
  return runTx('readonly', (store) => store.get(id)).then((rec) => {
    if (!rec) return null;
    const s = rec.samples;
    return {
      metadata: rec.metadata,
      samples: s instanceof Float32Array ? s : new Float32Array(s),
      ...(rec.raw ? { raw: rec.raw instanceof Float32Array ? rec.raw : new Float32Array(rec.raw) } : {})
    };
  });
}

export function listCustomDatasets() {
  return runTx('readonly', (store) => store.getAll()).then((recs) => (recs || []).map((r) => r.metadata));
}

/** Merges partialMetadata into an existing record's metadata (samples untouched). Resolves true on success. */
export function updateCustomDatasetMetadata(id, partialMetadata) {
  return runTx('readwrite', (store) => {
    const getReq = store.get(id);
    getReq.addEventListener('success', () => {
      const record = getReq.result;
      if (!record) return;
      store.put({ ...record, metadata: { ...(record.metadata || {}), ...partialMetadata } });
    });
    return getReq;
  }).then((rec) => Boolean(rec));
}

export function deleteCustomDataset(id) {
  return runTx('readwrite', (store) => store.delete(id)).then(() => undefined);
}
