import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { deleteCustomDataset, listCustomDatasets, updateCustomDatasetMetadata } from './customDatasetDb.js';
import { DEFAULT_LIMITER_MODE, normalizeLimiterMode } from '../dsp/master-limiter.js';
import { EQ_HZ_RANGE, clampBandHz } from '../dsp/MasterBusEngine.js';
import { getDatasetVectorConfig } from '../constants/datasetVectors.js';
import { SHAPER_HEADER_MIX_MODULES, SHAPER_HEADER_MIX_DEFAULTS } from '../constants/blueprintManifest.js';
import { resolveDatasetId, isStockTargetId, getStockTrackFields, normalizeArchetype, clampPeriodMs, defaultArchetypeForId, defaultPeriodMsForId } from '../data/telemetryLoader.js';
import { FACTORY_GLOBAL_PRESETS, GLOBAL_USER_PRESETS_KEY, DEFAULT_GLOBAL_PRESET_KEY } from '../constants/factoryPresets.js';
import { REVERB_PRESETS, REVERB_PRESET_NAMES, resolveReverbShaperTarget } from '../dsp/reverbCircuits.js';
import { EXCITER_MODES } from '../constants/moduleRegistry.js';
const REVERB_CUSTOM_TRIGGER_KEYS = Object.freeze(['preDelay', 'decay', 'size', 'diffusion', 'lowCut', 'highDamp']);
const REVERB_SYNC_KEYS = Object.freeze(['preDelay', 'decay', 'size', 'diffusion', 'lowCut']);
// Loaded presets: if the 7 reverb values do not exactly match REVERB_PRESETS[preset], the track reverts its label to 'Custom'.
const syncTrackReverbPresetName = (track) => {
  const rev = track?.mappingModules?.reverb;
  if (!rev || rev.preset === 'Custom') return track;
  const named = REVERB_PRESETS[rev.preset];
  const matches = Boolean(named)
    && REVERB_SYNC_KEYS.every((k) => Number(rev[k]) === named[k])
    && Number(rev.highDamp ?? rev.damping) === named.highDamp;
  if (matches) return track;
  return { ...track, mappingModules: { ...track.mappingModules, reverb: { ...rev, preset: 'Custom' } } };
};


// Safe dataset for tracks whose custom_ vault record no longer exists
const CUSTOM_FALLBACK_DATA_TYPE = 'psr-vela';
const isCustomId = (id) => typeof id === 'string' && id.startsWith('custom_');
// Stock targets carry their full 1,024-point datapoints + provenance in track state (null for custom / unknown ids).
const stockTrackFields = (id) => (isStockTargetId(id) ? getStockTrackFields(id) : { datapoints: null, provenance: null });
// Vault records keep provenance fields flat on their metadata; the store exposes them under `metadata`.
const PROVENANCE_META_KEYS = ['sizzle', 'facility', 'target', 'modality', 'coordinates'];
const pickProvenanceMeta = (m) => {
  const out = {};
  PROVENANCE_META_KEYS.forEach((k) => {
    if (typeof m?.[k] === 'string' && m[k].trim()) out[k] = m[k];
  });
  return out;
};

// Playback archetype fields ride on the dataset entry (top level) and are passed to the destination track.
// Saved Edit Prep recipe (register / floorHz / ceilHz / gate / bars) rides on the dataset entry so tracks can carry it.
const pickArchetypeFields = (m) => {
  const archetype = normalizeArchetype(m?.archetype, null);
  const recipe = m?.recipe && typeof m.recipe === 'object' ? { recipe: m.recipe } : {};
  if (!archetype) return recipe;
  return { archetype, periodMs: clampPeriodMs(m?.periodMs), ...recipe };
};

// Track-level metadata for a custom_ dataset: provenance + isCustom flag + saved Edit Prep recipe. Stock ids get null.
const customTrackMetadata = (dataType, customDatasets) => {
  if (!isCustomId(dataType)) return null;
  const entry = (customDatasets || []).find((d) => d.id === dataType);
  return { ...(entry?.metadata || {}), isCustom: true, recipe: entry?.recipe ?? null };
};

// RFC-010: the 5 Sound Shaper modules open as wider 2-bay split-panel windows.
const SHAPER_WINDOW_KEYS = ['PITCH', 'FILTER', 'OVERDRIVE', 'PAN', 'DENSITY', 'DELAY', 'REVERB'];

// Master Bus snapshot hydration: whitelists known keys, falls back to the calibrated defaults.
// Accepts the full masterBus shape (session / user presets) or a legacy { masterLimiterMode } stub.
const MASTER_BUS_DEFAULTS = Object.freeze({
  eqEnabled: true, compEnabled: true, sub: 20, low: 0, lowMid: 0, mid: 0, air: 0, thresh: -20, ratio: 2,
  attack: 10, release: 150, makeup: 0, scFilter: 20, spatialEnabled: true, limiterEnabled: true,
  width: 1, mono: 0, push: 0, ceil: -0.3, limiterMode: 'clean',
  // Four wide-Q draggable bells: centre frequency (Hz) per band, gain (dB) lives in low / lowMid / mid / air.
  lowHz: EQ_HZ_RANGE.low.def, midLowHz: EQ_HZ_RANGE.midLow.def,
  midHighHz: EQ_HZ_RANGE.midHigh.def, airHz: EQ_HZ_RANGE.air.def,
});
const normalizeMasterBusState = (incoming, fallback) => {
  const src = incoming && typeof incoming === 'object' ? incoming : {};
  const base = { ...MASTER_BUS_DEFAULTS, ...(fallback && typeof fallback === 'object' ? fallback : {}) };
  const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
  return {
    eqEnabled: typeof src.eqEnabled === 'boolean' ? src.eqEnabled : base.eqEnabled,
    compEnabled: typeof src.compEnabled === 'boolean' ? src.compEnabled : base.compEnabled,
    sub: num(src.sub, base.sub),
    low: num(src.low, base.low),
    lowMid: num(src.lowMid, base.lowMid),
    mid: num(src.mid, base.mid),
    air: num(src.air, base.air),
    lowHz: clampBandHz(src.lowHz ?? base.lowHz, EQ_HZ_RANGE.low),
    midLowHz: clampBandHz(src.midLowHz ?? base.midLowHz, EQ_HZ_RANGE.midLow),
    midHighHz: clampBandHz(src.midHighHz ?? base.midHighHz, EQ_HZ_RANGE.midHigh),
    airHz: clampBandHz(src.airHz ?? base.airHz, EQ_HZ_RANGE.air),
    thresh: num(src.thresh, base.thresh),
    ratio: num(src.ratio, base.ratio),
    attack: num(src.attack, base.attack),
    release: num(src.release, base.release),
    makeup: num(src.makeup, base.makeup),
    scFilter: num(src.scFilter, base.scFilter),
    spatialEnabled: typeof src.spatialEnabled === 'boolean' ? src.spatialEnabled : base.spatialEnabled,
    limiterEnabled: typeof src.limiterEnabled === 'boolean' ? src.limiterEnabled : base.limiterEnabled,
    width: num(src.width, base.width),
    mono: num(src.mono, base.mono),
    push: num(src.push, base.push),
    ceil: num(src.ceil, base.ceil),
    limiterMode: normalizeLimiterMode(src.limiterMode ?? src.masterLimiterMode ?? base.limiterMode),
  };
};
// Shared session/preset hydration for the master bus. A .astrosonic masterBus is { spatial, masterLimiterMode, eq, console };
// legacy flat masterBus snapshots (user presets) are still accepted. Both loadSessionState and applyGlobalPreset use this.
const hydrateMasterBusSnapshot = (mb, s) => {
  const src = mb && typeof mb === 'object' ? mb : {};
  const con = src.console && typeof src.console === 'object' ? src.console : src;
  const spatialBase = s.spatial || {};
  return {
    masterBus: normalizeMasterBusState(con, s.masterBus),
    masterLimiterMode: normalizeLimiterMode(src.masterLimiterMode ?? src.limiterMode ?? con.limiterMode ?? s.masterLimiterMode),
    spatial: src.spatial && typeof src.spatial === 'object'
      ? { ...spatialBase, ...src.spatial }
      : { ...spatialBase, stereoWidth: Math.round(Number(con.width ?? 1) * 100), monoBass: Number(con.mono ?? 0) },
    eq: src.eq && typeof src.eq === 'object' ? { ...(s.eq || {}), ...src.eq } : s.eq,
  };
};

// Per-lab minimum size floor. Enforced on open and on every rect write, overriding any narrower cached rect.
const LAB_MIN_SIZE = Object.freeze({ REVERB: Object.freeze({ w: 820, h: 460 }) });
const enforceLabFloor = (type, rect) => {
  const floor = LAB_MIN_SIZE[type];
  if (!floor || !rect || typeof rect !== 'object') return rect;
  const out = { ...rect };
  if (Number.isFinite(out.w)) out.w = Math.max(floor.w, out.w);
  if (Number.isFinite(out.h)) out.h = Math.max(floor.h, out.h);
  return out;
};
// Minimum open-time origin per lab (clears the C2 strip on the left and the transport / waveform bar on top).
const LAB_OPEN_ORIGIN = Object.freeze({ REVERB: Object.freeze({ x: 168, y: 184 }) });
const placeLabOnOpen = (type, rect) => {
  const origin = LAB_OPEN_ORIGIN[type];
  if (!origin || !rect || typeof window === 'undefined') return rect;
  const x = Math.max(16, Math.min(window.innerWidth - rect.w - 16, Math.max(origin.x, rect.x)));
  const y = Math.max(16, Math.min(window.innerHeight - rect.h - 16, Math.max(origin.y, rect.y)));
  return { ...rect, x, y };
};
// C2 MOD_* windows only. Keeps the window inside the viewport on open:
// 1) if the bottom edge (y + h) overflows viewportHeight - 12, move y up (to the 220px waveform band when it fits, else 64px);
// 2) only then shrink h, never below 480 unless the viewport is too short to hold it (C2 minH 260 is the hard floor).
const fitModLabToViewport = (type, rect) => {
  if (!type.startsWith('MOD_') || !rect || typeof window === 'undefined') return rect;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const bottomLimit = vh - 12;
  let { x, y, w, h } = rect;
  if (x + w > vw - 12) x = Math.max(12, vw - 12 - w);
  if (y + h > bottomLimit) {
    const topFloor = bottomLimit - h >= 220 ? 220 : 64;
    y = Math.max(topFloor, bottomLimit - h);
  }
  if (y + h > bottomLimit) h = Math.max(260, bottomLimit - y);
  return x === rect.x && y === rect.y && h === rect.h && w === rect.w ? rect : { ...rect, x, y, w, h };
};
const DEFAULT_LAB_RECTS = {
  REVERB: { x: 168, y: 184, w: 820, h: 460 },
  PROVENANCE: { x: 280, y: 130, w: 840, h: 580 },
  OBSERVATORY: { x: 180, y: 80, w: 840, h: 580 },
  // C2 module drawers (1:1 lifted into floating windows). Order mirrors MODULE_KEYS (01-10).
  ...Object.fromEntries(
    ['PITCH', 'VELOCITY', 'FILTER', 'OVERDRIVE', 'EQ', 'PAN', 'DENSITY', 'DELAY'].map((k, idx) => [
      `MOD_${k}`,
      { x: 380 + (idx % 5) * 34, y: 96 + (idx % 5) * 34, ...(SHAPER_WINDOW_KEYS.includes(k) ? { w: 640, h: 406 } : { w: 460, h: 352 }) },
    ])
  ),
  // RHYTHM (MOD_DENSITY): sits below the PHRASE WAVEFORM band (c2-visualizer ~216px) and fits groove controls + 3 faders.
  MOD_DENSITY: { x: 356, y: 192, w: 880, h: 500 },
  // ARPEGGIATOR (MOD_ARPEGGIATOR): offset below RHYTHM so the two floating windows never overlap on open.
  MOD_ARPEGGIATOR: { x: 396, y: 232, w: 600, h: 320 },
};

