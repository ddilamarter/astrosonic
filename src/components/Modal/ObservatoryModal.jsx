import React, { useEffect, useMemo, useState } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { STATIC_DATASET_GROUPS } from '../Library/DatasetLibrary.jsx';
import { combineDatasetGroups, CUSTOM_CATEGORY } from '../../constants/datasetCatalog.js';
import { ScratchpadSynth } from '../../dsp/scratchpad-synth.js';
import {
  loadStockDataset, isStockTargetId, defaultArchetypeForId, defaultPeriodMsForId
} from '../../data/telemetryLoader.js';

export function ObservatoryModal({ onClose: onCloseProp }) {
  const closeFloatingLab = useAppStore((s) => s.closeFloatingLab);
  const onClose = onCloseProp || closeFloatingLab;
  const customDatasets = useAppStore((s) => s.customDatasets);
  const hydrateCustomDatasets = useAppStore((s) => s.hydrateCustomDatasets);
  const DATASET_GROUPS = useMemo(
    () => combineDatasetGroups(STATIC_DATASET_GROUPS, customDatasets),
    [customDatasets]
  );
  const removeCustomDataset = useAppStore((s) => s.removeCustomDataset);

  const openFloatingLab = useAppStore((s) => s.openFloatingLab);
  const sendToSanitizer = useAppStore((s) => s.sendToSanitizer);

  // Bridge: clone a stock target (1,024 pts + name + default archetype) into the Sanitizer draft.
  const testInSanitizer = (id) => {
    const ds = loadStockDataset(id);
    if (!ds) return;
    ScratchpadSynth.stopPreview();
    sendToSanitizer({
      id: ds.id,
      name: ds.name,
      points: ds.datapoints,
      domainUnit: ds.metrics.domainUnit,
      archetype: defaultArchetypeForId(ds.id),
      periodMs: defaultPeriodMsForId(ds.id)
    });
    // The sendToSanitizer action already handles closing Observatory and opening Ingest Lab
  };

  // Re-sync with the IndexedDB vault whenever the Observatory opens.
  useEffect(() => { hydrateCustomDatasets(); }, [hydrateCustomDatasets]);

  // Preview audio must never outlive the modal.
  useEffect(() => () => ScratchpadSynth.stopPreview(), []);

  const searchQuery = useAppStore((s) => s.searchQuery);
  const setSearchQuery = useAppStore((s) => s.setSearchQuery);
  const setTrackDataType = useAppStore((s) => s.setTrackDataType);
  const activeTrack = useAppStore(
    (s) => (s.tracks || []).find((t) => t.id === s.selectedTrackId) || (s.tracks || [])[0]
  );
  const currentDataType = useAppStore((s) => s.currentDataType);
  const activeDataType = activeTrack?.dataType || currentDataType;
  const term = (searchQuery || '').toLowerCase().trim();
  const matchesTerm = (item) =>
    term === '' ||
    (item.title || '').toLowerCase().includes(term) ||
    (item.desc || '').toLowerCase().includes(term);
  const hasResults = DATASET_GROUPS.some((group) => group.items.some(matchesTerm));

  return (
    <div className="flex flex-col h-full min-h-0">
      <div
        className="flex items-center justify-between px-4 py-3 flex-shrink-0"
        style={{ borderBottom: '1px solid var(--border)' }}
      >
        <div className="flex items-center gap-4 min-w-0">
          <h2 className="text-base font-semibold" style={{ color: 'var(--text-main)' }}>
            🔭 Telemetry &amp; Observatory
          </h2>
        </div>
        <button
          type="button"
          className="text-sm px-2 py-1 rounded"
          style={{ border: '1px solid var(--border)', color: 'var(--text-main)' }}
          onClick={() => { ScratchpadSynth.stopPreview(); onClose(); }}
        >
          ✕ Close
        </button>
      </div>

      {(
        <div data-slot="observatory-catalog-view" className="flex flex-col flex-1 min-h-0 overflow-y-auto">
          <div className="relative px-4 pt-3 flex-shrink-0">
            <div className="flex items-center gap-2 mb-2">
              <input
                type="text"
                className="search-bar flex-1 min-w-0"
                style={{ paddingRight: '2rem' }}
                placeholder="🔍 Search datasets..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                className="absolute right-6 top-1/2 -translate-y-1/2 text-xs leading-none px-1"
                style={{ color: 'var(--text-main)', opacity: 0.7 }}
                onClick={() => setSearchQuery('')}
              >
                ✕
              </button>
            )}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
            {DATASET_GROUPS.map((group) => {
              const items = group.items.filter(matchesTerm);
              if (items.length === 0) return null;
              return (
                <div key={group.category}>
                  <div className="text-sm font-semibold uppercase tracking-wide mb-2" style={{ color: 'var(--text-main)', opacity: 0.7 }}>
                    {group.category}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {items.map((item) => {
                      const selected = activeDataType === item.id;
                      if (isStockTargetId(item.id)) {
                        const stock = loadStockDataset(item.id);
                        const prov = stock.provenance;
                        const metaLabel = { color: 'var(--text-main)', opacity: 0.7 };
                        return (
                          <div
                            key={item.id}
                            data-slot="observatory-stock-card"
                            data-dataset-id={item.id}
                            className="px-3 py-2 rounded space-y-1 text-xs font-mono"
                            style={{
                              border: `1px solid ${selected ? 'var(--accent)' : 'var(--border)'}`,
                              background: selected ? 'var(--accent-soft)' : 'transparent',
                              color: 'var(--text-main)'
                            }}
                          >
                            <div className="text-base font-semibold truncate font-sans">{item.title}</div>
                            <div><span style={metaLabel}>Observatory: </span>{prov.observatory}</div>
                            <div><span style={metaLabel}>Instrument: </span>{prov.instrument}</div>
                            <div><span style={metaLabel}>Date: </span>{prov.observationDate}</div>
                            <div className="break-all"><span style={metaLabel}>Archive URL: </span>{prov.archiveUrl}</div>
                            <div><span style={metaLabel}>Science Blurb: </span>{prov.scienceBlurb}</div>
                            <div className="flex flex-wrap gap-2 pt-1">
                              <button
                                type="button"
                                data-slot="observatory-load-track-btn"
                                className="px-2 py-1 rounded font-bold"
                                style={{ border: '1px solid var(--accent)', color: 'var(--accent)', background: 'var(--accent-soft)' }}
                                onClick={() => {
                                  if (!activeTrack) return;
                                  setTrackDataType(activeTrack.id, item.id);
                                  ScratchpadSynth.stopPreview();
                                  onClose();
                                }}
                              >
                                {activeTrack ? `[ Load to Track ${activeTrack.id} ]` : '[ Load to Active Track ]'}
                              </button>
                              <button
                                type="button"
                                data-slot="observatory-test-sanitizer-btn"
                                className="px-2 py-1 rounded font-bold"
                                style={{ border: '1px solid var(--border)', color: 'var(--text-main)' }}
                                onClick={() => testInSanitizer(item.id)}
                              >
                                [ 🧪 Test in Sanitizer ]
                              </button>
                            </div>
                          </div>
                        );
                      }
                      return (
                        <div
                          key={item.id}
                          className="px-3 py-2 rounded cursor-pointer"
                          style={{
                            border: `1px solid ${selected ? 'var(--accent)' : 'var(--border)'}`,
                            background: selected ? 'var(--accent-soft)' : 'transparent'
                          }}
                          onClick={() => activeTrack && setTrackDataType(activeTrack.id, item.id)}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="text-base font-semibold truncate" style={{ color: 'var(--text-main)' }}>
                              {item.title}
                            </div>
                            {group.category === CUSTOM_CATEGORY && (
                              <div className="flex items-center gap-1 flex-shrink-0">
                                <span
                                  className="text-[11px] font-mono font-bold px-1 rounded"
                                  style={{ border: '1px solid var(--accent)', color: 'var(--accent)' }}
                                >
                                  {(customDatasets || []).find((d) => d.id === item.id)?.points ?? 0} PTS
                                </span>
                                <button
                                  type="button"
                                  aria-label={`Delete ${item.title}`}
                                  title="Delete custom dataset"
                                  className="text-xs font-mono px-1 rounded"
                                  style={{ border: '1px solid var(--border)', color: 'var(--text-main)' }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    removeCustomDataset(item.id);
                                  }}
                                >
                                  [ ✕ ]
                                </button>
                              </div>
                            )}
                          </div>
                          <div className="text-sm leading-tight mt-0.5 line-clamp-2" style={{ color: 'var(--text-main)', opacity: 0.6 }}>
                            {item.desc}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {!hasResults && (
              <div
                className="flex flex-col items-center justify-center text-center gap-2 py-12"
                style={{ color: 'var(--text-main)' }}
              >
                <div className="text-3xl" style={{ opacity: 0.5 }}>🛰️</div>
                <div className="text-base font-semibold">Zero Results</div>
                <div className="text-sm" style={{ opacity: 0.6 }}>
                  No datasets match &quot;{searchQuery}&quot;.
                </div>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
}

export default ObservatoryModal;
