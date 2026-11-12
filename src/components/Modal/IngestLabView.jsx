import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { saveCustomDataset, getCustomDataset } from '../../store/customDatasetDb.js';
import { parseDatasetBuffer, createCustomDatasetId, extractColumn, cleanData, sanitizeDataset } from '../../dsp/dataset-intake.js';
import { ScratchpadSynth, loopSecondsForBars, PEAK_GAIN } from '../../dsp/scratchpad-synth.js';
import { applyConditioning, tonicFreqForScale } from '../../dsp/conditioning.js';
import { Tooltip } from '../Common/Tooltip.jsx';
import { DATASET_GROUPS } from '../Library/DatasetLibrary.jsx';
import {
  loadStockDataset as loadRegistryDataset, getRepeatInfo, tileCycleCount,
  ARCHETYPES, DEFAULT_PULSE_PERIOD_MS, PULSE_PERIOD_MIN_MS, PULSE_PERIOD_MAX_MS,
  clampPeriodMs, defaultArchetypeForId, defaultPeriodMsForId, resolveDatasetId, getStockSamples
} from '../../data/telemetryLoader.js';

const ARCHETYPE_OPTIONS = [
  { id: ARCHETYPES.SWEEP, label: 'Event Sweep (Single-Shot)' },
  { id: ARCHETYPES.PULSE, label: 'Rotational Pulse Train' },
  { id: ARCHETYPES.WAVETABLE, label: 'Pitched Wavetable' }
];

const ARCHETYPE_TOOLTIP = [
  'Event Sweep (Single-Shot): Stretches data across the 4-bar loop (chirps, flares, transits).',
  'Rotational Pulse Train: Continuous repetition at the period in ms (pulsars, rotators).',
  'Pitched Wavetable: Continuous single-cycle oscillator tracking musical pitch (spectra, melodic curves).'
].join(' \u2022 ');

// Track fader default (80 / 0.8) expressed as the Lab audition volume: fader x master 0.8 x monitor pad 0.2 / PEAK_GAIN.
// RAW parity: 0.25 (buffer peak) * 0.8 (fader) * 0.8 (master) * 0.2 (pad) = 0.032 end-to-end
// Lab audition at 0.5 slider = 0.25 * PEAK_GAIN * 0.5 => PEAK_GAIN = 0.032 / (0.25 * 0.5) = 0.256 (existing)
// For 1:1 parity, rawParityVolume must match: (0.8 * 0.8 * 0.2) / PEAK_GAIN = 0.128 / 0.256 = 0.5
const TRACK_PARITY_FADER = 0.8;
const rawParityVolume = () => (TRACK_PARITY_FADER * 0.8 * 0.2) / PEAK_GAIN;

const SMOOTHING_OPTIONS = [
  { value: 1, label: 'Off' },
  { value: 3, label: 'Low' },
  { value: 7, label: 'Med' },
  { value: 15, label: 'High' }
];
const REGISTER_OPTIONS = [
  { id: 'sub', label: 'Sub-Bass (30 - 120 Hz)' },
  { id: 'bass', label: 'Bass (60 - 240 Hz)' },
  { id: 'mid', label: 'Mid / Core (120 - 480 Hz)' },
  { id: 'treble', label: 'Treble / Flare (250 - 1000 Hz)' },
  { id: 'shimmer', label: 'Shimmer (500 - 2000 Hz)' }
];
const QUANTIZE_OPTIONS = [
  { id: 'continuous', label: 'Continuous' },
  { id: 'chromatic', label: 'Chromatic 12-TET' },
  { id: 'pentatonic', label: 'Minor Pentatonic' }
];

const ACCEPT = '.fits,.fit,.fts,.csv,.tsv,.txt';
const RESOLUTIONS = [1024, 2048, 4096];
const TIMBRES = [
  { id: 'sine', label: 'Pure Sub-Sine' },
  { id: 'bell', label: 'Harmonic Bell' },
  { id: 'click', label: 'Pulsar Click' }
];
const NOISE_THRESHOLD = 0.05;

/** Convert a Float32Array of normalised samples back into a single-column CSV ArrayBuffer for re-parsing. */
function samplesToCsv(samples) {
  const lines = ['value'];
  for (let i = 0; i < samples.length; i++) lines.push(samples[i].toString());
  return new TextEncoder().encode(lines.join('\n')).buffer;
}

/** Registry datapoints -> two-column CSV (index,value) so they flow through the normal intake pipeline. */
function registryPointsToCsv(points, domainUnit) {
  const lines = [`index,${String(domainUnit || 'value').replace(/[^A-Za-z0-9]+/g, '_')}`];
  for (let i = 0; i < points.length; i++) lines.push(`${i},${points[i]}`);
  return new TextEncoder().encode(lines.join('\n')).buffer;
}

// Deterministic PRNG so the demo curve is reproducible.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 2048-point Kepler-style transit light curve (3 dips + noise + cosmic-ray spikes) as CSV bytes. */
function buildDemoKeplerBuffer() {
  const rand = mulberry32(22);
  const n = 2048;
  const lines = ['time,flux'];
  for (let i = 0; i < n; i++) {
    const t = 120 + (i / n) * 30; // days
    const phase = ((i / n) * 3) % 1;
    const d = Math.abs(phase - 0.5);
    let flux = 1.0;
    if (d < 0.05) flux -= 0.012 * Math.min(1, (0.05 - d) / 0.012); // trapezoid dip with ingress/egress
    flux += (rand() + rand() + rand() - 1.5) * 0.0012; // ~normal noise
    if (rand() < 0.004) flux += (rand() < 0.5 ? -1 : 1) * 0.01; // cosmic-ray spikes
    lines.push(`${t.toFixed(5)},${flux.toFixed(6)}`);
  }
  return new TextEncoder().encode(lines.join('\n')).buffer;
}

/** 2048-point gravitational-wave chirp (upward frequency sweep + ringdown) as CSV bytes. */
function buildGravitationalWaveBuffer() {
  const rand = mulberry32(77);
  const n = 2048;
  const lines = ['time,strain'];
  for (let i = 0; i < n; i++) {
    const t = i / 512; // ~4 s window
    const f = 35 + 220 * Math.pow(Math.min(1, t / 3.2), 3); // inspiral chirp
    let h = 0.6 * Math.sin(2 * Math.PI * f * t) * Math.min(1, t / 0.4);
    if (t > 3.2) h *= Math.exp(-(t - 3.2) * 6); // ringdown
    h += (rand() - 0.5) * 0.04;
    lines.push(`${t.toFixed(5)},${h.toFixed(6)}`);
  }
  return new TextEncoder().encode(lines.join('\n')).buffer;
}

/** 2048-point solar flare X-ray flux (slow rise + sharp peak + exponential decay) as CSV bytes. */
function buildSolarFlareBuffer() {
  const rand = mulberry32(55);
  const n = 2048;
  const lines = ['time,flux'];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * 60; // minutes
    let flux = 1e-7; // background
    const peak = 4.2e-4;
    const rise = Math.exp(-Math.pow(t - 12, 2) / (2 * 6 * 6));
    const decay = t > 12 ? Math.exp(-(t - 12) / 18) : 1;
    flux += peak * rise * decay;
    flux += rand() * 2e-6;
    lines.push(`${t.toFixed(4)},${flux.toExponential(4)}`);
  }
  return new TextEncoder().encode(lines.join('\n')).buffer;
}

