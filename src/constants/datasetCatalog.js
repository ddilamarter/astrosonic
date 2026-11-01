import { useMemo } from 'react';
import { useAppStore } from '../store/useAppStore.js';

export const CUSTOM_CATEGORY = 'Custom Ingests';

const EMPTY = Object.freeze([]);

/**
 * Appends a 'Custom Ingests' group to the static catalog when inducted datasets exist.
 * Pure: never mutates its inputs.
 */
export function combineDatasetGroups(staticGroups, customDatasets) {
  const base = Array.isArray(staticGroups) ? staticGroups : [];
  if (!Array.isArray(customDatasets) || customDatasets.length === 0) return base;
  return [
    ...base,
    {
      category: CUSTOM_CATEGORY,
      items: customDatasets.map((d) => ({
        id: d.id,
        title: d.title || d.id,
        desc: d.desc || ''
      }))
    }
  ];
}

/** Looks an id up across a (combined) catalog; returns the item or null. */
export function findDatasetItem(groups, id) {
  for (const group of groups || []) {
    const found = group.items.find((i) => i.id === id);
    if (found) return found;
  }
  return null;
}

/**
 * Unified, reactive catalog selector: static groups + inducted custom datasets.
 * Re-renders the consumer whenever `customDatasets` in the store changes.
 */
export function useDatasetCatalog(staticGroups) {
  const customDatasets = useAppStore((s) => s.customDatasets) || EMPTY;
  return useMemo(() => combineDatasetGroups(staticGroups, customDatasets), [staticGroups, customDatasets]);
}
