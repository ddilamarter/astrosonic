// Pure telemetry registry loader: zero procedural generation, strict JSON ingest only.
// Runtime components (synth-engine, useAppStore, VisualizerDeck) must import from here, not data-generators.js.

import telemetryRegistry from './telemetryRegistry.json';

// --- CANONICAL TELEMETRY REGISTRY (single source of truth for the 24 stock targets) ---

/** The 6 locked stock categories, in display order. */
export const STOCK_CATEGORIES = Object.freeze([
  Object.freeze({ id: 'pulsars-magnetars', label: 'Pulsars & Magnetars' }),
  Object.freeze({ id: 'gravitational-waves', label: 'Gravitational Waves' }),
  Object.freeze({ id: 'exoplanet-transits', label: 'Exoplanet Transits' }),
  Object.freeze({ id: 'solar-heliophysics', label: 'Solar & Heliophysics' }),
  Object.freeze({ id: 'cosmological-surveys', label: 'Cosmological Surveys' }),
  Object.freeze({ id: 'orbital-resonances', label: 'Orbital Resonances' })
]);

const REGISTRY_BY_ID = new Map(telemetryRegistry.map((t) => [t.id, t]));

/** Canonical 24-target list, ordered by the 6 locked categories (registry order within a category). */
export const STOCK_TARGETS = Object.freeze(
  STOCK_CATEGORIES.flatMap((cat) =>
    telemetryRegistry
      .filter((t) => t.category === cat.id)
      .map((t) => Object.freeze({ id: t.id, name: t.name, category: t.category, categoryLabel: cat.label }))
  )
);

/** Targets grouped by category: [{ id, label, targets: [...] }] in locked category order. */
export const STOCK_TARGETS_BY_CATEGORY = Object.freeze(
  STOCK_CATEGORIES.map((cat) =>
    Object.freeze({ id: cat.id, label: cat.label, targets: STOCK_TARGETS.filter((t) => t.category === cat.id) })
  )
);

/** Legacy (pre-registry) dataset ids -> canonical registry ids, so old tracks / sessions keep a valid dataset. */
export const LEGACY_DATASET_ALIASES = Object.freeze({
  'pulsar-vela': 'psr-vela',
  'pulsar-crab': 'psr-crab',
  'pulsar-grs1915': 'psr-b1913',
  'magnetar-sgr': 'mag-sgr1806',
  'frb-repeater': 'mag-sgr1806',
  'ligo-chirp': 'gw-150914',
  'ligo-neutron': 'gw-170817',
  'ligo-gw190412': 'gw-200115',
  'ligo-gw190521': 'gw-190521',
  'exo-trappist': 'exo-trappist1e',
  'exo-kepler': 'exo-kepler186f',
  'exo-wasp': 'exo-wasp12b',
  'exo-hd189733b': 'exo-hd209458b',
  'sdo-quiet': 'sol-cycle24',
  'sdo-flare': 'sol-halloween03',
  'sdo-cme': 'sol-halloween03',
  'solar-parker': 'sol-parker-sw',
  'voyager-plasma': 'sol-voyager-hp',
  'cmb-planck': 'cosmo-cmb',
  'smbh-perseus': 'cosmo-m87-jet',
  'quasar-3c273': 'cosmo-m87-jet',
  'plasma-juno': 'res-galilean',
  'plasma-cassini': 'res-saturn-f',
  'transient-kic': 'res-earth-venus'
});

/** True when `id` is one of the 24 canonical registry ids. */
export const isStockTargetId = (id) => REGISTRY_BY_ID.has(id);

/** Maps a legacy id to its canonical registry id; canonical ids pass through; anything else returns unchanged. */
export function resolveDatasetId(id) {
  if (REGISTRY_BY_ID.has(id)) return id;
  return Object.prototype.hasOwnProperty.call(LEGACY_DATASET_ALIASES, id) ? LEGACY_DATASET_ALIASES[id] : id;
}

