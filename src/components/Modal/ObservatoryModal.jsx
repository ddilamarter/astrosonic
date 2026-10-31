import React from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { DATASET_GROUPS } from '../Library/DatasetLibrary.jsx';

export function ObservatoryModal({ onClose }) {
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
    item.title.toLowerCase().includes(term) ||
    item.desc.toLowerCase().includes(term);
  const hasResults = DATASET_GROUPS.some((group) => group.items.some(matchesTerm));

  return (
    <div className="flex flex-col h-[80vh] min-h-[520px]">
      <div
        className="flex items-center justify-between px-4 py-3 flex-shrink-0"
        style={{ borderBottom: '1px solid var(--border)' }}
      >
        <h2 className="text-sm font-semibold" style={{ color: 'var(--text-main)' }}>
          🔭 Telemetry &amp; Observatory
        </h2>
        <button
          type="button"
          className="text-xs px-2 py-1 rounded"
          style={{ border: '1px solid var(--border)', color: 'var(--text-main)' }}
          onClick={onClose}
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
              <div className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: 'var(--text-main)', opacity: 0.7 }}>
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
                        background: selected ? 'rgba(0,229,255,0.08)' : 'transparent'
                      }}
                      onClick={() => activeTrack && setTrackDataType(activeTrack.id, item.id)}
                    >
                      <div className="text-sm font-semibold truncate" style={{ color: 'var(--text-main)' }}>
                        {item.title}
                      </div>
                      <div className="text-xs leading-tight mt-0.5 line-clamp-2" style={{ color: 'var(--text-main)', opacity: 0.6 }}>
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
            <div className="text-sm font-semibold">Zero Results</div>
            <div className="text-xs" style={{ opacity: 0.6 }}>
              No datasets match &quot;{searchQuery}&quot;.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default ObservatoryModal;