// Resolve an explicit lab key, or fall back to the top-most open lab (highest zIndex).
const resolveLabKey = (labs, type) => {
  if (typeof type === 'string' && labs[type]) return type;
  let best = null;
  Object.keys(labs).forEach((k) => {
    if (labs[k].open && (best === null || labs[k].zIndex >= labs[best].zIndex)) best = k;
  });
  return best;
};

export const MAX_TRACKS = 4;

// Developer Mode (Show Preset JSON Harvester). Persisted to localStorage (not the session slice),
// defaults ON for now so the harvester is available; flip OFF before v1.0 release.
export const DEV_MODE_STORAGE_KEY = 'astrosonic-dev-mode';
const readDevMode = () => {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(DEV_MODE_STORAGE_KEY) : null;
    return raw === null ? false : raw === 'true';
  } catch (e) {
    return false;
  }
};

export const TRACK_PALETTE = [
  '#d48b94', // 1. Dusty Rose
  '#d99b77', // 2. Soft Apricot
  '#d6b270', // 3. Muted Amber
  '#98b68d', // 4. Pale Sage
  '#78b8a7', // 5. Soft Seafoam
  '#7baec9', // 6. Muted Sky
  '#8f9fd1', // 7. Faded Periwinkle
  '#b093c4', // 8. Slate Lavender
  '#c88ba8', // 9. Dusty Orchid
  '#b8a48b', // 10. Warm Sand
];

export const TRACK_PALETTE_NAMES = [
  'Dusty Rose',
  'Soft Apricot',
  'Muted Amber',
  'Pale Sage',
  'Soft Seafoam',
  'Muted Sky',
  'Faded Periwinkle',
  'Slate Lavender',
  'Dusty Orchid',
  'Warm Sand',
];

// Order in which new tracks are assigned datasets (first unused wins, then cycles)
export const TRACK_DATASET_ORDER = [
  'psr-vela',
  'exo-kepler186f',
  'mag-sgr1806',
  'sol-cycle24',
  'gw-150914',
  'cosmo-cmb',
  'res-galilean',
  'sol-halloween03'
];

// --- METRIC BAR MATH (single source of truth for duration + buffer size) ---
export const BUFFER_SAMPLE_RATE = 44100;

export const computeMetricBar = (bpm, totalBars) => {
  const safeBpm = Number(bpm) > 0 ? Number(bpm) : 120;
  const safeBars = Number(totalBars) > 0 ? Number(totalBars) : 1;
  const singleBarSeconds = (60 / safeBpm) * 4;
  const phraseSeconds = singleBarSeconds * safeBars;
  return {
    singleBarSeconds,
    phraseSeconds,
    bufferSamples: Math.round(BUFFER_SAMPLE_RATE * phraseSeconds)
  };
};

// Pure scrub snap: normalized phrase ratio -> nearest 1/4 note (or 1/16 note when fineSnap) offset.
export function computeScrubSnap(ratio, bpm, totalBars, fineSnap = false) {
  const metric = computeMetricBar(bpm, totalBars);
  const phraseSeconds = metric.phraseSeconds || 8;
  const safeBpm = Number(bpm) > 0 ? Number(bpm) : 120;
  const beatSec = 60 / safeBpm;
  const gridSec = fineSnap ? beatSec / 4 : beatSec; // 1/16 note vs 1/4 note beat

  const safeRatio = Number.isFinite(ratio) ? ratio : 0;
  const rawSec = Math.max(0, Math.min(phraseSeconds, safeRatio * phraseSeconds));
  let snappedSec = Math.round(rawSec / gridSec) * gridSec;
  if (snappedSec >= phraseSeconds) snappedSec = 0; // Wrap at loop end

  return {
    snappedSec,
    snappedRatio: snappedSec / phraseSeconds,
    phraseSeconds,
  };
}

// Perceptual room-size taper: fader 0..100 -> room scale multiplier.
// First 2/3 of the throw is biased to tight rooms (0.2x -> 1.0x, linear);
// the last 1/3 accelerates (quadratic) from 1.0x up to 2.5x.
export function computeAcousticSizeScale(faderVal) {
  const v = Number.isFinite(Number(faderVal)) ? Math.max(0, Math.min(100, Number(faderVal))) : 0;
  const knee = 100 * (2 / 3);
  if (v <= knee) return 0.2 + 0.8 * (v / knee);
  const t = (v - knee) / (100 - knee);
  return 1.0 + 1.5 * t * t;
}

// Derived selectors. Primitive-returning selectors are safe for useAppStore(selector).
export const selectMetricBar = (s) => computeMetricBar(s.bpm, s.totalBars);
export const selectPhraseSeconds = (s) => computeMetricBar(s.bpm, s.totalBars).phraseSeconds;
export const selectPhraseSecondsLabel = (s) => selectPhraseSeconds(s).toFixed(2);
export const selectBufferSamples = (s) => computeMetricBar(s.bpm, s.totalBars).bufferSamples;

// Canonical boot manifest: every fresh session initializes from here.
export const INITIAL_BOOT_STATE = Object.freeze({
  bpm: 110,
  totalBars: 4,
  scale: 'dDorian',
  masterVolume: 80,
  visualizerSource: 'track', // 'track' | 'master'
  overdrive: Object.freeze({ enabled: false, mode: 'tube', driveMin: 15, driveMax: 85, tone: 800, warmth: 5, mix: 50, soundShaper: Object.freeze({ enabled: false, preset: '4/4', stepDiv: '1/4', steps: Object.freeze([1, 0, 1, 0, 1, 0, 1, 0]), contour: 'pluck', rate: 0.45, depth: 0.65 }) }),
  pan: Object.freeze({ enabled: true, panLeft: -50, panRight: 50, mix: 100, soundShaper: Object.freeze({ enabled: false, preset: '4/4', stepDiv: '1/4', steps: Object.freeze([1, 0, 1, 0, 1, 0, 1, 0]), contour: 'pluck', rate: 0.35, depth: 0.65 }) }),
  eq: Object.freeze({ enabled: true, topology: 'api', bands: Object.freeze([0, 0, 0, 0, 0]) })
});

// Sound Shaper (Shaper-style step/contour twist) config for the 5 eligible modules. Each track owns its own copy.
const SOUND_SHAPER_MODULES = Object.freeze(['pitch', 'filter', 'overdrive', 'pan', 'density', 'delay', 'reverb']);
export const createSoundShaper = () => ({ enabled: false, preset: '4/4', stepDiv: '1/4', steps: [1, 0, 1, 0, 1, 0, 1, 0], contour: 'pluck', rate: 0.35, depth: 0.65, phraseSync: false });
// Pure rhythm masks for the Sound Shaper 8-step strip (1 = gate open).
export const SHAPER_PRESET_MASKS = Object.freeze({
  '4/4': Object.freeze([1, 0, 1, 0, 1, 0, 1, 0]),
  'offbeat': Object.freeze([0, 1, 0, 1, 0, 1, 0, 1]),
  'synco': Object.freeze([1, 0, 0, 1, 0, 1, 1, 0]),
  'free': Object.freeze([1, 1, 1, 1, 1, 1, 1, 1]),
});
const withSoundShaper = (moduleName, mod) => (SOUND_SHAPER_MODULES.includes(moduleName) && mod
  ? { ...mod, soundShaper: { ...createSoundShaper(), ...(mod.soundShaper || {}) } }
  : mod);
// Compact DRY/WET mix (integer 0..100, default 100 = fully wet). Legacy files/presets omitting `mix` resolve to 100.
export const normalizeModuleMix = (v, fallback = 100) => (v == null || !Number.isFinite(Number(v))
  ? fallback
  : Math.round(Math.max(0, Math.min(100, Number(v)))));
// Rhythm static set-fraction shift (beats of 4/4): 0 = unshifted, 1/16 = 0.25, 1/8 = 0.5, 1/8D = 0.75, 1/4 = 1 (backbeat), 1/2 = 2.
export const DENSITY_SHIFT_BEATS = Object.freeze([0, 0.25, 0.5, 0.75, 1, 2]);
export const normalizeDensityShift = (v) => (DENSITY_SHIFT_BEATS.includes(Number(v)) ? Number(v) : 0);
// One-Click Groove (09 RHYTHM): 8-step pattern + micro-slice windows. Deterministic from grooveSeed.
export const GROOVE_STEP_STATES = Object.freeze(['normal', 'accent', 'rest', 'ratchet']);
export const GROOVE_SLICE_OPTIONS = Object.freeze([0, 2, 4, 8]);
export const GROOVE_STEP_COUNT = 8;
export const normalizeGrooveLock = (v) => v === true;
export const normalizeGrooveSlices = (v) => (GROOVE_SLICE_OPTIONS.includes(Number(v)) ? Number(v) : 0);
export const normalizeGrooveSeed = (v) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n >= 0 ? n % 2147483647 : 0;
};
export const normalizeGrooveSteps = (v) => (Array.isArray(v) && v.length === GROOVE_STEP_COUNT && v.every((s) => GROOVE_STEP_STATES.includes(s))
  ? [...v]
  : Array(GROOVE_STEP_COUNT).fill('normal'));