/** Physical-exciter domain for each locked stock category; any other category resolves to 'neutral'. */
const EXCITER_DOMAIN_BY_CATEGORY = Object.freeze({
  'pulsars-magnetars': 'pulsar',
  'gravitational-waves': 'gravitational',
  'exoplanet-transits': 'exoplanet',
  'solar-heliophysics': 'solar',
  'cosmological-surveys': 'cosmological',
  'orbital-resonances': 'orbital'
});

/**
 * Maps a stock category id (or a stock/legacy dataset id) to its physical-exciter domain.
 * Custom, unknown, or non-string inputs resolve to 'neutral'.
 */
export function resolveExciterDomain(input) {
  if (typeof input !== 'string') return 'neutral';
  const category = STOCK_CATEGORIES.some((c) => c.id === input)
    ? input
    : REGISTRY_BY_ID.get(resolveDatasetId(input))?.category;
  return category && Object.prototype.hasOwnProperty.call(EXCITER_DOMAIN_BY_CATEGORY, category)
    ? EXCITER_DOMAIN_BY_CATEGORY[category]
    : 'neutral';
}


/**
 * Loads a stock target from the telemetry registry (accepts legacy ids via the alias map).
 * Returns null for unknown ids (e.g. custom_ ingests).
 */
export function loadStockDataset(id) {
  const entry = REGISTRY_BY_ID.get(resolveDatasetId(id));
  if (!entry) return null;
  const { observatory, instrument, observationDate, archiveUrl, scienceBlurb } = entry.provenance;
  const { sampleCount, domainUnit, valueRange } = entry.metrics;
  return {
    id: entry.id,
    name: entry.name,
    category: entry.category,
    categoryLabel: entry.categoryLabel,
    archetype: entry.archetype,
    ...(entry.periodMs != null ? { periodMs: entry.periodMs } : {}),
    datapoints: entry.points.slice(),
    provenance: { observatory, instrument, observationDate, archiveUrl, scienceBlurb },
    metrics: { sampleCount, domainUnit, valueRange: [...valueRange] }
  };
}

/**
 * Registry points normalized to [0,1] using the target's declared valueRange (Float32Array).
 * Accepts both canonical and legacy dataset ids (resolves via LEGACY_DATASET_ALIASES).
 */
export function getStockSamples(id) {
  const canonicalId = resolveDatasetId(id);
  const entry = REGISTRY_BY_ID.get(canonicalId);
  if (!entry) return null;
  const [lo, hi] = entry.metrics.valueRange;
  const span = hi - lo || 1;
  const out = new Float32Array(entry.points.length);
  for (let i = 0; i < out.length; i++) out[i] = Math.max(0, Math.min(1, (entry.points[i] - lo) / span));
  return out;
}

/** Track-state payload for a stock selection: the full datapoints array plus its provenance object. */
export function getStockTrackFields(id) {
  const ds = loadStockDataset(id);
  return ds ? { datapoints: ds.datapoints, points: ds.datapoints, telemetryData: ds.datapoints, provenance: ds.provenance, archetype: ds.archetype, periodMs: ds.periodMs } : {};
}

/**
 * Native rotation periods (seconds) of single-rotation EPN pulse profiles. The magnetar giant flare is a
 * time-domain light curve (not a single rotation profile), so it is intentionally absent and phrase-stretches.
 */
export const PULSAR_NATIVE_PERIODS_SEC = Object.freeze({
  'psr-vela': 0.0893,   // PSR B0833-45, ~11.2 Hz
  'psr-crab': 0.0335,   // PSR B0531+21, ~29.85 Hz
  'psr-b1913': 0.05903  // PSR B1913+16, ~16.9 Hz
});

export const REPEAT_MODES = Object.freeze({ NATIVE: 'native-period', STRETCH: 'phrase-stretch' });

/**
 * Resolves how a dataset fills a loop phrase. Pulsar-category datasets with a known rotation period tile at
 * that period ('native-period'); everything else (GW chirps, flares, transits, custom) is stretched across the
 * phrase. `override` ('native-period' | 'phrase-stretch') forces a mode when it is valid for the dataset.
 */
