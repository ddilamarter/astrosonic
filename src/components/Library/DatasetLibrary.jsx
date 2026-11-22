import React from 'react';
import { STOCK_TARGETS, STOCK_TARGETS_BY_CATEGORY, loadStockDataset } from '../../data/telemetryLoader.js';
import { useAppStore } from '../../store/useAppStore.js';
import { combineDatasetGroups, useDatasetCatalog } from '../../constants/datasetCatalog.js';
import { LabLauncher } from '../Primitives/LabLauncher.jsx';
import { SectionHeader } from '../Primitives/SectionHeader.jsx';

// Immutable built-in catalog. Always combine with customDatasets via combineDatasetGroups().
export const STATIC_DATASET_GROUPS = STOCK_TARGETS_BY_CATEGORY.map((cat) => ({
  category: cat.label,
  items: cat.targets.map((t) => ({
    id: t.id,
    title: t.name,
    desc: (loadStockDataset(t.id)?.provenance.observatory || '')
  }))
}));

// Live catalog (static + 'Custom Ingests'), kept in sync in place with the store so legacy
// consumers that map DATASET_GROUPS at render time (the Track Manager dataset popover) see
// inducted datasets without modification. New code should prefer useDatasetCatalog(STATIC_DATASET_GROUPS).
export const DATASET_GROUPS = [...STATIC_DATASET_GROUPS];

const syncLiveCatalog = (customDatasets) => {
  const next = combineDatasetGroups(STATIC_DATASET_GROUPS, customDatasets);
  DATASET_GROUPS.length = 0;
  DATASET_GROUPS.push(...next);
};
syncLiveCatalog(useAppStore.getState().customDatasets);
useAppStore.subscribe((state, prev) => {
  if (state.customDatasets !== prev.customDatasets) syncLiveCatalog(state.customDatasets);
});

export function DatasetLibrary() {
  const catalog = useDatasetCatalog(STATIC_DATASET_GROUPS);
  const currentDataType = useAppStore((s) => s.currentDataType);
  const setTrackDataType = useAppStore((s) => s.setTrackDataType);
  const activeTrack = useAppStore(
    (s) => (s.tracks || []).find((t) => t.id === s.selectedTrackId) || (s.tracks || [])[0]
  );
  const activeDataType = activeTrack?.dataType || currentDataType;
  const toggleFloatingLab = useAppStore((s) => s.toggleFloatingLab);

  const activeItem = catalog.flatMap((g) => g.items).find((i) => i.id === activeDataType);
  const stockDatasets = STOCK_TARGETS;

  return (
    <div data-slot="c1-observatory" className="cyber-panel col-sources w-full min-w-0 flex flex-col overflow-hidden flex-shrink-0 p-4">
      {/* Header */}
      <div className="w-full min-w-0 flex items-center justify-between mb-3 pb-3 border-b border-space-border">
        <SectionHeader as="h3" className="truncate">Telemetry &amp; Observatory</SectionHeader>
        <span data-slot="c1-dataset-count" className="text-xs px-2 py-1 rounded bg-space-accent/10 text-space-accent font-medium">
          {`${stockDatasets.length} Sets`}
        </span>
      </div>

      {/* Active dataset readout */}
      <div className="w-full min-w-0 mb-3 leading-[1.4]">
        <div className="text-xs text-space-muted uppercase tracking-wide leading-[1.4]">Active Dataset</div>
        <div data-slot="c1-active-dataset" className="text-sm font-semibold text-space-text truncate leading-[1.4] mt-1.5">
          {activeItem?.title || activeDataType || 'None'}
        </div>
        {activeItem && (
          <div className="text-xs text-space-muted leading-[1.4] mt-1.5 line-clamp-2">
            {activeItem.desc}
          </div>
        )}
      </div>

      <div data-slot="c1-observatory-launcher" className="grid grid-cols-2 gap-2 mt-3 pt-2 border-t border-[var(--border)]">
        <LabLauncher className="w-full col-span-2" icon="telescope" labId="OBSERVATORY" label="OBSERVATORY" tone="cyan" />
      </div>
    </div>
  );
}

