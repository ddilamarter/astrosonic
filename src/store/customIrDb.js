/**
 * Custom impulse-response vault (native IndexedDB).
 * NOTE: customDatasetDb.js (locked) owns `AstroSonicVault` at version 1 with only `custom_datasets`; bumping that
 * database from here would make its own open() fail with a VersionError. IRs therefore live in a sibling database
 * `AstroSonicIrVault` with object store `custom_irs`.
 * Record shape: { id, metadata, sampleRate, channels: Float32Array[] }.
 */

const DB_NAME = 'AstroSonicIrVault';
const DB_VERSION = 1;
const STORE = 'custom_irs';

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
    req.onblocked = () => reject(new Error('AstroSonicIrVault open was blocked by another tab.'));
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
    if (req) req.onsuccess = () => { result = req.result; };
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error || (req && req.error));
    tx.onabort = () => reject(tx.error || new Error('AstroSonicIrVault transaction aborted.'));
  }));
}

/** Persists an AudioBuffer (stored as exact-size Float32Array channel copies) with its metadata. */
export function saveCustomIR(id, metadata, audioBuffer) {
  const channels = [];
  for (let c = 0; c < audioBuffer.numberOfChannels; c++) channels.push(new Float32Array(audioBuffer.getChannelData(c)));
  const meta = { ...(metadata || {}), id };
  return runTx('readwrite', (store) => store.put({ id, metadata: meta, sampleRate: audioBuffer.sampleRate, channels }))
    .then(() => undefined);
}

/** Resolves { metadata, buffer: AudioBuffer } or null when the id is unknown. */
export function getCustomIR(id) {
  return runTx('readonly', (store) => store.get(id)).then((rec) => {
    if (!rec || !rec.channels?.length) return null;
    const buffer = new AudioBuffer({
      numberOfChannels: rec.channels.length,
      length: rec.channels[0].length,
      sampleRate: rec.sampleRate || 44100
    });
    rec.channels.forEach((c, i) => buffer.copyToChannel(c instanceof Float32Array ? c : new Float32Array(c), i));
    return { metadata: rec.metadata, buffer };
  });
}

/** All custom IR metadata records. */
export function listCustomIRs() {
  return runTx('readonly', (store) => store.getAll()).then((recs) => (recs || []).map((r) => r.metadata));
}

export function deleteCustomIR(id) {
  return runTx('readwrite', (store) => store.delete(id)).then(() => undefined);
}