export function getRepeatInfo(id, override = null) {
  const entry = REGISTRY_BY_ID.get(id);
  const periodSec = (entry && entry.category === 'pulsars-magnetars' && PULSAR_NATIVE_PERIODS_SEC[id]) || 0;
  if (override === REPEAT_MODES.STRETCH || !periodSec) return { repeatMode: REPEAT_MODES.STRETCH, periodSec: 0 };
  return { repeatMode: REPEAT_MODES.NATIVE, periodSec };
}

/**
 * Whole number of rotations that fit the loop (>= 1). Rounded to an integer so the loop seam is phase-continuous;
 * the effective period is loopSeconds / cycles (within half a period of the true value).
 */
export function tileCycleCount(loopSeconds, periodSec) {
  const loop = Number(loopSeconds);
  const period = Number(periodSec);
  if (!(loop > 0) || !(period > 0)) return 1;
  return Math.max(1, Math.round(loop / period));
}

/** Tiles a single-rotation profile `cycles` times into `length` samples (linear read). Pure; Float32Array. */
export function tilePulseTrain(samples, length, cycles) {
  const out = new Float32Array(Math.max(0, length | 0));
  const n = samples ? samples.length : 0;
  if (n < 1 || out.length === 0) return out;
  const last = n - 1;
  for (let i = 0; i < out.length; i++) {
    const pos = (((i * cycles) / out.length) % 1) * last;
    const i0 = Math.floor(pos);
    const i1 = Math.min(last, i0 + 1);
    out[i] = samples[i0] + (samples[i1] - samples[i0]) * (pos - i0);
  }
  return out;
}

// Registry science blurbs (keyed by canonical id) for visualizer readout
export const nerdBlurbs = {};
telemetryRegistry.forEach((t) => {
  nerdBlurbs[t.id] = { source: t.provenance.observatory, blurb: t.provenance.scienceBlurb };
});

// -- Playback archetypes (Ingest Lab Mode A) ----------------------------------
export const ARCHETYPES = Object.freeze({ SWEEP: 'event-sweep', PULSE: 'pulse-train', WAVETABLE: 'wavetable' });
export const DEFAULT_PULSE_PERIOD_MS = 89.3;
export const PULSE_PERIOD_MIN_MS = 1.0;
export const PULSE_PERIOD_MAX_MS = 2000.0;

/** Clamps a rotational period (ms) into [1.0, 2000.0]; non-numeric input falls back to 89.3 ms. */
export function clampPeriodMs(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return DEFAULT_PULSE_PERIOD_MS;
  return Math.min(PULSE_PERIOD_MAX_MS, Math.max(PULSE_PERIOD_MIN_MS, n));
}

/** Returns a valid archetype id, or the fallback when `value` is unknown. */
export function normalizeArchetype(value, fallback = ARCHETYPES.SWEEP) {
  return Object.values(ARCHETYPES).includes(value) ? value : fallback;
}

/** Stock pulsars default to 'pulse-train'; everything else (including custom uploads) to 'event-sweep'. */
export function defaultArchetypeForId(id) {
  const baked = REGISTRY_BY_ID.get(resolveDatasetId(id));
  if (baked && Object.values(ARCHETYPES).includes(baked.archetype)) return baked.archetype;
  return getRepeatInfo(id).repeatMode === REPEAT_MODES.NATIVE ? ARCHETYPES.PULSE : ARCHETYPES.SWEEP;
}

/** Default rotational period (ms) for a stock id (its native period) or 89.3 ms. */
export function defaultPeriodMsForId(id) {
  const baked = REGISTRY_BY_ID.get(resolveDatasetId(id));
  if (baked && Number(baked.periodMs) > 0) return clampPeriodMs(baked.periodMs);
  const { periodSec } = getRepeatInfo(id);
  return periodSec > 0 ? clampPeriodMs(periodSec * 1000) : DEFAULT_PULSE_PERIOD_MS;
}
