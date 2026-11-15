import { getCustomDataset, saveCustomDataset } from '../store/customDatasetDb.js';
import { getCustomIR, saveCustomIR } from '../store/customIrDb.js';

export const SESSION_FORMAT = 'astrosonic';
export const SESSION_VERSION = '1.0';
export const SESSION_EXTENSION = '.astrosonic';

const CHUNK = 0x8000; // 32KB

/** Float32Array -> Base64, encoded in 32KB chunks so large payloads never overflow the call stack. */
export function float32ToBase64(float32Array) {
  const bytes = new Uint8Array(float32Array.buffer, float32Array.byteOffset, float32Array.byteLength);
  let bin = '';
  for (let i = 0; i < bytes.length; i += CHUNK) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
  }
  return btoa(bin);
}

/** Base64 -> Float32Array (always an exact-size, aligned copy). */
export function base64ToFloat32(base64Str) {
  const bin = atob(String(base64Str || ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Float32Array(bytes.buffer, 0, Math.floor(bytes.length / 4));
}

const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

/**
 * Builds a clean, portable session object.
 * customDatasets: [{ id, metadata, samples: Float32Array }]
 * customIrs: [{ id, metadata, sampleRate, channels: Float32Array[] }]
 * Sample buffers are encoded as Base64 inside embeddedAssets.
 */
export function serializeSessionBundle(storeState, customDatasets = [], customIrs = []) {
  const s = storeState || {};
  return {
    format: SESSION_FORMAT,
    version: SESSION_VERSION,
    savedAt: new Date().toISOString(),
    sessionMetadata: clone(s.sessionMetadata) || {},
    globalTransport: {
      bpm: s.bpm,
      totalBars: s.totalBars,
      scale: s.scale,
      masterVolume: s.masterVolume
    },
    masterBus: {
      spatial: clone(s.spatial),
      masterLimiterMode: s.masterLimiterMode,
      eq: clone(s.eq),
      console: clone(s.masterBus)
    },
    tracks: clone(s.tracks),
    selectedTrackId: s.selectedTrackId,
    visualizerSource: s.visualizerSource,
    embeddedAssets: {
      customDatasets: (customDatasets || []).map((d) => ({
        id: d.id,
        metadata: clone(d.metadata) || { id: d.id },
        samples: float32ToBase64(d.samples)
      })),
      customImpulseResponses: (customIrs || []).map((ir) => ({
        id: ir.id,
        metadata: clone(ir.metadata) || { id: ir.id },
        sampleRate: ir.sampleRate,
        channels: (ir.channels || []).map(float32ToBase64)
      }))
    }
  };
}

/** Reads the IndexedDB payloads (datasets + IRs referenced by tracks) needed to embed in a session. */
export async function collectSessionAssets(state) {
  const customDatasets = [];
  for (const meta of state?.customDatasets || []) {
    try {
      const rec = await getCustomDataset(meta.id);
      if (rec) customDatasets.push({ id: meta.id, metadata: rec.metadata || meta, samples: rec.samples });
    } catch (err) {
      console.warn('[Session] dataset payload unavailable', meta?.id, err);
    }
  }
  const irIds = new Set();
  (state?.tracks || []).forEach((t) => {
    const id = t?.mappingModules?.reverb?.irId;
    if (typeof id === 'string' && id.startsWith('custom_ir_')) irIds.add(id);
  });
  const customIrs = [];
  for (const id of irIds) {
    try {
      const rec = await getCustomIR(id);
      if (!rec) continue;
      const b = rec.buffer;
      const channels = [];
      for (let c = 0; c < b.numberOfChannels; c++) channels.push(new Float32Array(b.getChannelData(c)));
      customIrs.push({ id, metadata: rec.metadata, sampleRate: b.sampleRate, channels });
    } catch (err) {
      console.warn('[Session] IR payload unavailable', id, err);
    }
  }
  return { customDatasets, customIrs };
}

const sessionFileName = () =>
  `astrosonic-session-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}${SESSION_EXTENSION}`;

/** Saves via the File System Access picker when available; otherwise falls back to a Blob download. */
export async function saveSessionFile(sessionBundle, filename = sessionFileName()) {
  const json = JSON.stringify(sessionBundle);
  if (typeof window !== 'undefined' && typeof window.showSaveFilePicker === 'function') {
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: filename,
        types: [{ description: 'AstroSonic Session', accept: { 'application/json': [SESSION_EXTENSION] } }]
      });
      const writable = await handle.createWritable();
      await writable.write(json);
      await writable.close();
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return; // user cancelled the picker
      console.warn('[Session] save picker failed, falling back to download', err);
    }
  }
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Parses a File or JSON string and validates format === 'astrosonic'. Throws a readable Error otherwise. */
export async function parseSessionFile(fileOrString) {
  const text = typeof fileOrString === 'string' ? fileOrString : await fileOrString.text();
  let obj;
  try {
    obj = JSON.parse(text);
  } catch {
    throw new Error('Not a valid .astrosonic file (unreadable JSON).');
  }
  if (!obj || obj.format !== SESSION_FORMAT) throw new Error('Not an AstroSonic session file.');
  if (!Array.isArray(obj.tracks) || obj.tracks.length === 0) throw new Error('Session contains no tracks.');
  return obj;
}

/** Re-populates the IndexedDB vaults from a parsed bundle's embedded assets. Returns counts. */
export async function restoreEmbeddedAssets(bundle) {
  const assets = bundle?.embeddedAssets || {};
  let datasets = 0;
  let irs = 0;
  for (const d of assets.customDatasets || []) {
    try {
      await saveCustomDataset(d.id, d.metadata || { id: d.id }, base64ToFloat32(d.samples));
      datasets++;
    } catch (err) {
      console.warn('[Session] dataset restore failed', d?.id, err);
    }
  }
  for (const ir of assets.customImpulseResponses || []) {
    try {
      const chans = (ir.channels || []).map(base64ToFloat32);
      if (!chans.length || typeof AudioBuffer === 'undefined') continue;
      const buffer = new AudioBuffer({ numberOfChannels: chans.length, length: chans[0].length, sampleRate: ir.sampleRate || 44100 });
      chans.forEach((c, i) => buffer.copyToChannel(c, i));
      await saveCustomIR(ir.id, ir.metadata || { id: ir.id }, buffer);
      irs++;
    } catch (err) {
      console.warn('[Session] IR restore failed', ir?.id, err);
    }
  }
  return { datasets, irs };
}

/**
 * Full load pipeline shared by the Header picker and the window drop airlock:
 * parse -> restore vaults -> hydrate store -> re-render buffers.
 */
export async function loadSessionFromFile(file, store, triggerBufferUpdate) {
  const bundle = await parseSessionFile(file);
  await restoreEmbeddedAssets(bundle);
  store.getState().loadSessionState(bundle);
  if (typeof triggerBufferUpdate === 'function') triggerBufferUpdate();
  return bundle;
}

/** Serializes the store + IndexedDB assets and saves the bundle. */
export async function saveCurrentSession(state) {
  const { customDatasets, customIrs } = await collectSessionAssets(state);
  await saveSessionFile(serializeSessionBundle(state, customDatasets, customIrs));
}

