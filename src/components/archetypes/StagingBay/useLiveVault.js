// Live vault adapter: binds StagingBay to the IndexedDB vault (customDatasetDb.js) and the Zustand store.
// Stores one active sanitizer column per dataset (the synth plays a single channel per record).
import { useCallback, useEffect, useState } from 'react';
import { useAppStore } from '../../../store/useAppStore.js';
import { saveCustomDataset, getCustomDataset, updateCustomDatasetMetadata } from '../../../store/customDatasetDb.js';
import { createCustomDatasetId } from '../../../dsp/dataset-intake.js';
import { resolveRawRenderParams } from '../../../dsp/raw-renderer.js';
import {
  ARCHETYPES,
  DEFAULT_PULSE_PERIOD_MS,
  STOCK_TARGETS,
  isStockTargetId,
  loadStockDataset,
  defaultPeriodMsForId
} from '../../../data/telemetryLoader.js';
import { DEFAULT_PARAMS, fillNulls, rawTrace } from './sanitizerDsp.js';

const isCustomId = (id) => typeof id === 'string' && id.startsWith('custom_');

const FACTORY_RAW_COLUMN = 'value';

// Vessel adapter: maps the 24-target stock registry into domain-agnostic StagingBay assets.
// Uses raw (un-inverted) datapoints so Sanitizer prep shares RAW polarity with resolveRawRenderParams.
function toStockAsset(target) {
  const ds = loadStockDataset(target.id);
  const { observatory, instrument, observationDate, scienceBlurb } = ds.provenance;
  const { domainUnit, valueRange, sampleCount } = ds.metrics;
  const base = { ...DEFAULT_PARAMS, column: FACTORY_RAW_COLUMN };
  const periodMs = defaultPeriodMsForId(ds.id);
  return {
    id: ds.id,
    name: ds.name,
    displayName: ds.name,
    category: ds.categoryLabel,
    categoryId: ds.category,
    source: observatory,
    description: scienceBlurb,
    columns: { [FACTORY_RAW_COLUMN]: ds.datapoints },
    params: base,
    draftParams: null,
    archetype: ds.archetype,
    periodMs,
    isFactory: true,
    isDraft: false,
    isNew: false,
    modifiedAt: 'FACTORY ROM',
    metaFields: [
      { label: 'Object Class', value: ds.categoryLabel },
      { label: 'Mission / Instrument', value: `${observatory} · ${instrument}` },
      { label: 'Cadence', value: periodMs ? `${periodMs} ms · ${ds.archetype}` : ds.archetype },
      { label: 'Key Telemetry', value: `${domainUnit} [${valueRange[0]} → ${valueRange[1]}]` },
      { label: 'Samples', value: String(sampleCount) },
      { label: 'Observed', value: observationDate }
    ]
  };
}

export const FACTORY_STOCK_ASSETS = STOCK_TARGETS.map(toStockAsset);

/**
 * Pure RAW audition resolver (no React). Returns the exact renderRawLoopBuffer params used by Main Deck [ RAW ].
 * Stock-linked assets resolve canonical registry samples + archetype/period via datasetId (single source of truth).
 * Custom assets use their un-inverted bench trace (rawTrace) with their own archetype/period.
 */
export function resolveRawAuditionParams(asset, { bpm, totalBars, scale } = {}) {
  if (!asset) return null;
  const stockId = asset.stockDatasetId || (asset.isFactory ? asset.id : null);
  const isStock = isStockTargetId(stockId);
  const column = asset.params?.column || Object.keys(asset.columns || {})[0] || FACTORY_RAW_COLUMN;
  return resolveRawRenderParams({
    datasetId: isStock ? stockId : null,
    customSamples: isStock ? null : rawTrace(asset.columns?.[column] || []),
    customArchetype: isStock ? null : asset.archetype || ARCHETYPES.SWEEP,
    customPeriodMs: isStock ? null : asset.periodMs || DEFAULT_PULSE_PERIOD_MS,
    scale,
    bpm,
    totalBars
  });
}

const stripColumn = (params) => {
  // eslint-disable-next-line no-unused-vars
  const { column, ...rest } = params || {};
  return rest;
};

function toAsset(rec) {
  const meta = rec.metadata || {};
  const column = meta.column || 'value';
  return {
    id: meta.id,
    name: meta.title || meta.id,
    displayName: meta.title || meta.id,
    description: meta.desc || '',
    source: meta.sourceLabel || 'User CSV',
    columns: { [column]: Array.from(rec.samples || []) },
    params: { ...DEFAULT_PARAMS, ...(meta.sanitizerParams || {}), column },
    archetype: meta.archetype || ARCHETYPES.SWEEP,
    periodMs: meta.periodMs || DEFAULT_PULSE_PERIOD_MS,
    stockDatasetId: meta.stockDatasetId || null,
    dateAdded: meta.dateAdded,
    modifiedAt: String(meta.dateAdded || '').slice(0, 10),
    isDraft: false,
    isNew: false
  };
}

function buildRecord(asset) {
  const column = asset.params?.column || Object.keys(asset.columns || {})[0] || 'value';
  const values = fillNulls(asset.columns?.[column] || []);
  const metadata = {
    title: asset.displayName || asset.name,
    desc: asset.description || '',
    points: values.length,
    format: 'csv',
    dateAdded: asset.dateAdded || new Date().toISOString(),
    archetype: asset.archetype || ARCHETYPES.SWEEP,
    periodMs: asset.periodMs || DEFAULT_PULSE_PERIOD_MS,
    column,
    stockDatasetId: asset.stockDatasetId || null,
    sourceLabel: asset.source || 'User CSV',
    sanitizerParams: stripColumn(asset.params)
  };
  return { id: asset.id, metadata, values: new Float32Array(values) };
}