export const normalizeGrooveFields = (d) => ({
  grooveLock: normalizeGrooveLock(d?.grooveLock),
  grooveSlices: normalizeGrooveSlices(d?.grooveSlices),
  grooveSeed: normalizeGrooveSeed(d?.grooveSeed),
  grooveSteps: normalizeGrooveSteps(d?.grooveSteps),
});
export const normalizeGrooveParam = (key, v) => {
  if (key === 'grooveLock') return normalizeGrooveLock(v);
  if (key === 'grooveSlices') return normalizeGrooveSlices(v);
  if (key === 'grooveSeed') return normalizeGrooveSeed(v);
  if (key === 'grooveSteps') return normalizeGrooveSteps(v);
  return undefined;
};
// Deterministic hash -> [0, 1) for (seed, index). The same seed always yields the same groove.
const grooveRandom = (seed, i) => {
  let x = (Math.imul(seed + 1, 0x9e3779b1) ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d) >>> 0;
  x ^= x >>> 12;
  return (x >>> 0) / 4294967296;
};
const pickGrooveStep = (r, i) => {
  if (i === 0) return r < 0.6 ? 'accent' : 'normal';
  if (i % 4 === 0) return r < 0.25 ? 'accent' : 'normal';
  if (r < 0.2) return 'rest';
  if (r < 0.32) return 'ratchet';
  if (r < 0.45) return 'accent';
  return 'normal';
};
// Advances the seed by one and derives a fresh 8-step pattern and slice count from the new seed.
export function buildGroovePattern(currentSeed) {
  const grooveSeed = normalizeGrooveSeed(currentSeed) + 1;
  const grooveSteps = Array.from({ length: GROOVE_STEP_COUNT }, (_, i) => pickGrooveStep(grooveRandom(grooveSeed, i), i));
  const grooveSlices = GROOVE_SLICE_OPTIONS[Math.floor(grooveRandom(grooveSeed, GROOVE_STEP_COUNT) * GROOVE_SLICE_OPTIONS.length)];
  return { grooveSeed, grooveSteps, grooveSlices };
}

const withModuleMix = (moduleName, mod) => (SHAPER_HEADER_MIX_MODULES.includes(moduleName) && mod
  ? { ...mod, mix: normalizeModuleMix(mod.mix, SHAPER_HEADER_MIX_DEFAULTS[moduleName] ?? 100) }
  : mod);
// RFC-014 corridor migration: legacy overdrive `drive` -> driveMin (driveMax 85); legacy pan `spread`/`offset`/`depth` -> panLeft/panRight.
// Modules already on corridor keys pass through untouched (idempotent).
const migrateCorridorModule = (moduleName, mod) => {
  if (!mod || typeof mod !== 'object') return mod;
  if (moduleName === 'overdrive' && mod.drive !== undefined) {
    const { drive, ...rest } = mod;
    return { ...rest, driveMin: Number(drive), driveMax: Number(rest.driveMax ?? 85) };
  }
  if (moduleName === 'pan' && (mod.spread !== undefined || mod.offset !== undefined || mod.depth !== undefined)) {
    const { spread, offset, depth, ...rest } = mod;
    const half = Math.max(0, Math.min(200, Number(spread ?? depth ?? 100))) / 2;
    const center = Math.max(-100, Math.min(100, Number(offset ?? 0)));
    return { ...rest, panLeft: Math.max(-100, center - half), panRight: Math.min(100, center + half) };
  }
  return mod;
};

// Zone C1 EXCITER modes (UI values). Anything unknown falls back to 'harmonic' (bypass).
export const TRACK_EXCITER_MODES = EXCITER_MODES;
const normalizeExciterMode = (mode) => (TRACK_EXCITER_MODES.includes(mode) ? mode : 'harmonic');

const createTrack = (id, toneIndex = 1, rawDataType = 'psr-vela', dataType = resolveDatasetId(rawDataType)) => ({
  id,
  name: `Track ${id}`,
  toneIndex,
  toneName: TRACK_PALETTE_NAMES[(toneIndex - 1) % TRACK_PALETTE.length],
  color: TRACK_PALETTE[(toneIndex - 1) % TRACK_PALETTE.length],
  dataType,
  ...stockTrackFields(dataType),
  modulationMatrix: getDatasetVectorConfig(dataType).defaultMatrix,
  mixer: { volume: 80, pan: 0, tilt: 0, mute: false, solo: false },
  exciterMode: 'harmonic',
  mappingModules: {
    pitch: { enabled: true, register: 0, snap: 0, depth: 50, glide: 0, glideMode: 'glide', coarse: 0, fine: 0, mix: 100, soundShaper: createSoundShaper() },
    velocity: { enabled: false, mode: 'expander', floor: 0, depth: 100, drive: 0, smooth: 10 },
    filter: { enabled: true, cutoff: 2500, cutoffHigh: 3400, resonance: 1.5, pipSnap: false, mix: 100, soundShaper: createSoundShaper() },
    overdrive: { enabled: false, mode: INITIAL_BOOT_STATE.overdrive.mode, driveMin: INITIAL_BOOT_STATE.overdrive.driveMin, driveMax: INITIAL_BOOT_STATE.overdrive.driveMax, soundShaper: { ...createSoundShaper(), rate: 0.45, depth: 0.65 } },
    eq: { enabled: false, topology: 'api', low: 0, lowMid: 0, mid: 0, highMid: 0, high: 0 },
    pan: { enabled: true, panLeft: INITIAL_BOOT_STATE.pan.panLeft, panRight: INITIAL_BOOT_STATE.pan.panRight, mix: 100, soundShaper: createSoundShaper() },
    delay: { enabled: false, time: '1/8', feedback: 30, mix: 30, soundShaper: createSoundShaper() },
    density: { enabled: true, rate: 4, mix: 100, shift: 0, ...normalizeGrooveFields(), soundShaper: createSoundShaper() },
    arpeggiator: { enabled: false, direction: 'up', division: '1/16', steps: 4, cascade: 35, shimmer: 0, timbre: 0, mix: 100 },
    reverb: { mode: 'room', preset: 'Tight Studio Room', ...REVERB_PRESETS['Tight Studio Room'], damping: REVERB_PRESETS['Tight Studio Room'].highDamp, mix: 30, enabled: true, soundShaper: { ...createSoundShaper(), preset: '4/4', stepDiv: '1/4', sync: true, mode: 'synced' } }
  },
  dataSculpting: {
    slew: { enabled: true, amount: 20 },
    invert: { enabled: false },
    timeStretch: { enabled: false, factor: 1.0 }
  }
});

const MOD_SOURCE_IDS = ['telemetry', 'lfo1', 'lfo2', 'macro'];
const deepClone = (v) => JSON.parse(JSON.stringify(v));

// Deep-clones a matrix and guarantees telemetry.vectorId exists in the target dataset's vector list.
const cloneMatrixForDataType = (matrix, dataType) => {
  const cfg = getDatasetVectorConfig(dataType);
  const next = deepClone(matrix || cfg.defaultMatrix);
  MOD_SOURCE_IDS.forEach((sid) => {
    if (!next[sid]) next[sid] = deepClone(cfg.defaultMatrix[sid]);
    if (!Array.isArray(next[sid].targets)) next[sid].targets = [];
  });
  if (!cfg.vectors.some((v) => v.id === next.telemetry.vectorId)) {
    next.telemetry.vectorId = cfg.defaultMatrix.telemetry.vectorId;
  }
  return next;
};

// Push every attenuverter depth of a track's matrix straight to the live audio graph (no-op when silent).
const syncLiveModDepths = (trackId, matrix) => {
  const synth = typeof window !== 'undefined' ? window.__astroSonicSynth : null;
  if (!synth || typeof synth.updateLiveModDepth !== 'function' || !matrix) return;
  MOD_SOURCE_IDS.forEach((sid) => {
    (matrix[sid]?.targets || []).forEach((t) => {
      synth.updateLiveModDepth(trackId, t.dest, t.muted ? 0 : (Number(t.depth) || 0), sid);
    });
  });
};

const readUserGlobalPresets = () => {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(GLOBAL_USER_PRESETS_KEY) : null;
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (e) {
    return {};
  }
};

// Build a full track list from a preset snapshot (merged over fresh createTrack defaults).
const buildTracksFromSnapshot = (snapTracks) => snapTracks.slice(0, MAX_TRACKS).map((t, i) => {
  const base = createTrack(Number(t?.id) || i + 1, Number(t?.toneIndex) || i + 1, resolveDatasetId(t?.dataType || CUSTOM_FALLBACK_DATA_TYPE));
  const mm = { ...base.mappingModules };
  Object.keys(t?.mappingModules || {}).forEach((k) => { mm[k] = { ...(mm[k] || {}), ...t.mappingModules[k] }; });
  Object.keys(mm).forEach((k) => { mm[k] = withModuleMix(k, mm[k]); });
  if (!mm.arpeggiator) mm.arpeggiator = { enabled: false, direction: 'up', division: '1/16', steps: 4, cascade: 35, shimmer: 0, mix: 100 };

  const dataType = resolveDatasetId(t?.dataType || base.dataType);
  return {
    ...base,
    ...deepClone(t),
    exciterMode: normalizeExciterMode(t?.exciterMode),
    dataType,
    ...stockTrackFields(dataType),
    mixer: { ...base.mixer, ...(t?.mixer || {}) },
    mappingModules: mm,
    dataSculpting: { ...base.dataSculpting, ...(t?.dataSculpting || {}) },
    modulationMatrix: cloneMatrixForDataType(t?.modulationMatrix, dataType),
  };
});

// Flagship default preset hydrates tracks / transport on a fresh boot (persisted sessions still override).
const FLAGSHIP_PRESET = FACTORY_GLOBAL_PRESETS[DEFAULT_GLOBAL_PRESET_KEY];
const FLAGSHIP_TRANSPORT = (FLAGSHIP_PRESET && FLAGSHIP_PRESET.globalTransport) || {};