/** 2048-point pulsar burst train (periodic sharp pulses + dispersion sweep) as CSV bytes. */
function buildPulsarBurstBuffer() {
  const rand = mulberry32(99);
  const n = 2048;
  const lines = ['time,intensity'];
  const period = 11; // Vela-like ~11 Hz mapped to sample domain
  for (let i = 0; i < n; i++) {
    const t = (i / n) * 30;
    const phase = (t * period / 30) % 1;
    let intensity = 0;
    if (phase < 0.04) intensity = 1.0 * Math.exp(-phase / 0.012); // sharp pulse
    intensity += (rand() - 0.5) * 0.08; // baseline noise
    lines.push(`${t.toFixed(5)},${intensity.toFixed(6)}`);
  }
  return new TextEncoder().encode(lines.join('\n')).buffer;
}

const STOCK_DATASETS = [
  { id: 'kepler-transit', label: 'Kepler Exoplanet Transit', fileName: 'kepler_transit.csv', build: buildDemoKeplerBuffer },
  { id: 'gw-chirp', label: 'Gravitational Wave Chirp', fileName: 'ligo_gw_chirp.csv', build: buildGravitationalWaveBuffer },
  { id: 'solar-flare', label: 'Solar Flare Flux', fileName: 'sdo_xclass_flare.csv', build: buildSolarFlareBuffer },
  { id: 'pulsar-burst', label: 'Pulsar Burst Train', fileName: 'vela_pulsar_burst.csv', build: buildPulsarBurstBuffer }
];

// Stock targets come from the canonical telemetryRegistry (1,024 points + provenance); legacy ids resolve via alias map.
const getStockDatasetForId = (datasetId) => {
  const ds = loadRegistryDataset(datasetId);
  if (!ds) return STOCK_DATASETS[0]; // unknown id: fall back to the Kepler demo builder
  return {
    id: ds.id,
    label: ds.name,
    fileName: `${ds.id}.csv`,
    build: () => registryPointsToCsv(ds.datapoints, ds.metrics.domainUnit)
  };
};

const getDatasetTitleForId = (datasetId) => {
  for (const group of DATASET_GROUPS) {
    const item = group.items.find((i) => i.id === datasetId);
    if (item) return item.title;
  }
  return datasetId;
};

const panelStyle = { background: 'var(--panel-bg)', border: '1px solid var(--border)', color: 'var(--text-main)' };
const labelStyle = { color: 'var(--text-main)', opacity: 0.7 };
const inputStyle = { background: 'transparent', border: '1px solid var(--border)', color: 'var(--text-main)' };

function StageHeader({ n, title }) {
  return (
    <div className="flex items-center gap-2 mb-2">
      <span
        className="text-xs font-mono font-bold px-1.5 py-0.5 rounded"
        style={{ border: '1px solid var(--accent)', color: 'var(--accent)' }}
      >
        {n}
      </span>
      <span className="text-sm font-semibold uppercase tracking-wide" style={{ color: 'var(--text-main)' }}>
        {title}
      </span>
    </div>
  );
}

function Toggle({ checked, onChange, label, hint, dataSlot }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      title={hint}
      data-slot={dataSlot}
      className="flex items-center gap-2 px-2.5 py-1 text-xs font-mono font-medium rounded border transition-colors text-left"
      style={{
        borderColor: checked ? 'var(--accent)' : 'var(--border)',
        background: checked ? 'rgba(0,229,255,0.10)' : 'rgba(255,255,255,0.03)',
        color: checked ? 'var(--accent)' : 'var(--text-main)',
        boxShadow: checked ? '0 0 6px rgba(0,229,255,0.25)' : 'none',
        opacity: checked ? 1 : 0.7
      }}
    >
      <span style={{ color: checked ? 'var(--accent)' : 'var(--text-main)', opacity: checked ? 1 : 0.6 }}>
        {checked ? '[x]' : '[ ]'}
      </span>
      <span>{label}</span>
    </button>
  );
}

// Mode A (raw) must resolve canonical telemetry for stock targets; custom uploads and unknown ids return null.
const canonicalStockIdOrNull = (id) => {
  const canonical = resolveDatasetId(id);
  return canonical && !String(canonical).startsWith('custom_') && getStockSamples(canonical) ? canonical : null;
};

// Hydrates Mode A from the active Main Deck track on mount so an already-selected stock target is recognised immediately.
const mountActiveStockId = () => {
  const st = useAppStore.getState();
  const track = (st.tracks || []).find((t) => t.id === st.selectedTrackId) || (st.tracks || [])[0];
  return canonicalStockIdOrNull(track?.dataType || st.currentDataType);
};

