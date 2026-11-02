import React, { useEffect, useMemo } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { STATIC_DATASET_GROUPS } from '../Library/DatasetLibrary.jsx';
import { combineDatasetGroups, CUSTOM_CATEGORY } from '../../constants/datasetCatalog.js';
import { ScratchpadSynth } from '../../dsp/scratchpad-synth.js';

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

  // Re-sync with the IndexedDB vault whenever the Observatory opens.
  useEffect(() => { hydrateCustomDatasets(); }, [hydrateCustomDatasets]);

  const openFloatingLab = useAppStore((s) => s.openFloatingLab);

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
          <button
            onClick={() => {
              onClose();
              openFloatingLab('INGEST');
            }}
            className="px-3 py-1.5 rounded text-sm font-semibold border border-space-border text-space-accent bg-space-accent/10 hover:bg-space-accent/20 transition-colors flex items-center gap-1"
          >
            <span>🧪</span>
            <span>Launch Ingest Lab ↗</span>
          </button>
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

      <div className="relative px-4 pt-3 flex-shrink-0">
        <input
          type="text"
          className="search-bar w-full min-w-0"
          style={{ paddingRight: '2rem' }}
          placeholder="🔍 Search datasets..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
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
  );
}

export default ObservatoryModal;