export const useAppStore = create(persist((set, get) => ({
  // --- DEVELOPER MODE (localStorage-persisted, excluded from the session slice) ---
  devMode: readDevMode(),
  setDevMode: (bool) => {
    const next = Boolean(bool);
    try { localStorage.setItem(DEV_MODE_STORAGE_KEY, String(next)); } catch (e) { /* storage unavailable */ }
    set({ devMode: next });
  },

  // --- GLOBAL CONSOLE PRESETS (C0.6b) ---
  globalPresetKey: DEFAULT_GLOBAL_PRESET_KEY,
  userGlobalPresets: readUserGlobalPresets(),
  applyGlobalPreset: (presetKey) => {
    // Live switch: while the transport runs, route through the engine's fade -> flush -> cold restart path
    // (identical to the C0 dropdown). The nested call from transitionPreset sees _presetTransitioning and applies inline.
    const liveEngine = typeof window !== 'undefined' ? window.__astroSonicSynth : null;
    if (get().isPlaying && liveEngine && typeof liveEngine.transitionPreset === 'function' && !liveEngine._presetTransitioning) {
      liveEngine.transitionPreset(() => get().applyGlobalPreset(presetKey));
      return;
    }
    const user = readUserGlobalPresets();
    const preset = FACTORY_GLOBAL_PRESETS[presetKey] || user[presetKey];
    if (!preset || !Array.isArray(preset.tracks) || preset.tracks.length === 0) return;
    const gt = preset.globalTransport || {};
    const mb = preset.masterBus || {};
    const s0 = get();
    const known = new Set((s0.customDatasets || []).map((c) => c.id));
    const tracks = buildTracksFromSnapshot(preset.tracks).map((t) => syncTrackReverbPresetName(
      isCustomId(t.dataType) && !known.has(t.dataType)
        ? { ...t, dataType: CUSTOM_FALLBACK_DATA_TYPE, modulationMatrix: cloneMatrixForDataType(t.modulationMatrix, CUSTOM_FALLBACK_DATA_TYPE) }
        : t
    ));
    const selected = tracks.find((t) => t.id === preset.selectedTrackId)
      || tracks.find((t) => t.id === s0.selectedTrackId)
      || tracks[0];
    set({
      tracks,
      selectedTrackId: selected.id,
      currentDataType: selected.dataType,
      bpm: Math.max(40, Math.min(240, Number(gt.bpm) || s0.bpm)),
      totalBars: Number(gt.totalBars) || s0.totalBars,
      scale: gt.scale || s0.scale,
      masterVolume: Math.max(0, Math.min(100, Number.isFinite(Number(gt.masterVolume)) ? Number(gt.masterVolume) : s0.masterVolume)),
      ...hydrateMasterBusSnapshot(mb, s0),
      visualizerSource: ['track', 'master'].includes(preset.visualizerSource) ? preset.visualizerSource : s0.visualizerSource,
      globalPresetKey: presetKey,
      userGlobalPresets: user,
    });
    if (s0.isPlaying) tracks.forEach((t) => syncLiveModDepths(t.id, t.modulationMatrix));
  },
  saveGlobalUserPreset: (presetName) => {
    const name = String(presetName || '').trim();
    if (!name) return;
    const s = get();
    const key = `user-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'preset'}`;
    const snapshot = {
      name,
      globalTransport: { bpm: s.bpm, totalBars: s.totalBars, scale: s.scale, masterVolume: s.masterVolume },
      masterBus: deepClone(s.masterBus),
      tracks: deepClone(s.tracks),
    };
    const updated = { ...readUserGlobalPresets(), [key]: snapshot };
    try { localStorage.setItem(GLOBAL_USER_PRESETS_KEY, JSON.stringify(updated)); } catch (e) { /* storage unavailable */ }
    set({ userGlobalPresets: updated, globalPresetKey: key });
  },

  copyModulationMatrix: (sourceTrackId, targetTrackId) => {
    const s = get();
    const source = s.tracks.find((t) => String(t.id) === String(sourceTrackId));
    const target = s.tracks.find((t) => String(t.id) === String(targetTrackId));
    if (!source || !target || source.id === target.id) return;
    const cloned = cloneMatrixForDataType(source.modulationMatrix, target.dataType);
    // Full insert rack (sculpt, pitch, velocity, reverb, filter, overdrive, eq, pan, density, delay) + data sculpting.
    const clonedModules = {};
    Object.keys(source.mappingModules || {}).forEach((k) => {
      if (source.mappingModules[k]) clonedModules[k] = deepClone(source.mappingModules[k]);
    });
    const clonedSculpt = source.dataSculpting ? deepClone(source.dataSculpting) : undefined;
    // Fresh object identities everywhere so Zustand subscribers (useSynthEngine live sync) see the change.
    set({
      tracks: s.tracks.map((t) => (t.id === target.id
        ? {
          ...t,
          modulationMatrix: cloned,
          mappingModules: { ...t.mappingModules, ...clonedModules },
          ...(clonedSculpt ? { dataSculpting: clonedSculpt } : {}),
        }
        : t)),
    });
    if (s.isPlaying) syncLiveModDepths(target.id, cloned);
  },

  overwriteTrack: (sourceId, targetId) => set((state) => {
    const sourceTrack = state.tracks.find((t) => t.id === sourceId);
    if (!sourceTrack) return state;
    const clonedSource = deepClone(sourceTrack);
    
    return {
      tracks: state.tracks.map((t) => 
        t.id === targetId 
          ? { ...clonedSource, id: targetId, name: t.name } // Inherit settings, preserve target's slot ID and name
          : t
      )
    };
  }),

  // --- MULTI-TRACK STATE ---
  selectedTrackId: 1,
  tracks: FLAGSHIP_PRESET ? buildTracksFromSnapshot(FLAGSHIP_PRESET.tracks).map((t) => syncTrackReverbPresetName(t)) : [createTrack(1, 1)],

  // --- GLOBAL TRANSPORT STATE ---
  isPlaying: false,
  // Global Rack Bypass (RAW / FX): volatile, never persisted (resets on reload)
  rackBypassed: false,
  toggleRackBypass: () => set((s) => ({ rackBypassed: !s.rackBypassed })),
  // 04 REVERB Sound Shaper target: 'wet' (default gate / duck of the wet send) | 'size' | 'damping'.
  reverbShaperTarget: 'wet',
  setReverbShaperTarget: (t) => set({ reverbShaperTarget: resolveReverbShaperTarget(t) }),
  bpm: FLAGSHIP_TRANSPORT.bpm ?? INITIAL_BOOT_STATE.bpm,
  totalBars: FLAGSHIP_TRANSPORT.totalBars ?? INITIAL_BOOT_STATE.totalBars,
  scale: FLAGSHIP_TRANSPORT.scale ?? INITIAL_BOOT_STATE.scale,
  masterVolume: FLAGSHIP_TRANSPORT.masterVolume ?? INITIAL_BOOT_STATE.masterVolume,
  visualizerSource: INITIAL_BOOT_STATE.visualizerSource,
  masterLimiterMode: normalizeLimiterMode(FLAGSHIP_PRESET?.masterBus?.masterLimiterMode ?? DEFAULT_LIMITER_MODE), // Event Horizon Ceiling: 'clean' | 'warm' | 'brickwall'
  currentDataType: resolveDatasetId(FLAGSHIP_PRESET?.tracks?.[0]?.dataType || 'psr-vela'), // mirrors the selected track's dataType

  // --- CUSTOM INGESTS (metadata only; Float32Array payloads live in IndexedDB 'AstroSonicVault') ---
  // Item shape: { id, title, desc, category: 'Custom Ingests', points, format, dateAdded }
  customDatasets: [],
  // Reactive revision counter: bumped on every dataset registration so the synth engine can
  // regenerate only the tracks bound to the changed dataset (never a full restart).
  customDatasetRevision: { id: null, seq: 0 },

  // --- PARAMETER MAPPING ENGINE (COLUMN 2) ---
  pitch: {
    enabled: false,
    depth: 50,
    register: 0,
    snap: 0,
    glide: 0,
    mix: 100
  },
  velocity: {
    enabled: false,
    mode: 'expander',
    floor: 0,
    depth: 100,
    drive: 0,
    smooth: 10,
    curve: 0
  },
  filter: {
    enabled: false,
    mode: 'lowpass',
    depth: 100,
    cutoff: 200,
    res: 10,
    mix: 100
  },
  density: {
    enabled: false,
    depth: 75,
    grid: 8,
    gate: 50,
    thresh: 20,
    mix: 100,
    shift: 0,
    ...normalizeGrooveFields()
  },
  pan: {
    enabled: true,
    mode: 'data',
    panLeft: -50,
    panRight: 50,
    mix: 100
  },
  overdrive: {
    ...INITIAL_BOOT_STATE.overdrive
  },

  // --- MASTER RACK & EFFECTS (COLUMN 3) ---
  eq: {
    enabled: true,
    topology: 'api',
    bands: [0, 0, 0, 0, 0] // 60, 250, 1000, 4000, 12000
  },
  spatial: {
    stereoWidth: 100,
    monoBass: 140
  },
  // Zone C3 Master Bus Console state (single source of truth for EQ / COMP / Spatial / Limiter).
  // Mirrors MasterBusEngine param keys for the UI; sanitized to contract ranges at DSP time.
  masterBus: {
    eqEnabled: true,
    compEnabled: true,
    sub: 20,
    low: 0,
    lowMid: 0,
    mid: 0,
    air: 0,
    thresh: -20,
    ratio: 2,
    attack: 10,
    release: 150,
    makeup: 0,
    scFilter: 20,
    spatialEnabled: true,
    limiterEnabled: true,
    width: 1,
    mono: 0,
    push: 0,
    ceil: -0.3,
    limiterMode: 'clean',
    lowHz: EQ_HZ_RANGE.low.def,
    midLowHz: EQ_HZ_RANGE.midLow.def,
    midHighHz: EQ_HZ_RANGE.midHigh.def,
    airHz: EQ_HZ_RANGE.air.def,
  },
  reverb: {
    enabled: true,
    mode: 'freeverb',
    preset: 'station',
    decay: 2.0,
    damp: 6000,
    wet: 30,
    irPreset: 'hangar',
    irPreDelay: 0,
    customIrName: null
  },

  // --- UI / PRESENTATION STATE ---
  activeModal: null, // e.g. 'OBSERVATORY' | null
  openModal: (modalType) => set({ activeModal: modalType }),
  closeModal: () => set({ activeModal: null }),
  // 5-step spotlight walkthrough (volatile, non-blocking overlay). 0 = inactive, 1..5 = active step.
  walkthroughStep: 0,
  startWalkthrough: () => set({ walkthroughStep: 1 }),
  setWalkthroughStep: (n) => set({ walkthroughStep: Math.max(0, Math.min(5, Number(n) || 0)) }),
  stopWalkthrough: () => set({ walkthroughStep: 0 }),
  // Non-blocking floating lab window (volatile: excluded from persistence, resets on reload)
  // Multi-window: each lab type owns an independent entry; labZCounter is monotonic.
  floatingLabs: {
    REVERB: { open: false, isMaximized: false, zIndex: 50, rect: { ...DEFAULT_LAB_RECTS.REVERB } },
    PROVENANCE: { open: false, isMaximized: false, zIndex: 50, rect: { ...DEFAULT_LAB_RECTS.PROVENANCE } },
    OBSERVATORY: { open: false, isMaximized: false, zIndex: 50, rect: { ...DEFAULT_LAB_RECTS.OBSERVATORY } },
    ...Object.fromEntries(
      Object.keys(DEFAULT_LAB_RECTS)
        .filter((k) => k.startsWith('MOD_'))
        .map((k) => [k, { open: false, isMaximized: false, zIndex: 50, rect: { ...DEFAULT_LAB_RECTS[k] } }])
    ),
  },
  labZCounter: 50,
  // Observatory -> Sanitizer bridge draft (volatile): { id, name, points, archetype, periodMs, domainUnit } | null
  ingestDraft: null,
  clearIngestDraft: () => set({ ingestDraft: null }),
  // Observatory -> Sanitizer handoff: the draft stays in the store; the unified Observatory (StagingBay) consumes it.
  sendToSanitizer: (draft) => set((s) => {
    const z = s.labZCounter + 1;
    const obs = s.floatingLabs.OBSERVATORY;
    // Append "(Sanitizer Test)" suffix to the name
    const sanitizedDraft = {
      ...draft,
      name: draft.name ? `${draft.name} (Sanitizer Test)` : 'Sanitizer Test'
    };
    return {
      ingestDraft: sanitizedDraft,
      labZCounter: z,
      floatingLabs: {
        ...s.floatingLabs,
        OBSERVATORY: { ...obs, open: true, isMaximized: false, zIndex: z, payload: { view: 'sanitizer' } },
      },
    };
  }),
  openFloatingLab: (type, payload = null) => set((s) => {
    const cur = s.floatingLabs[type];
    if (!cur) return {};
    const z = s.labZCounter + 1;
    let rect = fitModLabToViewport(type, placeLabOnOpen(type, enforceLabFloor(type, cur.rect)));
    if (type.startsWith('MOD_')) {
      // Nudge +28,+28 when another open MOD_* window already occupies the same (x, y).
      const collides = Object.keys(s.floatingLabs).some((k) =>
        k !== type && k.startsWith('MOD_') && s.floatingLabs[k].open &&
        s.floatingLabs[k].rect.x === rect.x && s.floatingLabs[k].rect.y === rect.y
      );
      if (collides) {
        const maxX = Math.max(0, (typeof window !== 'undefined' ? window.innerWidth : 1280) - rect.w);
        const maxY = Math.max(0, (typeof window !== 'undefined' ? window.innerHeight : 800) - rect.h);
        rect = { ...rect, x: Math.min(rect.x + 28, maxX), y: Math.min(rect.y + 28, maxY) };
      }
    }
    return {
      labZCounter: z,
      floatingLabs: { ...s.floatingLabs, [type]: { ...cur, open: true, zIndex: z, payload, rect } },
    };
  }),
  toggleFloatingLab: (type) => set((s) => {
    const cur = s.floatingLabs[type];
    if (!cur) return {};
    if (cur.open) {
      return { floatingLabs: { ...s.floatingLabs, [type]: { ...cur, open: false, isMaximized: false } } };
    }
    const z = s.labZCounter + 1;
    return {
      labZCounter: z,
      floatingLabs: { ...s.floatingLabs, [type]: { ...cur, open: true, zIndex: z } },
    };
  }),
  // Without a valid type (legacy callers inside lab views), targets the top-most open lab.
  closeFloatingLab: (type) => set((s) => {
    const key = resolveLabKey(s.floatingLabs, type);
    if (!key) return {};
    return { floatingLabs: { ...s.floatingLabs, [key]: { ...s.floatingLabs[key], open: false, isMaximized: false, payload: null } } };
  }),
  // Closes every open floating lab (used by GuidedWalkthrough step navigation so spotlight windows never block a step).
  closeAllFloatingLabs: () => set((s) => ({
    floatingLabs: Object.fromEntries(
      Object.entries(s.floatingLabs).map(([k, l]) => [k, { ...l, open: false, isMaximized: false, payload: null }])
    ),
  })),
  focusFloatingLab: (type) => set((s) => {
    const cur = s.floatingLabs[type];
    if (!cur || !cur.open) return {};
    const maxZ = Math.max(...Object.values(s.floatingLabs).map((l) => l.zIndex));
    if (cur.zIndex === maxZ && cur.zIndex === s.labZCounter) return {};
    const z = s.labZCounter + 1;
    return {
      labZCounter: z,
      floatingLabs: { ...s.floatingLabs, [type]: { ...cur, zIndex: z } },
    };
  }),
  toggleMaximizeFloatingLab: (type) => set((s) => {
    const key = resolveLabKey(s.floatingLabs, type);
    if (!key) return {};
    return { floatingLabs: { ...s.floatingLabs, [key]: { ...s.floatingLabs[key], isMaximized: !s.floatingLabs[key].isMaximized } } };
  }),
  setFloatingLabRect: (type, rect) => set((s) => {
    const cur = s.floatingLabs[type];
    if (!cur) return {};
    return { floatingLabs: { ...s.floatingLabs, [type]: { ...cur, rect: enforceLabFloor(type, { ...cur.rect, ...rect }) } } };
  }),
  theme: 'default',
  visMode: 'timeline', // 'timeline' | 'off'
  searchQuery: '',
  infoBlurbOpen: false,
  drawersOpen: {
    pitch: false,
    velocity: true,
    filter: false,
    overdrive: false,
    eq: true,
    pan: true,
    density: false,
    slew: false,
    reverb: true
  },

  // --- ACTIONS ---
  setSelectedTrackId: (id) => set((s) => {
    const target = (s.tracks || []).find((t) => t.id === id);
    return {
      selectedTrackId: id,
      currentDataType: target?.dataType || s.currentDataType
    };
  }),
  addTrack: () => set((state) => {
    if (state.tracks.length >= MAX_TRACKS) return state;
    const tracks = state.tracks || [];
    const nextId = tracks.length > 0 ? Math.max(...tracks.map((t) => t.id)) + 1 : 1;

    // Look at the immediate predecessor to guarantee non-adjacent colors
    const lastTrack = tracks.length > 0 ? tracks[tracks.length - 1] : null;
    const lastTone = lastTrack?.toneIndex || 0;
    const nextTone = (lastTone % TRACK_PALETTE.length) + 1; // 1 -> 2 -> ... -> 10 -> 1...

    // Default dataset: first one in the rotation not already used by another track
    const usedTypes = new Set(tracks.map((t) => t.dataType));
    const nextDataType =
      TRACK_DATASET_ORDER.find((d) => !usedTypes.has(d)) ||
      TRACK_DATASET_ORDER[(nextId - 1) % TRACK_DATASET_ORDER.length];

    return {
      tracks: [...tracks, createTrack(nextId, nextTone, nextDataType)],
      selectedTrackId: nextId,
      currentDataType: nextDataType
    };
  }),
  removeTrack: (id) => set((s) => {
    if (s.tracks.length <= 1) return {};
    const removedIndex = s.tracks.findIndex((t) => t.id === id);
    if (removedIndex < 0) return {};
    const removedTrack = s.tracks[removedIndex];
    const wasSoloed = Boolean(removedTrack.solo ?? removedTrack.mixer?.solo);
    // Surviving tracks keep their object identity (no audio mutation) unless a solo state must be cleared
    let tracks = s.tracks.filter((t) => t.id !== id);
    if (wasSoloed) {
      // The solo owner is gone: clear any residual solo flag so no remaining track is muted or gain-jumped
      tracks = tracks.map((t) => (
        (t.solo || t.mixer?.solo)
          ? { ...t, solo: false, mixer: { ...t.mixer, solo: false } }
          : t
      ));
    }
    const removedSelected = s.selectedTrackId === id;
    // Nearest valid neighbour: the track that slides into the removed slot, else the new last track
    const neighbour = removedSelected ? tracks[Math.min(removedIndex, tracks.length - 1)] : null;
    return {
      tracks,
      selectedTrackId: removedSelected ? neighbour.id : s.selectedTrackId,
      currentDataType: removedSelected ? (neighbour.dataType || s.currentDataType) : s.currentDataType,
      ...(wasSoloed ? { soloTrackId: null } : {})
    };
  }),
  renameTrack: (id, name) =>
    set((s) => ({
      tracks: s.tracks.map((t) => (t.id === id ? { ...t, name } : t)),
    })),
  // Portable session metadata (title, notes, ...) carried inside .astrosonic files.
  sessionMetadata: {},
  // Hydrates a parsed .astrosonic bundle (embedded vault assets must already be restored).
  // Whitelists incoming keys; volatile runtime keys (isPlaying, activeModal, rackBypassed, floatingLab) are quarantined.
  loadSessionState: (sessionData) => set((s) => {
    const d = sessionData && typeof sessionData === 'object' ? sessionData : null;
    if (!d || !Array.isArray(d.tracks) || d.tracks.length === 0) return {};
    const gt = d.globalTransport || {};
    const mb = d.masterBus || {};
    const assets = d.embeddedAssets || {};
    const embedded = (Array.isArray(assets.customDatasets) ? assets.customDatasets : [])
      .filter((a) => a && isCustomId(a.id))
      .map((a) => {
        const m = a.metadata || {};
        return {
          id: a.id,
          title: m.title || a.id,
          desc: m.desc || '',
          category: 'Custom Ingests',
          points: Number(m.points) || 0,
          format: m.format || 'unknown',
          dateAdded: m.dateAdded || new Date().toISOString(),
          ...pickArchetypeFields(m)
        };
      });
    const embeddedIds = new Set(embedded.map((a) => a.id));
    const customDatasets = [...(s.customDatasets || []).filter((c) => !embeddedIds.has(c.id)), ...embedded];
    const known = new Set(customDatasets.map((c) => c.id));
    const guard = (dt) => (isCustomId(dt) && !known.has(dt) ? CUSTOM_FALLBACK_DATA_TYPE : dt);
    const tracks = d.tracks.map((t, i) => {
      const base = createTrack(Number(t?.id) || i + 1, Number(t?.toneIndex) || 1, guard(t?.dataType) || CUSTOM_FALLBACK_DATA_TYPE);
      const mm = { ...base.mappingModules };
      Object.keys(t?.mappingModules || {}).forEach((k) => { mm[k] = { ...(mm[k] || {}), ...t.mappingModules[k] }; });
      Object.keys(mm).forEach((k) => { mm[k] = withModuleMix(k, mm[k]); });
      if (!mm.delay) mm.delay = { enabled: false, time: '1/8', feedback: 30, mix: 0 };
      if (!mm.arpeggiator) mm.arpeggiator = { enabled: false, direction: 'up', division: '1/16', steps: 4, cascade: 35, shimmer: 0, mix: 100 };
      return {
        ...base,
        ...t,
        dataType: resolveDatasetId(guard(t?.dataType) || base.dataType),
        ...stockTrackFields(resolveDatasetId(guard(t?.dataType) || base.dataType)),
        mixer: { ...base.mixer, ...(t?.mixer || {}) },
        mappingModules: mm,
        metadata: customTrackMetadata(resolveDatasetId(guard(t?.dataType) || base.dataType), customDatasets),
        dataSculpting: { ...base.dataSculpting, ...(t?.dataSculpting || {}) }
      };
    });
    const selected = tracks.find((t) => t.id === d.selectedTrackId) || tracks[0];
    return {
      isPlaying: false,
      activeModal: null,
      ingestDraft: null,
      rackBypassed: false,
      floatingLabs: Object.fromEntries(
        Object.entries(s.floatingLabs).map(([k, l]) => [k, { ...l, open: false, isMaximized: false }])
      ),
      tracks,
      selectedTrackId: selected.id,
      currentDataType: selected.dataType,
      customDatasets,
      bpm: Math.max(40, Math.min(240, Number(gt.bpm) || s.bpm)),
      totalBars: Number(gt.totalBars) || s.totalBars,
      scale: gt.scale || s.scale,
      masterVolume: Math.max(0, Math.min(100, Number.isFinite(Number(gt.masterVolume)) ? Number(gt.masterVolume) : s.masterVolume)),
      ...hydrateMasterBusSnapshot(mb, s),
      sessionMetadata: d.sessionMetadata && typeof d.sessionMetadata === 'object' ? { ...d.sessionMetadata } : {},
      visualizerSource: ['track', 'master'].includes(d.visualizerSource) ? d.visualizerSource : s.visualizerSource
    };
  }),
  // Export Desk: when true, WAV / MIDI exports also download the provenance manifest (.md)
  bundleManifest: false,
  setBundleManifest: (bundleManifest) => set({ bundleManifest: Boolean(bundleManifest) }),
  updateTrackMixer: (id, key, val) => set((s) => {
    // Track TILT is an integer percentage hard-clamped to -100..+100 (+/-11 dB shelves in the DSP).
    const v = key === 'tilt' ? Math.max(-100, Math.min(100, Math.round(Number(val) || 0))) : val;
    return { tracks: s.tracks.map((t) => t.id === id ? { ...t, mixer: { ...t.mixer, [key]: v } } : t) };
  }),
  setTrackExciterMode: (trackId, mode) => set((s) => {
    const next = normalizeExciterMode(mode);
    return { tracks: s.tracks.map((t) => (t.id === trackId ? { ...t, exciterMode: next } : t)) };
  }),
  updateTrackModule: (trackId, moduleName, paramKey, rawVal) => set((s) => {
    // Hard ceiling: delay feedback (percent) can never exceed 88 (0.88 gain) -> no runaway self-oscillation.
    const grooveVal = moduleName === 'density' ? normalizeGrooveParam(paramKey, rawVal) : undefined;
    const val = grooveVal !== undefined ? grooveVal
      : (moduleName === 'density' && paramKey === 'shift')
      ? normalizeDensityShift(rawVal)
      : (paramKey === 'mix' && SHAPER_HEADER_MIX_MODULES.includes(moduleName))
      ? normalizeModuleMix(rawVal, SHAPER_HEADER_MIX_DEFAULTS[moduleName] ?? 100)
      : (moduleName === 'delay' && paramKey === 'feedback' && Number.isFinite(Number(rawVal)))
      ? Math.max(0, Math.min(88, Number(rawVal)))
      : rawVal;
    // 04 REVERB: any manual edit of one of the 7 shaping controls reverts the preset label to 'Custom'.
    const markCustom = moduleName === 'reverb' && REVERB_CUSTOM_TRIGGER_KEYS.includes(paramKey);
    return {
    tracks: s.tracks.map((t) => (t.id === trackId && t.mappingModules[moduleName])
      ? { ...t, mappingModules: { ...t.mappingModules, [moduleName]: { ...t.mappingModules[moduleName], [paramKey]: val, ...(markCustom ? { preset: 'Custom' } : {}) } } }
      : t)
    };
  }),
  // One-Click Groove: advances grooveSeed and regenerates steps / slices. No-op while grooveLock is true.
  generateTrackGroove: (trackId) => set((s) => ({
    tracks: s.tracks.map((t) => {
      if (t.id !== trackId || !t.mappingModules?.density || t.mappingModules.density.grooveLock === true) return t;
      const next = buildGroovePattern(t.mappingModules.density.grooveSeed);
      return { ...t, mappingModules: { ...t.mappingModules, density: { ...t.mappingModules.density, ...next } } };
    })
  })),
  toggleTrackModulePower: (trackId, moduleName) => set((s) => ({
    tracks: s.tracks.map((t) => {
      if (t.id !== trackId) return t;
      const currentMod = t.mappingModules?.[moduleName] || { enabled: false };
      return {
        ...t,
        mappingModules: {
          ...t.mappingModules,
          [moduleName]: {
            ...currentMod,
            enabled: !currentMod.enabled,
          },
        },
      };
    }),
  })),
  // Sound Shaper: merges a partial patch into one eligible module's soundShaper (rate 0..1, depth -1..+1).
  updateTrackSoundShaper: (trackId, moduleName, patch) => set((s) => ({
    tracks: s.tracks.map((t) => {
      if (t.id !== trackId || !SOUND_SHAPER_MODULES.includes(moduleName) || !t.mappingModules?.[moduleName]) return t;
      const next = { ...withSoundShaper(moduleName, t.mappingModules[moduleName]).soundShaper, ...(patch || {}) };
      if (Number.isFinite(Number(next.rate))) next.rate = Math.max(0, Math.min(1, Number(next.rate)));
      if (Number.isFinite(Number(next.depth))) next.depth = Math.max(-1, Math.min(1, Number(next.depth)));
      return { ...t, mappingModules: { ...t.mappingModules, [moduleName]: { ...t.mappingModules[moduleName], soundShaper: next } } };
    })
  })),
  // Sound Shaper: flips one of the 8 rhythm steps (0 <-> 1) and wakes the shaper.
  toggleTrackSoundShaperStep: (trackId, moduleName, stepIndex) => set((s) => ({
    tracks: s.tracks.map((t) => {
      const i = Number(stepIndex);
      if (t.id !== trackId || !SOUND_SHAPER_MODULES.includes(moduleName) || !t.mappingModules?.[moduleName] || !Number.isInteger(i) || i < 0 || i > 7) return t;
      const cur = withSoundShaper(moduleName, t.mappingModules[moduleName]).soundShaper;
      const steps = Array.from({ length: 8 }, (_, k) => (cur.steps?.[k] ? 1 : 0));
      steps[i] = steps[i] ? 0 : 1;
      return { ...t, mappingModules: { ...t.mappingModules, [moduleName]: { ...t.mappingModules[moduleName], soundShaper: { ...cur, steps, enabled: true } } } };
    })
  })),
  // Sound Shaper: applies a rhythm preset (FREE keeps the current steps) and wakes the shaper.
  applyTrackSoundShaperPreset: (trackId, moduleName, preset) => set((s) => ({
    tracks: s.tracks.map((t) => {
      if (t.id !== trackId || !SOUND_SHAPER_MODULES.includes(moduleName) || !t.mappingModules?.[moduleName] || !Object.prototype.hasOwnProperty.call(SHAPER_PRESET_MASKS, preset)) return t;
      const cur = withSoundShaper(moduleName, t.mappingModules[moduleName]).soundShaper;
      const steps = preset === 'free' ? [...cur.steps] : [...SHAPER_PRESET_MASKS[preset]];
      return { ...t, mappingModules: { ...t.mappingModules, [moduleName]: { ...t.mappingModules[moduleName], soundShaper: { ...cur, preset, steps, enabled: true } } } };
    })
  })),
  updateDataSculpt: (trackId, paramKey, val) => set((s) => ({
    tracks: s.tracks.map((t) => t.id === trackId
      ? { ...t, dataSculpting: { ...t.dataSculpting, [paramKey]: val } }
      : t)
  })),

  setPlaying: (isPlaying) => set({ isPlaying }),
  togglePlay: () => set((state) => ({ isPlaying: !state.isPlaying })),
  setBpm: (bpm) => set({ bpm: Math.max(40, Math.min(240, Number(bpm) || 120)) }),
  setTotalBars: (totalBars) => set({ totalBars: Number(totalBars) || 1 }),
  setScale: (scale) => set({ scale }),
  setMasterVolume: (masterVolume) => set({ masterVolume: Math.max(0, Math.min(100, Number(masterVolume) || 0)) }),
  setMasterLimiterMode: (mode) => set((s) => {
    const limiterMode = normalizeLimiterMode(mode);
    return { masterLimiterMode: limiterMode, masterBus: { ...s.masterBus, limiterMode } };
  }),
  setDataType: (rawDataType) => set((s) => {
    const currentDataType = resolveDatasetId(rawDataType);
    const customDataset = (s.customDatasets || []).find((d) => d.id === currentDataType);
    const trackName = customDataset?.name || customDataset?.title;
    return {
      currentDataType,
      tracks: s.tracks.map((t) =>
        t.id === s.selectedTrackId
          ? { ...t, dataType: currentDataType, ...stockTrackFields(currentDataType), metadata: customTrackMetadata(currentDataType, s.customDatasets), modulationMatrix: getDatasetVectorConfig(currentDataType).defaultMatrix, ...(trackName ? { name: trackName } : {}) }
          : t
      ),
    };
  }),
  setTrackDataType: (trackId, rawDataType) => set((s) => {
    const dataType = resolveDatasetId(rawDataType);
    // Custom datasets hand their { archetype, periodMs } to the destination track.
    const customEntry = isCustomId(dataType) ? (s.customDatasets || []).find((d) => d.id === dataType) : null;
    const archetypeFields = customEntry && customEntry.archetype
      ? { archetype: customEntry.archetype, periodMs: customEntry.periodMs }
      : isStockTargetId(dataType)
        ? { archetype: defaultArchetypeForId(dataType), periodMs: defaultPeriodMsForId(dataType) }
        : { archetype: undefined, periodMs: undefined };
    return {
      currentDataType: s.selectedTrackId === trackId ? dataType : s.currentDataType,
      tracks: s.tracks.map((t) =>
        t.id === trackId
          ? {
              ...t,
              dataType,
              ...stockTrackFields(dataType),
              ...archetypeFields,
              // Custom tracks carry their saved Edit Prep recipe (metadata.recipe) so SynthEngine never misses it.
              metadata: customTrackMetadata(dataType, s.customDatasets),
              modulationMatrix: getDatasetVectorConfig(dataType).defaultMatrix,
              // Neutral zero-module default: custom datasets start with filter / velocity / density bypassed
              ...(isCustomId(dataType) ? { mappingModules: { ...t.mappingModules, filter: { ...t.mappingModules?.filter, enabled: false }, velocity: { ...t.mappingModules?.velocity, enabled: false }, density: { ...t.mappingModules?.density, enabled: false } } } : {})
            }
          : t
      ),
    };
  }),
  setTrackModulationMatrix: (trackId, matrix) =>
    set((state) => ({
      tracks: state.tracks.map((t) =>
        t.id === trackId ? { ...t, modulationMatrix: matrix } : t
      ),
    })),

  registerCustomDataset: (metadata) => set((s) => {
    if (!metadata || !isCustomId(metadata.id)) return {};
    const entry = {
      id: metadata.id,
      title: metadata.title || metadata.id,
      desc: metadata.desc || '',
      category: 'Custom Ingests',
      points: Number(metadata.points) || 0,
      format: metadata.format || 'unknown',
      dateAdded: metadata.dateAdded || new Date().toISOString(),
      metadata: pickProvenanceMeta(metadata),
      ...pickArchetypeFields(metadata)
    };
    const rest = (s.customDatasets || []).filter((d) => d.id !== entry.id);
    // Re-prepared datasets refresh the recipe carried by every track already bound to them.
    const tracks = (s.tracks || []).map((t) => (t.dataType === entry.id
      ? { ...t, metadata: customTrackMetadata(entry.id, [entry]) }
      : t));
    return {
      tracks,
      customDatasets: [...rest, entry],
      customDatasetRevision: { id: entry.id, seq: ((s.customDatasetRevision && s.customDatasetRevision.seq) || 0) + 1 }
    };
  }),
  // Alias used by the in-frame Observatory → Ingest handshake (Option A).
  inductDataset: (metadata) => set((s) => {
    if (!metadata || !isCustomId(metadata.id)) return {};
    const entry = {
      id: metadata.id,
      title: metadata.title || metadata.id,
      desc: metadata.desc || '',
      category: 'Custom Ingests',
      points: Number(metadata.points) || 0,
      format: metadata.format || 'unknown',
      dateAdded: metadata.dateAdded || new Date().toISOString(),
      metadata: pickProvenanceMeta(metadata),
      ...pickArchetypeFields(metadata)
    };
    const rest = (s.customDatasets || []).filter((d) => d.id !== entry.id);
    return {
      customDatasets: [...rest, entry],
      customDatasetRevision: { id: entry.id, seq: ((s.customDatasetRevision && s.customDatasetRevision.seq) || 0) + 1 }
    };
  }),
  // Loads every record's metadata from the IndexedDB vault into Zustand (vault is source of truth).
  hydrateCustomDatasets: async () => {
    try {
      const records = await listCustomDatasets();
      const entries = (records || [])
        .filter((m) => m && isCustomId(m.id))
        .map((m) => ({
          id: m.id,
          title: m.title || m.id,
          desc: m.desc || '',
          category: 'Custom Ingests',
          points: Number(m.points) || 0,
          format: m.format || 'unknown',
          dateAdded: m.dateAdded || new Date().toISOString(),
          metadata: pickProvenanceMeta(m),
          ...pickArchetypeFields(m)
        }))
        .sort((a, b) => String(a.dateAdded).localeCompare(String(b.dateAdded)));
      set({ customDatasets: entries });
    } catch (err) {
      console.warn('[AstroSonicVault] hydrate failed', err);
    }
  },
  // Custom Dataset Sizzle CRUD: updates the live list immediately, then persists to the IndexedDB vault.
  updateCustomDatasetSizzle: async (id, sizzleText, extraMeta = {}) => {
    set((s) => ({
      customDatasets: s.customDatasets.map((d) =>
        d.id === id
          ? { ...d, metadata: { ...d.metadata, sizzle: sizzleText, ...extraMeta } }
          : d
      ),
    }));
    try {
      await updateCustomDatasetMetadata(id, { sizzle: sizzleText, ...extraMeta });
    } catch (err) {
      console.warn('[AstroSonicVault] sizzle update failed', err);
    }
  },
  removeCustomDataset: (id) => {
    set((s) => {
      const customDatasets = (s.customDatasets || []).filter((d) => d.id !== id);
      const tracks = (s.tracks || []).map((t) => (t.dataType === id ? { ...t, dataType: CUSTOM_FALLBACK_DATA_TYPE } : t));
      return {
        customDatasets,
        tracks,
        currentDataType: s.currentDataType === id ? CUSTOM_FALLBACK_DATA_TYPE : s.currentDataType
      };
    });
    deleteCustomDataset(id).catch((err) => console.warn('[AstroSonicVault] delete failed', err));
  },

  updatePitch: (updates) => set((s) => ({ pitch: { ...s.pitch, ...updates } })),
  updateVelocity: (updates) => set((s) => ({ velocity: { ...s.velocity, ...updates } })),
  updateFilter: (updates) => set((s) => ({ filter: { ...s.filter, ...updates } })),
  updateDensity: (updates) => set((s) => ({ density: { ...s.density, ...updates } })),
  updatePan: (updates) => set((s) => ({ pan: { ...s.pan, ...updates } })),
  updateOverdrive: (updates) => set((s) => ({ overdrive: { ...s.overdrive, ...updates } })),

  updateEqBand: (index, val) => set((s) => {
    const nextBands = [...s.eq.bands];
    nextBands[index] = Number(val);
    return { eq: { ...s.eq, bands: nextBands } };
  }),
  setEqTopology: (topology) => set((s) => ({ eq: { ...s.eq, topology } })),
  setEqEnabled: (enabled) => set((s) => ({ eq: { ...s.eq, enabled } })),

  updateSpatial: (updates) => set((s) => {
    const spatial = { ...s.spatial, ...updates };
    return {
      spatial,
      masterBus: {
        ...s.masterBus,
        width: Number.isFinite(Number(spatial.stereoWidth)) ? Number(spatial.stereoWidth) / 100 : s.masterBus.width,
        mono: Number.isFinite(Number(spatial.monoBass)) ? Number(spatial.monoBass) : s.masterBus.mono,
      },
    };
  }),
  // Master Bus Console patch. Keeps legacy spatial / masterLimiterMode in lockstep so
  // every existing consumer (engine, export, session) reads the same values.
  updateMasterBus: (patch) => set((s) => {
    const next = { ...s.masterBus, ...(patch && typeof patch === 'object' ? patch : {}) };
    const limiterMode = normalizeLimiterMode(next.limiterMode);
    return {
      masterBus: { ...next, limiterMode },
      spatial: { ...s.spatial, stereoWidth: Math.round(Number(next.width) * 100), monoBass: Number(next.mono) },
      masterLimiterMode: limiterMode,
    };
  }),
  updateReverb: (updates) => set((s) => ({ reverb: { ...s.reverb, ...updates } })),
  // 04 REVERB factory presets: applying one sets all 7 controls at once; any manual slider edit reverts the name to 'Custom'.
  applyReverbPreset: (trackId, presetName) => set((s) => {
    const p = REVERB_PRESETS[presetName];
    if (!p) return {};
    return {
      tracks: s.tracks.map((t) => (t.id === trackId && t.mappingModules?.reverb
        ? { ...t, mappingModules: { ...t.mappingModules, reverb: { ...t.mappingModules.reverb, ...p, damping: p.highDamp, preset: presetName } } }
        : t)),
    };
  }),

  setTheme: (theme) => {
    set({ theme });
    if (theme === 'default') {
      document.body.removeAttribute('data-theme');
    } else {
      document.body.setAttribute('data-theme', theme);
    }
  },
  setVisMode: (visMode) => set({ visMode }),
  setVisSource: (src) => set({ visualizerSource: src === 'master' ? 'master' : 'track' }),
  setVisualizerSource: (source) => {
    const valid = ['track', 'master'];
    set({ visualizerSource: valid.includes(source) ? source : 'track' });
  },
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  toggleInfoBlurb: () => set((s) => ({ infoBlurbOpen: !s.infoBlurbOpen })),
  toggleDrawer: (drawerId) => set((s) => ({
    drawersOpen: { ...s.drawersOpen, [drawerId]: !s.drawersOpen[drawerId] }
  })),

  // Consolidated Config Snapshot helper for Audio DSP & Exporters
  getConfigSnapshot: () => {
    const s = get();
    const activeTrack = (s.tracks || []).find((t) => t.id === s.selectedTrackId) || (s.tracks || [])[0];
    // Per-track reverb is the single canonical source. The global s.reverb slice (enabled: true) is only a fallback when no track exists.
    const trackRev = activeTrack ? (activeTrack.mappingModules?.reverb || {}) : (s.reverb || {});
    const mm = activeTrack?.mappingModules || {};
    return {
      rackBypassed: s.rackBypassed,
      scale: s.scale,
      tempo: s.bpm,
      timeStretch: s.totalBars,

      mapPitch: s.pitch.enabled,
      pitchDepth: s.pitch.depth,
      pitchRegister: s.pitch.register,
      pitchSnap: s.pitch.snap,
      pitchGlide: s.pitch.glide,

      mapVelocity: s.velocity.enabled,
      velTopology: s.velocity.mode,
      velDepth: s.velocity.depth,
      velFloor: s.velocity.floor,
      velCurve: s.velocity.curve,
      velSmooth: s.velocity.smooth,

      mapFilter: s.filter.enabled,
      filtDepth: s.filter.depth,
      filtCutoff: s.filter.cutoff,
      filtRes: s.filter.res,
      filtType: s.filter.mode,

      enableOverdrive: s.overdrive.enabled,
      overdriveMode: activeTrack?.mappingModules?.overdrive?.mode || s.overdrive.mode || 'tube',
      overdriveDrive: s.overdrive.driveMin,
      overdriveDriveMax: s.overdrive.driveMax,
      overdriveTone: s.overdrive.tone,
      overdriveWarmth: s.overdrive.warmth / 100,
      overdriveMix: normalizeModuleMix(mm.overdrive?.mix, SHAPER_HEADER_MIX_DEFAULTS.overdrive ?? s.overdrive.mix ?? 50),
      pitchMix: normalizeModuleMix(mm.pitch?.mix, SHAPER_HEADER_MIX_DEFAULTS.pitch ?? 100),
      filterMix: normalizeModuleMix(mm.filter?.mix, SHAPER_HEADER_MIX_DEFAULTS.filter ?? 100),
      densityMix: normalizeModuleMix(mm.density?.mix, SHAPER_HEADER_MIX_DEFAULTS.density ?? 100),
      panMix: normalizeModuleMix(mm.pan?.mix, SHAPER_HEADER_MIX_DEFAULTS.pan ?? 100),
      delayMix: normalizeModuleMix(mm.delay?.mix, SHAPER_HEADER_MIX_DEFAULTS.delay ?? 100),

      enableEQ: s.eq.enabled,
      eqTopology: s.eq.topology,
      eqBands: s.eq.bands,

      enableReverb: Boolean(trackRev.enabled),
      reverbMode: trackRev.mode || 'freeverb',
      reverbPreset: trackRev.preset || 'station',
      reverbDecay: Number(trackRev.decay) || 2.0,
      reverbDamp: Number(trackRev.damping || trackRev.damp) || 6000,
      reverbWet: Math.max(0, Math.min(100, Number(trackRev.mix ?? 30))) / 100,
      irPreDelay: Number(trackRev.preDelay) || 0,
      reverbShaperTarget: s.reverbShaperTarget || 'wet',

      mapPan: s.pan.enabled,
      panDepth: (Number(s.pan.panRight) - Number(s.pan.panLeft)) / 2,
      panOffset: (Number(s.pan.panLeft) + Number(s.pan.panRight)) / 2,
      panMode: s.pan.mode,

      stereoWidth: s.spatial.stereoWidth,
      monoBass: s.spatial.monoBass,

      mapDensity: s.density.enabled,
      denseDepth: s.density.depth,
      denseGrid: s.density.grid,
      denseGate: s.density.gate,
      denseThresh: s.density.thresh,
      denseShift: normalizeDensityShift(mm.density?.shift ?? s.density.shift ?? 0),
      denseGrooveLock: normalizeGrooveLock(mm.density?.grooveLock),
      denseGrooveSlices: normalizeGrooveSlices(mm.density?.grooveSlices),
      denseGrooveSeed: normalizeGrooveSeed(mm.density?.grooveSeed),
      denseGrooveSteps: normalizeGrooveSteps(mm.density?.grooveSteps)
    };
  }
}), {
  name: 'astrosonic-session',
  storage: createJSONStorage(() => sessionStorage),
  // Exclude volatile transient playback state so sound doesn't blast unexpectedly on reload
  partialize: (state) => {
    // customDatasets is lightweight metadata only; raw sample arrays never enter sessionStorage.
    const { isPlaying, activeModal, rackBypassed, floatingLabs, labZCounter, ingestDraft, userGlobalPresets, devMode, ...persistedSlice } = state;
    return persistedSlice;
  },
  // Restore theme attribute to DOM on rehydration
  onRehydrateStorage: () => (state) => {
    if (state?.theme) {
      document.body.setAttribute('data-theme', state.theme);
    }
    // Reconcile persisted custom metadata against the vault (records may have been cleared).
    if (state?.customDatasets?.length) {
      listCustomDatasets().then((records) => {
        const live = new Set(records.map((r) => r.id));
        const cur = useAppStore.getState();
        const kept = (cur.customDatasets || []).filter((d) => live.has(d.id));
        if (kept.length === (cur.customDatasets || []).length) return;
        const keptIds = new Set(kept.map((d) => d.id));
        const fix = (dt) => (isCustomId(dt) && !keptIds.has(dt) ? CUSTOM_FALLBACK_DATA_TYPE : dt);
        useAppStore.setState({
          customDatasets: kept,
          tracks: cur.tracks.map((t) => ({ ...t, dataType: fix(t.dataType) })),
          currentDataType: fix(cur.currentDataType)
        });
      }).catch(() => { /* vault unavailable: keep metadata as-is */ });
    }
  },
  // Rehydration migration: sessions persisted before the Delay module lack mappingModules.delay.
  // Done in merge (runs during hydration, before the store const is bound) so controls never fail silently.
  merge: (persisted, current) => {
    const merged = { ...current, ...(persisted || {}) };
    if (Array.isArray(merged.tracks)) {
      merged.tracks = merged.tracks.map((t) => (t?.mappingModules?.delay
        ? t
        : {
            ...t,
            mappingModules: {
              ...(t?.mappingModules || {}),
              delay: { enabled: false, time: '1/8', feedback: 30, mix: 0 }
            }
          }));
    }
    // Rhythm set-fraction shift backfill: pre-shift sessions (and any invalid value) resolve to 0 (unshifted).
    if (Array.isArray(merged.tracks)) {
      merged.tracks = merged.tracks.map((t) => (t?.mappingModules?.density
        ? { ...t, mappingModules: { ...t.mappingModules, density: { ...t.mappingModules.density, shift: normalizeDensityShift(t.mappingModules.density.shift), ...normalizeGrooveFields(t.mappingModules.density) } } }
        : t));
    }
    // Pitch glide mode backfill (RFC-010 Pass 2): pre-Pass-2 sessions default to smooth GLIDE.
    if (Array.isArray(merged.tracks)) {
      merged.tracks = merged.tracks.map((t) => (t?.mappingModules?.pitch && !t.mappingModules.pitch.glideMode
        ? { ...t, mappingModules: { ...t.mappingModules, pitch: { ...t.mappingModules.pitch, glideMode: 'glide' } } }
        : t));
    }
    // Guard dangling custom_ dataTypes whose metadata / vault record no longer exists.
    // Sound Shaper migration: backfill soundShaper defaults on eligible modules for pre-Shaper sessions.
    if (Array.isArray(merged.tracks)) {
      merged.tracks = merged.tracks.map((t) => ({
        ...t,
        mappingModules: Object.fromEntries(Object.entries(t?.mappingModules || {}).map(([k, mod]) => [k, k === 'filter' && mod ? withSoundShaper(k, { ...mod, cutoffHigh: mod.cutoffHigh ?? 3400, pipSnap: Boolean(mod.pipSnap) }) : withModuleMix(k, withSoundShaper(k, mod))]))
      }));
    }
    // RFC-014 corridor migration for persisted sessions (legacy drive / spread / offset / depth).
    if (Array.isArray(merged.tracks)) {
      merged.tracks = merged.tracks.map((t) => (t?.mappingModules
        ? { ...t, mappingModules: Object.fromEntries(Object.entries(t.mappingModules).map(([k, m]) => [k, migrateCorridorModule(k, m)])) }
        : t));
    }
    if (Array.isArray(merged.tracks)) merged.tracks = merged.tracks.slice(0, MAX_TRACKS); // 4-track ceiling
    // Zone C1 EXCITER backfill: pre-exciter sessions (or invalid values) default to HARMONIC bypass.
    if (Array.isArray(merged.tracks)) {
      merged.tracks = merged.tracks.map((t) => (t && t.exciterMode === normalizeExciterMode(t.exciterMode)
        ? t
        : { ...t, exciterMode: normalizeExciterMode(t?.exciterMode) }));
    }
    merged.customDatasets = Array.isArray(merged.customDatasets) ? merged.customDatasets : [];
    const knownCustom = new Set(merged.customDatasets.map((d) => d?.id));
    const guardType = (dt) => (isCustomId(dt) && !knownCustom.has(dt) ? CUSTOM_FALLBACK_DATA_TYPE : dt);
    if (Array.isArray(merged.tracks)) {
      merged.tracks = merged.tracks.map((t) => (isCustomId(t?.dataType) ? { ...t, dataType: guardType(t.dataType) } : t));
      // Aliasing guard: legacy stock ids (e.g. 'pulsar-vela') resolve to registry ids and re-hydrate datapoints + provenance.
      // Stale archetype/period guard: stock targets refresh archetype/periodMs from telemetryRegistry.json
      // so sessionStorage overrides never corrupt baked registry settings.
      merged.tracks = merged.tracks.map((t) => {
        const resolved = resolveDatasetId(t?.dataType);
        if (isStockTargetId(resolved)) {
          const fields = stockTrackFields(resolved);
          const archetype = normalizeArchetype(fields.archetype, null);
          const periodMs = clampPeriodMs(fields.periodMs);
          // Override any stale session archetype/period with the authoritative registry values
          return {
            ...t,
            dataType: resolved,
            ...fields,
            customArchetype: archetype || t.customArchetype, // fallback to session if registry has none
            customPeriodMs: periodMs || t.customPeriodMs
          };
        }
        return t;
      });
    }
    merged.currentDataType = resolveDatasetId(guardType(merged.currentDataType));
    return merged;
  }
}));

// Populate the catalog from the IndexedDB vault on boot (survives reloads).
if (typeof indexedDB !== 'undefined') useAppStore.getState().hydrateCustomDatasets();