export function IngestLabView({ onInducted, payload = {} }) {
  const registerCustomDataset = useAppStore((s) => s.registerCustomDataset);
  const setTrackDataType = useAppStore((s) => s.setTrackDataType);
  const setSearchQuery = useAppStore((s) => s.setSearchQuery);
  const customDatasets = useAppStore((s) => s.customDatasets);

  const [source, setSource] = useState(null); // { name, buffer }
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [clip, setClip] = useState(true);
  const [invert, setInvert] = useState(true);
  const [resolution, setResolution] = useState(2048);
  const [timbre, setTimbre] = useState('sine');
  const [auditioning, setAuditioning] = useState(false);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [sizzle, setSizzle] = useState('');
  const [facility, setFacility] = useState('');
  const [showStory, setShowStory] = useState(true);
  const [inducting, setInducting] = useState(false);
  const [detrend, setDetrend] = useState(false);
  const [smoothing, setSmoothing] = useState(1);
  const [contrast, setContrast] = useState(1);
  const [sigma, setSigma] = useState(0); // Gaussian smoothing sigma (0 = Off .. 3)
  const [deltaMode, setDeltaMode] = useState(false); // sonify the rate of change (derivative) instead of absolute values
  const [register, setRegister] = useState('mid');
  const [quantize, setQuantize] = useState('continuous');
  const [auditionMode, setAuditionMode] = useState('B'); // 'A' = raw physics, 'B' = mastered
  const [volume, setVolume] = useState(() => Math.round(ScratchpadSynth.currentVolume * 100)); // audition volume 0..100 (default 50% / -6 dB; synced with the singleton on remount)
  const [selectedColumnIndex, setSelectedColumnIndex] = useState(-1);
  const [datasetName, setDatasetName] = useState('');
  const [deckMode, setDeckMode] = useState(payload?.mode || 'raw_intake');
  const [rawAuditioning, setRawAuditioning] = useState(false);
  const [modeBSourceId, setModeBSourceId] = useState(() => payload?.sourceDatasetId || mountActiveStockId());
  const [archetype, setArchetype] = useState(ARCHETYPES.SWEEP); // custom uploads default to single-shot sweep
  const [periodMs, setPeriodMs] = useState(DEFAULT_PULSE_PERIOD_MS);

  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);
  const parsedRef = useRef(null);

  // Sync deckMode if payload.mode updates while the lab is open
  useEffect(() => {
    if (payload?.mode && payload.mode !== deckMode) {
      setDeckMode(payload.mode);
    }
  }, [payload?.mode]); // eslint-disable-line react-hooks/exhaustive-deps

  // Phase 2: Source telemetry hydration for Mode B (dsp_tuning).
  // When the modal opens with a sourceDatasetId, auto-load that dataset into the raw buffer
  // so the user immediately sees the conditioning pipeline applied to their source data.
  useEffect(() => {
    if (deckMode !== 'dsp_tuning') return;
    const sourceId = payload?.sourceDatasetId;
    if (!sourceId) return;
    const isCustom = typeof sourceId === 'string' && sourceId.startsWith('custom_');
    const sourceTitle = payload?.sourceDatasetTitle || getDatasetTitleForId(sourceId) || sourceId;

    if (isCustom) {
      getCustomDataset(sourceId).then((rec) => {
        if (!rec || !rec.samples || rec.samples.length < 2) return;
        loadBuffer(`${sourceTitle.replace(/\s+/g, '_')}_tuned.csv`, samplesToCsv(rec.samples));
        setTitle(`${sourceTitle} (Tuned)`);
        setModeBSourceId(sourceId);
        // Harmonize pitch recipe with stored dataset metadata
        if (rec?.metadata?.recipe) {
          setRegister(rec.metadata.recipe.register || 'mid');
          setQuantize(rec.metadata.recipe.quantize || 'continuous');
        }
      }).catch(() => { /* vault unavailable: keep current state */ });
    } else {
      loadStockDataset(sourceId, sourceTitle);
      setTitle(`${sourceTitle} (Tuned)`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deckMode, payload?.sourceDatasetId]);

  // `diag` always runs with clipping on so the outlier count stays meaningful when the toggle is off.
  const processed = useMemo(() => {
    if (!source) return null;
    try {
      const parsed = parsedRef.current;
      let diag;
      if (parsed && selectedColumnIndex >= 0 && parsed.selectedColumnIndex !== selectedColumnIndex) {
        const columnValues = extractColumn(parsed, selectedColumnIndex);
        const colMeta = {
          invert, targetLength: resolution, sigma: Infinity,
          detectedFormat: parsed.detectedFormat,
          primaryColumn: parsed.availableColumns?.[selectedColumnIndex]?.name || parsed.primaryColumn,
          timeColumn: parsed.timeColumn,
          availableColumns: parsed.availableColumns,
          selectedColumnIndex
        };
        diag = cleanData(columnValues, colMeta);
      } else {
        diag = parseDatasetBuffer(source.name, source.buffer, { invert, targetLength: resolution });
      }
      const result = clip
        ? diag
        : parseDatasetBuffer(source.name, source.buffer, { invert, targetLength: resolution, sigma: Infinity });
      return { diag, result, error: '' };
    } catch (err) {
      return { diag: null, result: null, error: err?.message || 'Failed to parse file.' };
    }
  }, [source, clip, invert, resolution, selectedColumnIndex]);

  const result = processed?.result || null;
  const diag = processed?.diag || null;
  // rawPoints is cached from intake; conditioning re-runs only on recipe changes (no file re-parse).
  const parsedPoints = result?.points || null;
  // Universal sanitizer: finite-only, DC-aligned, resampled to exactly 1,024 points, normalised to [0, 1].
  const rawPoints = useMemo(() => (parsedPoints ? sanitizeDataset(parsedPoints, { polarity: 'unipolar' }) : null), [parsedPoints]);
  // Mode A uploads: re-parse with Polar Inversion OFF so [ A: Raw ] plays un-inverted telemetry. Stock targets use the registry.
  const uninvertedRawPoints = useMemo(() => {
    if (!source || modeBSourceId) return null;
    try {
      const parsed = parseDatasetBuffer(source.name, source.buffer, { invert: false, targetLength: resolution, sigma: Infinity });
      return parsed?.points ? sanitizeDataset(parsed.points, { polarity: 'unipolar' }) : null;
    } catch {
      return null;
    }
  }, [source, modeBSourceId, resolution]);
  const conditionedPoints = useMemo(
    () => (rawPoints ? applyConditioning(rawPoints, { detrend, smoothing, contrast, sigma, deltaMode }) : null),
    [rawPoints, detrend, smoothing, contrast, sigma, deltaMode]
  );
  const points = conditionedPoints; // induction payload
  const isRaw = auditionMode === 'A';
  const bypassClass = isRaw ? 'opacity-40 pointer-events-none' : '';
  const auditionPoints = isRaw ? rawPoints : conditionedPoints;
  const recipe = useMemo(
    () => ({ detrend, smoothing, contrast, sigma, deltaMode, register, quantize }),
    [detrend, smoothing, contrast, sigma, deltaMode, register, quantize]
  );
  // Main Deck parity: same loop length, Conductor tonic and (for pulsars) native-period tiling as the track render.
  const transportBpm = useAppStore((s) => s.bpm);
  const transportBars = useAppStore((s) => s.totalBars);
  const transportScale = useAppStore((s) => s.scale);
  const transportOpts = useMemo(() => {
    const loopSeconds = loopSecondsForBars(transportBars, transportBpm);
    const tonicFreq = tonicFreqForScale(transportScale);
    if (deckMode === 'raw_intake') {
      // Mode A: the selected archetype + period drive the audition (pulse-train tiles every periodMs).
      // Resolved downstream by resolveRawRenderParams (same params as Track 1 [ RAW ]).
      // Stock targets take archetype/period from the canonical dataset; Lab UI state never overrides them.
      const isStock = Boolean(modeBSourceId);
      const effArchetype = isStock ? defaultArchetypeForId(modeBSourceId) : archetype;
      const effPeriodMs = isStock ? defaultPeriodMsForId(modeBSourceId) : clampPeriodMs(periodMs);
      const cycles = effArchetype === ARCHETYPES.PULSE ? tileCycleCount(loopSeconds, effPeriodMs / 1000) : 1;
      return {
        loopSeconds, tonicFreq, cycles,
        archetype: isStock ? null : archetype,
        periodMs: isStock ? null : clampPeriodMs(periodMs),
        datasetId: modeBSourceId, customSamples: isStock ? null : uninvertedRawPoints,
        scale: transportScale, bpm: transportBpm, totalBars: transportBars
      };
    }
    const repeat = getRepeatInfo(modeBSourceId);
    const cycles = repeat.repeatMode === 'native-period' ? tileCycleCount(loopSeconds, repeat.periodSec) : 1;
    return { loopSeconds, tonicFreq, cycles, archetype: defaultArchetypeForId(modeBSourceId), periodMs: defaultPeriodMsForId(modeBSourceId) };
  }, [transportBpm, transportBars, transportScale, modeBSourceId, deckMode, archetype, periodMs, uninvertedRawPoints]);
  const outlierRatio = diag && diag.originalCount > 0 ? diag.outlierCount / diag.originalCount : 0;
  const highNoise = outlierRatio > NOISE_THRESHOLD;

  const stopAudition = useCallback(() => {
    ScratchpadSynth.stopPreview();
    setAuditioning(false);
  }, []);

  const loadBuffer = useCallback((name, buffer) => {
    ScratchpadSynth.stopPreview();
    setAuditioning(false);
    setError('');
    const parsed = parseDatasetBuffer(name, buffer, { invert, targetLength: resolution });
    parsedRef.current = parsed;
    setSelectedColumnIndex(parsed.selectedColumnIndex ?? -1);
    setSource({ name, buffer });
    const baseName = name.replace(/\.[^.]+$/, '');
    setDatasetName(baseName);
    setTitle(baseName);
  }, []);

  const handleFile = useCallback(async (file) => {
    if (!file) return;
    setModeBSourceId(null);
    setArchetype(ARCHETYPES.SWEEP);
    setPeriodMs(DEFAULT_PULSE_PERIOD_MS);
    try {
      loadBuffer(file.name, await file.arrayBuffer());
    } catch (err) {
      setError(err?.message || 'Could not read file.');
    }
  }, [loadBuffer]);

  const loadDemo = useCallback(() => {
    loadBuffer('kepler_demo_transit.csv', buildDemoKeplerBuffer());
  }, [loadBuffer]);

  const loadStockDataset = useCallback(async (datasetId, datasetTitle) => {
    const preset = getStockDatasetForId(datasetId);
    loadBuffer(preset.fileName, preset.build());
    // Auto-populate dataset name with the sanitized title
    const sanitizedName = datasetTitle.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    setDatasetName(sanitizedName);
    setTitle(datasetTitle);
    setModeBSourceId(datasetId);
    // Stock defaults: pulsars -> pulse-train (native period), everything else -> event-sweep.
    setArchetype(defaultArchetypeForId(datasetId));
    setPeriodMs(defaultPeriodMsForId(datasetId));
    
    // Harmonize pitch recipe: load the stored recipe from the dataset if it exists
    const isCustom = typeof datasetId === 'string' && datasetId.startsWith('custom_');
    if (isCustom) {
      try {
        const rec = await getCustomDataset(datasetId);
        if (rec?.metadata?.recipe) {
          setRegister(rec.metadata.recipe.register || 'mid');
          setQuantize(rec.metadata.recipe.quantize || 'continuous');
        }
      } catch {
        // Vault unavailable: keep default 'mid' / 'continuous'
      }
    }
  }, [loadBuffer]);

  // Observatory bridge: a stock target cloned via [ Test in Sanitizer ] arrives as `ingestDraft`.
  const ingestDraft = useAppStore((s) => s.ingestDraft);
  const clearIngestDraft = useAppStore((s) => s.clearIngestDraft);
  useEffect(() => {
    if (!ingestDraft || !ingestDraft.points || ingestDraft.points.length < 2) return;
    setDeckMode('raw_intake');
    setModeBSourceId(canonicalStockIdOrNull(ingestDraft.id));
    loadBuffer(`${ingestDraft.id || 'stock'}.csv`, registryPointsToCsv(ingestDraft.points, ingestDraft.domainUnit));
    const draftName = ingestDraft.name || ingestDraft.id || 'Stock Clone';
    setDatasetName(draftName);
    setTitle(draftName);
    setArchetype(ingestDraft.archetype || ARCHETYPES.SWEEP);
    setPeriodMs(ingestDraft.periodMs || DEFAULT_PULSE_PERIOD_MS);
    clearIngestDraft();
  }, [ingestDraft, loadBuffer, clearIngestDraft]);

  // Surface parse errors from the memoised pipeline.
  useEffect(() => {
    if (processed?.error) setError(processed.error);
    else if (processed) setError('');
  }, [processed]);

  // Live re-audition when the data or timbre changes while playing.
  useEffect(() => {
    if (auditioning && auditionPoints) ScratchpadSynth.playPreview(auditionPoints, { timbre, recipe, auditionMode, ...transportOpts });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auditionPoints, timbre, recipe, auditionMode, transportOpts]);

  // Live re-audition of the Raw button when the archetype / period changes while it is playing.
  useEffect(() => {
    if (rawAuditioning && rawPoints) ScratchpadSynth.playPreview(rawPoints, { auditionMode: 'A', ...transportOpts });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transportOpts]);

  // Never leave preview audio behind.
  useEffect(() => () => ScratchpadSynth.stopPreview(), []);

  // 60 FPS preview canvas: normalised curve + playhead locked to ScratchpadSynth.getCurrentPhase().
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    const css = getComputedStyle(canvas);
    const accent = css.getPropertyValue('--accent').trim() || '#1ecbe1';
    const border = css.getPropertyValue('--border').trim() || '#2d3748';
    const textMain = css.getPropertyValue('--text-main').trim() || '#94a3b8';
    let raf = 0;
    const cache = { w: 0, h: 0, raw: null, cond: null };
    const buildPath = (data, w, h) => {
      const pad = 6;
      const p = new Path2D();
      for (let x = 0; x < w; x++) {
        const idx = Math.min(data.length - 1, Math.floor((x / Math.max(1, w - 1)) * (data.length - 1)));
        const y = pad + (1 - data[idx]) * (h - pad * 2);
        if (x === 0) p.moveTo(x, y);
        else p.lineTo(x, y);
      }
      return p;
    };

    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      ctx.strokeStyle = border;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h / 2 + 0.5);
      ctx.lineTo(w, h / 2 + 0.5);
      ctx.stroke();

      if (conditionedPoints && conditionedPoints.length > 1) {
        // Path2D objects are precomputed and only rebuilt when the canvas size changes.
        if (cache.w !== w || cache.h !== h) {
          cache.w = w;
          cache.h = h;
          cache.raw = rawPoints && rawPoints.length > 1 ? buildPath(rawPoints, w, h) : null;
          cache.cond = buildPath(conditionedPoints, w, h);
        }
        ctx.lineWidth = 1;
        if (cache.raw) {
          ctx.save();
          ctx.globalAlpha = 0.35;
          ctx.setLineDash([3, 3]);
          ctx.strokeStyle = textMain;
          ctx.stroke(cache.raw);
          ctx.restore();
        }
        ctx.strokeStyle = accent;
        ctx.stroke(cache.cond);

        if (ScratchpadSynth.isPlaying) {
          const px = Math.round(ScratchpadSynth.getCurrentPhase() * w) + 0.5;
          ctx.strokeStyle = textMain;
          ctx.beginPath();
          ctx.moveTo(px, 0);
          ctx.lineTo(px, h);
          ctx.stroke();
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [rawPoints, conditionedPoints]);

  const toggleAudition = () => {
    if (!auditionPoints) return;
    if (auditioning) {
      stopAudition();
    } else {
      ScratchpadSynth.playPreview(auditionPoints, { timbre, recipe, auditionMode, ...transportOpts });
      setAuditioning(true);
    }
  };

  const induct = async () => {
    if (!points || !source || inducting) return;
    setInducting(true);
    try {
      const id = createCustomDatasetId();
      const metadata = {
        title: title.trim() || source.name,
        desc: notes.trim() || `${datasetName || source.name} \u00b7 ${result.detectedFormat} \u00b7 ${result.originalCount} obs`,
        points: points.length,
        format: result.detectedFormat,
        dateAdded: new Date().toISOString(),
        recipe: { detrend, smoothing, contrast, sigma, deltaMode, register, quantize },
        archetype,
        periodMs: clampPeriodMs(periodMs),
        ...(sizzle.trim() ? { sizzle: sizzle.trim() } : {}),
        ...(facility.trim() ? { facility: facility.trim() } : {})
      };
      await saveCustomDataset(id, metadata, points);
      registerCustomDataset({ id, ...metadata });
      // Auto-assign: prefer payload.targetTrackId, then selected track, then first track
      const targetTrackId = payload?.targetTrackId;
      if (targetTrackId) {
        setTrackDataType(targetTrackId, id);
      } else {
        const { tracks, selectedTrackId } = useAppStore.getState();
        const activeTrack = (tracks || []).find((t) => t.id === selectedTrackId) || (tracks || [])[0];
        if (activeTrack) setTrackDataType(activeTrack.id, id);
      }
      setSearchQuery('');
      stopAudition();
      if (onInducted) onInducted(id);
    } catch (err) {
      setError(err?.message || 'Induction failed.');
    } finally {
      setInducting(false);
    }
  };

  // Mode A: Raw audition uses rawPoints with auditionMode 'A' (bypasses all DSP)
  const toggleRawAudition = () => {
    if (!rawPoints) return;
    if (rawAuditioning) {
      ScratchpadSynth.stopPreview();
      setRawAuditioning(false);
    } else {
      // Gain parity with Track 1 at its default 90 fader; loop length follows transport (bars x BPM).
      const parityVol = rawParityVolume();
      ScratchpadSynth.setPreviewVolume(parityVol);
      setVolume(Math.round(parityVol * 100));
      ScratchpadSynth.playPreview(rawPoints, { auditionMode: 'A', ...transportOpts });
      setRawAuditioning(true);
    }
  };

  // Mode A: Fast Induct saves raw (unconditioned) points to vault
  const inductRaw = async () => {
    if (!rawPoints || !source || inducting) return;
    setInducting(true);
    try {
      const id = createCustomDatasetId();
      const metadata = {
        title: title.trim() || source.name,
        desc: notes.trim() || `${datasetName || source.name} \u00b7 ${result.detectedFormat} \u00b7 ${result.originalCount} obs`,
        points: rawPoints.length,
        format: result.detectedFormat,
        dateAdded: new Date().toISOString(),
        recipe: { detrend: false, smoothing: 1, contrast: 1, sigma: 0, deltaMode: false, register: 'mid', quantize: 'continuous' },
        archetype,
        periodMs: clampPeriodMs(periodMs),
        ...(facility.trim() ? { facility: facility.trim() } : {})
      };
      await saveCustomDataset(id, metadata, rawPoints);
      registerCustomDataset({ id, ...metadata });
      const targetTrackId = payload?.targetTrackId;
      if (targetTrackId) {
        setTrackDataType(targetTrackId, id);
      } else {
        const { tracks, selectedTrackId } = useAppStore.getState();
        const activeTrack = (tracks || []).find((t) => t.id === selectedTrackId) || (tracks || [])[0];
        if (activeTrack) setTrackDataType(activeTrack.id, id);
      }
      setSearchQuery('');
      ScratchpadSynth.stopPreview();
      setRawAuditioning(false);
      if (onInducted) onInducted(id);
    } catch (err) {
      setError(err?.message || 'Induction failed.');
    } finally {
      setInducting(false);
    }
  };

  const fmt = (v) => (Number.isFinite(v) ? Number(v.toPrecision(6)).toString() : '\u2014');

  // ── MODE A: RAW INTAKE DECK ──────────────────────────────────────────
  if (deckMode === 'raw_intake') {
    return (
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
        {/* 1. DRAG & DROP WELL */}
        <section className="ingest-machined-panel p-3 space-y-3">
          <StageHeader n="1" title="Raw Intake" />
          <div
            className="ingest-recessed-well flex flex-col items-center justify-center gap-2 py-6 px-3 cursor-pointer text-center"
            style={{
              borderColor: dragOver ? 'var(--accent)' : undefined,
              borderStyle: 'dashed',
              background: dragOver ? 'var(--accent-soft)' : undefined
            }}
            onClick={() => fileInputRef.current && fileInputRef.current.click()}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              handleFile(e.dataTransfer.files && e.dataTransfer.files[0]);
            }}
          >
            <div className="text-sm font-mono">
              {source ? `\u25cf ${source.name}` : 'Drop .csv / .fits / .fts / .tsv / .txt here, or click to browse'}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPT}
              className="hidden"
              onChange={(e) => { handleFile(e.target.files && e.target.files[0]); e.target.value = ''; }}
            />
          </div>
          {error && (
            <div className="mt-2 text-sm font-mono" style={{ color: '#ffb74d' }}>{'\u26a0'} {error}</div>
          )}
        </section>

        {/* 2. TELEMETRY METADATA BADGE */}
        {diag && (
          <section className="ingest-machined-panel p-3">
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
              <span className="px-2 py-0.5 rounded" style={{ border: '1px solid var(--border)', color: 'var(--text-main)' }}>
                {diag.detectedFormat}
              </span>
              <span style={labelStyle}>{diag.originalCount} samples</span>
              {diag.availableColumns && (
                <span style={labelStyle}>{diag.availableColumns.length} columns</span>
              )}
              <span
                className="px-2 py-0.5 rounded font-bold"
                style={{
                  border: `1px solid ${highNoise ? '#ffb74d' : '#66bb6a'}`,
                  color: highNoise ? '#ffb74d' : '#66bb6a'
                }}
              >
                {highNoise ? '[ HIGH NOISE ]' : '[ VIABLE ]'}
              </span>
            </div>
            {/* 3. COLUMN CHOOSER */}
            {diag.availableColumns && diag.availableColumns.length > 1 && (
              <div className="flex items-center gap-2 mt-2 text-sm font-mono">
                <span style={labelStyle}>Target Column:</span>
                <select
                  data-slot="ingest.target-column"
                  className="tactile-select px-2 py-1 rounded text-sm font-mono"
                  value={selectedColumnIndex}
                  onChange={(e) => setSelectedColumnIndex(Number(e.target.value))}
                >
                  {diag.availableColumns.map((col) => (
                    <option key={col.index} value={col.index} style={{ background: 'var(--panel-bg)' }}>{col.name}</option>
                  ))}
                </select>
              </div>
            )}
          </section>
        )}

        {/* 3b. PLAYBACK ARCHETYPE */}
        <section className="ingest-machined-panel p-3 space-y-2" data-slot="ingest-archetype-panel">
          <div className="text-xs font-mono font-bold uppercase flex items-center gap-1" style={labelStyle} data-slot="ingest-archetype-header">
            Playback Archetype <Tooltip tip={ARCHETYPE_TOOLTIP} />
          </div>
          <div
            role="radiogroup"
            data-slot="ingest-archetype-selector"
            className="flex flex-wrap gap-2"
          >
            {ARCHETYPE_OPTIONS.map((opt) => {
              const active = archetype === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  data-archetype={opt.id}
                  className="text-xs font-mono font-bold px-2 py-1 rounded transition-colors"
                  style={{
                    border: '1px solid var(--accent)',
                    color: active ? 'var(--panel-bg)' : 'var(--accent)',
                    background: active ? 'var(--accent)' : 'transparent'
                  }}
                  onClick={() => setArchetype(opt.id)}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          {archetype === ARCHETYPES.PULSE && (
            <label className="flex items-center gap-2 text-sm font-mono">
              <span style={labelStyle}>Rotational Period (ms)</span>
              <input
                type="number"
                data-slot="ingest-pulse-period-input"
                className="w-28 px-2 py-1 rounded text-sm font-mono"
                style={inputStyle}
                min={PULSE_PERIOD_MIN_MS}
                max={PULSE_PERIOD_MAX_MS}
                step="0.1"
                value={periodMs}
                onChange={(e) => {
                  const raw = e.target.value;
                  setPeriodMs(raw === '' ? '' : Number(raw));
                }}
                onBlur={() => setPeriodMs(clampPeriodMs(periodMs))}
              />
            </label>
          )}
        </section>

        {/* 4. ACTION ROW */}
        <section className="ingest-machined-panel p-3 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!rawPoints}
              data-slot="ingest-raw-audition-btn"
              className="text-sm font-mono font-bold px-3 py-2 rounded transition-colors"
              style={{
                border: '1px solid var(--accent)',
                color: rawAuditioning ? 'var(--panel-bg)' : 'var(--accent)',
                background: rawAuditioning ? 'var(--accent)' : 'transparent',
                opacity: rawPoints ? 1 : 0.4
              }}
              onClick={toggleRawAudition}
            >
              {rawAuditioning ? '[ \u25a0 Stop Audition ]' : '[ \u25b7 Raw Sound Audition ]'}
            </button>
            <button
              type="button"
              disabled={!rawPoints || inducting}
              data-slot="ingest-induct-raw-btn"
              className="text-sm font-mono font-bold px-3 py-2 rounded"
              style={{
                border: '1px solid var(--accent)',
                color: 'var(--accent)',
                background: 'var(--accent-soft)',
                opacity: rawPoints && !inducting ? 1 : 0.4
              }}
              onClick={inductRaw}
            >
              {inducting ? '[ INDUCTING... ]' : '[ Induct to Observatory Raw ]'}
            </button>
          </div>
          <label className="flex items-center gap-2 text-sm font-mono">
            <span className="font-mono text-xs" style={{ opacity: 0.75 }}>NAME</span>
            <input
              type="text"
              data-slot="ingest.dataset-name"
              className="flex-1 px-2 py-1 rounded text-sm font-mono"
              style={inputStyle}
              placeholder="e.g. Kepler Candidate Transit"
              value={datasetName || title}
              onChange={(e) => {
                setDatasetName(e.target.value);
                setTitle(e.target.value);
              }}
            />
          </label>
        </section>

        {/* 5. DECK SWITCHER FOOTER */}
        <button
          type="button"
          data-slot="ingest-deck-mode-toggle"
          onClick={() => setDeckMode('dsp_tuning')}
          className="w-full text-center font-mono text-xs uppercase font-bold tracking-wider py-1.5 px-4 rounded border transition-colors cursor-pointer"
          style={{
            borderColor: 'rgba(245, 158, 11, 0.7)',
            backgroundColor: 'rgba(120, 53, 15, 0.35)',
            color: '#fcd34d',
            boxShadow: '0 0 12px rgba(245, 158, 11, 0.25)',
          }}
        >
          [ ⚙ EXPAND TO DEEP DSP CONDITIONING ▾ ]
        </button>
      </div>
    );
  }

  // ── MODE B: DSP TUNING (existing full conditioning pipeline) ─────────
  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
      {/* Switch back to Raw Intake banner */}
      <button
        type="button"
        data-slot="ingest-deck-mode-toggle"
        onClick={() => setDeckMode('raw_intake')}
        className="w-full text-center font-mono text-xs uppercase font-bold tracking-wider py-1.5 px-4 rounded border transition-colors cursor-pointer"
        style={{
          borderColor: 'rgba(245, 158, 11, 0.7)',
          backgroundColor: 'rgba(120, 53, 15, 0.35)',
          color: '#fcd34d',
          boxShadow: '0 0 12px rgba(245, 158, 11, 0.25)',
        }}
      >
        [ &#9652; SWITCH TO RAW INTAKE ]
      </button>

      {/* STAGE 1: DROPZONE */}
      <section className="ingest-machined-panel p-3 space-y-3">
        <StageHeader n="1" title="Dropzone" />
        <div
          className="ingest-recessed-well flex flex-col items-center justify-center gap-2 py-4 px-3 cursor-pointer text-center"
          style={{
            borderColor: dragOver ? 'var(--accent)' : undefined,
            borderStyle: 'dashed',
            background: dragOver ? 'var(--accent-soft)' : undefined
          }}
          onClick={() => fileInputRef.current && fileInputRef.current.click()}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            handleFile(e.dataTransfer.files && e.dataTransfer.files[0]);
          }}
        >
          <div className="text-sm font-mono">
            {source ? `\u25cf ${source.name}` : 'Drop .fits / .csv / .tsv / .txt here, or click to browse'}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPT}
            className="hidden"
            onChange={(e) => { handleFile(e.target.files && e.target.files[0]); e.target.value = ''; }}
          />
        </div>
        {error && (
          <div className="mt-2 text-sm font-mono" style={{ color: '#ffb74d' }}>{'\u26a0'} {error}</div>
        )}
      </section>

      {/* STAGE 2: VIABILITY */}
      <section className="ingest-machined-panel p-3 space-y-3">
        <StageHeader n="2" title="Viability Readout" />
        {diag ? (
          <>
            <div className="ingest-recessed-well grid grid-cols-2 gap-x-4 gap-y-1 text-sm font-mono p-3">
              <div><span style={labelStyle}>Format: </span>{diag.detectedFormat}</div>
              <div><span style={labelStyle}>Observations: </span>{diag.originalCount}</div>
              <div><span style={labelStyle}>Time col: </span>{diag.timeColumn || '\u2014'}</div>
              <div><span style={labelStyle}>Flux col: </span>{diag.primaryColumn || '\u2014'}</div>
              <div>
                <span style={labelStyle}>Dynamic range: </span>{fmt(diag.dynamicRange.min)} .. {fmt(diag.dynamicRange.max)}
              </div>
              <div>
                <span style={labelStyle}>3σ outliers: </span>{diag.outlierCount} ({(outlierRatio * 100).toFixed(1)}%)
              </div>
              <div className="col-span-2 mt-1">
                <span
                  className="px-2 py-0.5 rounded font-bold"
                  style={{
                    border: `1px solid ${highNoise ? '#ffb74d' : '#66bb6a'}`,
                    color: highNoise ? '#ffb74d' : '#66bb6a'
                  }}
                >
                  {highNoise ? '[ HIGH NOISE ]' : '[ VIABLE ]'}
                </span>
              </div>
            </div>
            {diag.availableColumns && diag.availableColumns.length > 1 && (
              <div className="flex items-center gap-2 mt-2 text-sm font-mono">
                <span style={labelStyle}>Target Column:</span>
                <select
                  data-slot="ingest.target-column"
                  className="tactile-select px-2 py-1 rounded text-sm font-mono"
                  value={selectedColumnIndex}
                  onChange={(e) => setSelectedColumnIndex(Number(e.target.value))}
                >
                  {diag.availableColumns.map((col) => (
                    <option key={col.index} value={col.index} style={{ background: 'var(--panel-bg)' }}>{col.name}</option>
                  ))}
                </select>
              </div>
            )}
          </>
        ) : (
          <div className="text-sm font-mono" style={labelStyle}>Awaiting data...</div>
        )}
      </section>


      {/* STAGE 3: TRANSFORMS */}
      <section className="ingest-machined-panel p-3 space-y-3">
        <StageHeader n="3" title="Transformation Controls" />
        {/* Row 1: Mode Switches Flexbar — all 4 boolean toggles */}
        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap" data-slot="ingest-s3-row1">
          <Toggle checked={clip} onChange={setClip} label="3σ Sigma-Clipping" hint="Removes cosmic-ray spikes" />
          <Toggle checked={invert} onChange={setInvert} label="Polar Inversion" hint="Flips transit dips into positive peaks" />
          <Toggle checked={deltaMode} onChange={setDeltaMode} label="Delta Mode (Δ)" hint="Sonifies derivatives (change between points) instead of absolute values; ideal for slow phenomena like thermal drift" dataSlot="ingest-delta-toggle" />
          <Toggle checked={detrend} onChange={setDetrend} label="Auto-Detrend" hint="Subtract least-squares linear drift" />
        </div>
        {isRaw && (
          <div
            data-slot="ingest-bypass-badge"
            className="mt-1 inline-block text-xs font-mono font-bold px-2 py-0.5 rounded"
            style={{ border: '1px solid var(--accent)', color: 'var(--accent)' }}
          >
            BYPASS — RAW: all Ingest DSP muted (C0 Conductor only)
          </div>
        )}
        {/* Row 2: Conditioning & Resolution Bar */}
        <div className={`grid grid-cols-1 md:grid-cols-4 gap-3 items-center pt-1 ${bypassClass}`} data-slot="ingest-s3-row2" aria-disabled={isRaw}>
          <label className="flex flex-col gap-1 text-sm font-mono">
            <span style={labelStyle}>Resolution</span>
            <select
              className="tactile-select px-2 py-1 rounded text-sm"
              value={resolution}
              onChange={(e) => setResolution(Number(e.target.value))}
            >
              {RESOLUTIONS.map((r) => (
                <option key={r} value={r} style={{ background: 'var(--panel-bg)' }}>{r} pts</option>
              ))}
            </select>
          </label>
          <div className="flex flex-col gap-1 text-sm font-mono">
            <span style={labelStyle}>Jitter Smoothing</span>
            <div className="flex gap-1">
              {SMOOTHING_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  className="px-2 py-1 rounded text-xs"
                  style={{
                    border: `1px solid ${smoothing === o.value ? 'var(--accent)' : 'var(--border)'}`,
                    color: smoothing === o.value ? 'var(--accent)' : 'var(--text-main)',
                    background: smoothing === o.value ? 'var(--accent-soft)' : 'transparent'
                  }}
                  onClick={() => setSmoothing(o.value)}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>
          <label className="flex flex-col gap-1 text-sm font-mono">
            <span style={labelStyle}>
              Gaussian Sigma (σ): {sigma.toFixed(1)} <Tooltip tip="Applies σ-weighted Gaussian smoothing to the conditioned data. 0 = Off (no blur); higher values = stronger smoothing (reduces high-frequency noise, creates softer transitions)." />
            </span>
            <input
              type="range"
              min="0"
              max="3"
              step="0.1"
              value={sigma}
              data-slot="ingest-sigma-fader"
              style={{ accentColor: 'var(--accent)' }}
              onChange={(e) => setSigma(Number(e.target.value))}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-mono">
            <span style={labelStyle}>
              Dynamic Contrast: {contrast.toFixed(1)}x <Tooltip tip="Amplifies deviations around the median. 1x = no change, higher values increase the contrast between peaks and valleys." />
            </span>
            <input
              type="range"
              min="1"
              max="8"
              step="0.1"
              value={contrast}
              style={{ accentColor: 'var(--accent)' }}
              onChange={(e) => setContrast(Number(e.target.value))}
            />
          </label>
        </div>
        {/* Row 3: Acoustic Mapping Bar */}
        <div className={`grid grid-cols-2 gap-4 pt-1 ${bypassClass}`} data-slot="ingest-s3-row3" aria-disabled={isRaw}>
          <label className="flex flex-col gap-1 text-sm font-mono">
            <span style={labelStyle}>
              Register / Octave Band <Tooltip tip="Maps your data into different frequency ranges: Sub-Bass for deep rumbles, Mid for core melodies, Shimmer for high sparkles." />
            </span>
            <select className="tactile-select px-2 py-1 rounded text-sm" value={register} onChange={(e) => setRegister(e.target.value)}>
              {REGISTER_OPTIONS.map((o) => (
                <option key={o.id} value={o.id} style={{ background: 'var(--panel-bg)' }}>{o.label}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-mono">
            <span style={labelStyle}>
              Pitch Quantize <Tooltip tip="Snaps the mapped pitch to the nearest note in the selected scale. Continuous = no snapping, Chromatic = 12-TET, Pentatonic = minor pentatonic." />
            </span>
            <select className="tactile-select px-2 py-1 rounded text-sm" value={quantize} onChange={(e) => setQuantize(e.target.value)}>
              {QUANTIZE_OPTIONS.map((o) => (
                <option key={o.id} value={o.id} style={{ background: 'var(--panel-bg)' }}>{o.label}</option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {/* STAGE 4: AUDITION */}
      <section className="ingest-machined-panel p-3 space-y-3 sticky top-0 z-10 pb-2">
        <StageHeader n="4" title="Audition Sandbox" />
        <div className="ingest-recessed-well p-1">
          <canvas
            ref={canvasRef}
            className="w-full rounded"
            style={{ height: 120, display: 'block' }}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 mt-2">
          <button
            type="button"
            disabled={!points}
            className="text-sm font-mono font-bold px-3 h-9 rounded"
            style={{
              border: '1px solid var(--accent)',
              color: 'var(--accent)',
              background: auditioning ? 'var(--accent-soft)' : 'transparent',
              opacity: points ? 1 : 0.4
            }}
            data-slot="ingest-audition-toggle"
            onClick={toggleAudition}
          >
            {auditioning ? '[ \u25a0 STOP ]' : '[ \u25b6 AUDITION ]'}
          </button>
          <div className={`flex items-center gap-2 h-9 ${bypassClass}`} data-slot="ingest-bypass-timbre" aria-disabled={isRaw}>
            <span className="text-sm font-mono" style={labelStyle}>Timbre:</span>
            <select
              className="tactile-select px-2 h-9 rounded text-sm font-mono"
              value={timbre}
              disabled={isRaw}
              onChange={(e) => setTimbre(e.target.value)}
            >
              {TIMBRES.map((t) => (
                <option key={t.id} value={t.id} style={{ background: 'var(--panel-bg)' }}>{t.label}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex items-center gap-2 mt-2" data-slot="ingest-audition-bus" title="Instantly audition raw vs. conditioned audio">
          <span style={labelStyle}>Bus:</span>
          {[
            { id: 'A', label: '(A) Raw Physics' },
            { id: 'B', label: '(B) Mastered' }
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              data-slot={m.id === 'A' ? 'ingest-audition-a' : 'ingest-audition-b'}
              className="px-2 py-1 rounded"
              style={{
                border: `1px solid ${auditionMode === m.id ? 'var(--accent)' : 'var(--border)'}`,
                color: auditionMode === m.id ? 'var(--accent)' : 'var(--text-main)',
                background: auditionMode === m.id ? 'var(--accent-soft)' : 'transparent'
              }}
              onClick={() => setAuditionMode(m.id)}
            >
              {m.label}
            </button>
          ))}
          <span className="text-xs font-mono" style={labelStyle}>Isolated preview bus (bypasses master)</span>
        </div>
        {/* A/B AUDITION DECK (Phase 2): dedicated play/stop for raw vs mastered */}
        <div className="flex items-center gap-2 mt-2" data-slot="ingest-ab-deck">
          <button
            type="button"
            disabled={!rawPoints}
            data-slot="ingest-ab-raw-btn"
            className="text-sm font-mono font-bold px-3 h-9 rounded transition-colors"
            style={{
              border: `1px solid ${auditioning && auditionMode === 'A' ? 'var(--accent)' : 'var(--border)'}`,
              color: auditioning && auditionMode === 'A' ? 'var(--accent)' : 'var(--text-main)',
              background: auditioning && auditionMode === 'A' ? 'var(--accent-soft)' : 'transparent',
              opacity: rawPoints ? 1 : 0.4
            }}
            onClick={() => {
              if (auditioning && auditionMode === 'A') {
                ScratchpadSynth.stopPreview();
                setAuditioning(false);
              } else {
                setAuditionMode('A');
                ScratchpadSynth.playPreview(rawPoints, { auditionMode: 'A', timbre, recipe, ...transportOpts });
                setAuditioning(true);
              }
            }}
          >
            {auditioning && auditionMode === 'A' ? '[ \u25a0 A: Raw ]' : '[ \u25b7 A: Raw ]'}
          </button>
          <button
            type="button"
            disabled={!conditionedPoints}
            data-slot="ingest-ab-mastered-btn"
            className="text-sm font-mono font-bold px-3 h-9 rounded transition-colors"
            style={{
              border: `1px solid ${auditioning && auditionMode === 'B' ? 'var(--accent)' : 'var(--border)'}`,
              color: auditioning && auditionMode === 'B' ? 'var(--accent)' : 'var(--text-main)',
              background: auditioning && auditionMode === 'B' ? 'var(--accent-soft)' : 'transparent',
              opacity: conditionedPoints ? 1 : 0.4
            }}
            onClick={() => {
              if (auditioning && auditionMode === 'B') {
                ScratchpadSynth.stopPreview();
                setAuditioning(false);
              } else {
                setAuditionMode('B');
                ScratchpadSynth.playPreview(conditionedPoints, { auditionMode: 'B', timbre, recipe, ...transportOpts });
                setAuditioning(true);
              }
            }}
          >
            {auditioning && auditionMode === 'B' ? '[ \u25a0 B: Mastered ]' : '[ \u25b7 B: Mastered ]'}
          </button>
        </div>
        <div className="flex items-center gap-2 mt-2" title="Audition volume (double-click to reset to 50%)">
          <span className="text-xs text-[var(--text-dim)] font-mono">VOL</span>
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            value={volume}
            aria-label="Audition volume"
            className="w-32"
            style={{ accentColor: 'var(--accent)' }}
            onChange={(e) => {
              const vol = Number(e.target.value);
              setVolume(vol);
              ScratchpadSynth.setPreviewVolume(vol / 100);
            }}
            onDoubleClick={() => {
              setVolume(50);
              ScratchpadSynth.setPreviewVolume(0.5);
            }}
          />
          <span
            className="text-xs font-mono px-1.5 py-0.5 rounded min-w-[2.75rem] text-center"
            style={{ border: '1px solid var(--border)', color: 'var(--text-main)' }}
          >
            {volume}%
          </span>
        </div>
      </section>

      {/* STAGE 5: INDUCTION */}
      <section className="ingest-machined-panel p-3 space-y-3">
        <StageHeader n="5" title="Induction Bar" />
        <div className="flex flex-col gap-2">
          <label className="flex flex-col gap-1 text-sm font-mono">
            <span className="font-mono text-xs" style={{ opacity: 0.75 }}>DATASET NAME</span>
            <input
              type="text"
              data-slot="ingest.dataset-name"
              className="w-full px-2 py-1 rounded text-sm font-mono"
              style={inputStyle}
              placeholder="e.g. Kepler Candidate Transit or Coastal Water Level"
              value={datasetName || title}
              onChange={(e) => {
                setDatasetName(e.target.value);
                setTitle(e.target.value);
              }}
            />
          </label>
          <input
            type="text"
            className="w-full px-2 py-1 rounded text-sm font-mono"
            style={inputStyle}
            placeholder="Short summary (e.g. Exoplanet transit in Cygnus)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          <button
            type="button"
            data-slot="ingest-story-toggle"
            className="text-left text-xs font-mono"
            style={{ color: 'var(--accent)' }}
            aria-expanded={showStory}
            onClick={() => setShowStory((v) => !v)}
          >
            {showStory ? '[ - ]' : '[ + ]'} Optional: Tell the story of this dataset — origin, interesting facts, etc.
          </button>
          {showStory && (
            <div className="flex flex-col gap-2">
              <input
                type="text"
                data-slot="ingest-facility"
                className="w-full px-2 py-1 rounded text-sm font-mono"
                style={inputStyle}
                placeholder="Telescope / observatory (optional)"
                value={facility}
                onChange={(e) => setFacility(e.target.value)}
              />
              <label className="text-xs font-mono" style={labelStyle} htmlFor="ingest-sizzle">
                Optional: Tell the story of this dataset — origin, interesting facts, etc.
              </label>
              <textarea
                id="ingest-sizzle"
                data-slot="ingest-sizzle"
                rows={5}
                className="w-full px-2 py-1 rounded text-sm font-mono"
                style={inputStyle}
                placeholder="e.g. Recorded by Kepler during Campaign 12; measures orbital transit dips of a sub-Neptune candidate. Fun fact: The planet orbits an ultra-cool red dwarf star..."
                value={sizzle}
                onChange={(e) => setSizzle(e.target.value)}
              />
            </div>
          )}
          <button
            type="button"
            disabled={!points || inducting}
            className="text-sm font-mono font-bold px-3 py-2 rounded"
            style={{
              border: '1px solid var(--accent)',
              color: 'var(--accent)',
              background: 'var(--accent-soft)',
              opacity: points && !inducting ? 1 : 0.4
            }}
            data-slot="ingest-induct-btn"
            onClick={induct}
          >
            [ INDUCT TO OBSERVATORY ]
          </button>
          {/* CoW INDUCTION (Phase 2): saves conditioned points as a new custom dataset, never mutating stock */}
          <button
            type="button"
            disabled={!conditionedPoints || inducting}
            data-slot="ingest-induct-mastered-btn"
            className="text-sm font-mono font-bold px-3 py-2 rounded"
            style={{
              border: '1px solid var(--accent)',
              color: 'var(--accent)',
              background: 'var(--accent-soft)',
              opacity: conditionedPoints && !inducting ? 1 : 0.4
            }}
            onClick={induct}
          >
            {inducting ? '[ INDUCTING... ]' : '[ Induct Tuned Version ]'}
          </button>
        </div>
      </section>
    </div>
  );
}

export default IngestLabView;