export function useLiveVault({ targetTrackId = null } = {}) {
  const customDatasets = useAppStore((s) => s.customDatasets);
  const registerCustomDataset = useAppStore((s) => s.registerCustomDataset);
  const hydrateCustomDatasets = useAppStore((s) => s.hydrateCustomDatasets);
  const removeCustomDataset = useAppStore((s) => s.removeCustomDataset);
  const setTrackDataType = useAppStore((s) => s.setTrackDataType);
  const incomingDraft = useAppStore((s) => s.ingestDraft);
  const clearIngestDraft = useAppStore((s) => s.clearIngestDraft);
  // Main Deck transport (C0 Conductor): RAW audition loops at the live bpm / bars / scale.
  const transportBpm = useAppStore((s) => s.bpm);
  const transportBars = useAppStore((s) => s.totalBars);
  const transportScale = useAppStore((s) => s.scale);
  const [assets, setAssets] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    hydrateCustomDatasets();
  }, [hydrateCustomDatasets]);

  // Rebuild bench assets from IndexedDB samples whenever the store's dataset index changes.
  useEffect(() => {
    let cancelled = false;
    Promise.all((customDatasets || []).map((d) => getCustomDataset(d.id).catch(() => null)))
      .then((records) => {
        if (cancelled) return;
        setAssets(records.filter(Boolean).map(toAsset).filter((a) => isCustomId(a.id)));
        setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [customDatasets]);

  const persist = useCallback(
    async (asset) => {
      if (!isCustomId(asset?.id)) return;
      const { id, metadata, values } = buildRecord(asset);
      try {
        await saveCustomDataset(id, metadata, values);
        registerCustomDataset({ id, ...metadata });
      } catch (err) {
        console.warn('[AstroSonicVault] save failed', err);
      }
    },
    [registerCustomDataset]
  );

  const remove = useCallback(
    (id) => {
      if (isCustomId(id)) removeCustomDataset(id);
    },
    [removeCustomDataset]
  );

  const rename = useCallback(
    (id, title) => {
      if (!isCustomId(id)) return;
      updateCustomDatasetMetadata(id, { title })
        .then(() => hydrateCustomDatasets())
        .catch((err) => console.warn('[AstroSonicVault] rename failed', err));
    },
    [hydrateCustomDatasets]
  );

  const updateNotes = useCallback(
    (id, desc) => {
      if (!isCustomId(id)) return;
      updateCustomDatasetMetadata(id, { desc })
        .then(() => hydrateCustomDatasets())
        .catch((err) => console.warn('[AstroSonicVault] notes update failed', err));
    },
    [hydrateCustomDatasets]
  );

  const loadToTrack = useCallback(
    (id) => {
      const s = useAppStore.getState();
      const trackId = targetTrackId ?? s.selectedTrackId ?? (s.tracks || [])[0]?.id;
      if (trackId == null) return false;
      setTrackDataType(trackId, id);
      return true;
    },
    [setTrackDataType, targetTrackId]
  );

  // Non-destructive: builds an editable draft from the stock registry raw values; FACTORY ROM is never mutated.
  const onCloneToSanitizer = useCallback((stockAsset) => {
    const ds = stockAsset ? loadStockDataset(stockAsset.id) : null;
    if (!ds) return null;
    const base = { ...DEFAULT_PARAMS, column: FACTORY_RAW_COLUMN };
    return {
      id: `clone-${ds.id}`,
      name: ds.name,
      displayName: `${ds.name} (Clone)`,
      description: ds.provenance.scienceBlurb || '',
      source: 'Factory Clone',
      columns: { [FACTORY_RAW_COLUMN]: ds.datapoints },
      archetype: ds.archetype,
      periodMs: ds.periodMs ?? DEFAULT_PULSE_PERIOD_MS,
      isDraft: true,
      isNew: true,
      draftParams: base,
      params: base,
      stockDatasetId: ds.id
    };
  }, []);

  // Single RAW resolver for StagingBay audition, RAW monitor, and Sanitizer clones (Main Deck [ RAW ] parity).
  // Stock-linked assets use the canonical registry samples + archetype/period (un-inverted, valueRange-normalized).
  // Custom assets use their un-inverted bench trace with their own archetype/period.
  // Reads the store at call time (never a stale closure): a C0 change takes effect on the next audition click.
  const resolveRawAudition = useCallback((asset) => {
    const s = useAppStore.getState();
    return resolveRawAuditionParams(asset, { bpm: s.bpm, totalBars: s.totalBars, scale: s.scale });
  }, []);

  return {
    assets,
    loaded,
    stockAssets: FACTORY_STOCK_ASSETS,
    onCloneToSanitizer,
    resolveRawAudition,
    transport: { bpm: transportBpm, totalBars: transportBars, scale: transportScale },
    incomingDraft,
    clearIncomingDraft: clearIngestDraft,
    newId: createCustomDatasetId,
    persist,
    remove,
    rename,
    updateNotes,
    loadToTrack
  };
}

export default useLiveVault;
