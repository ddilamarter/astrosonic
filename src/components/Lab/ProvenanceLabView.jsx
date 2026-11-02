import React, { useState } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { getDatasetProvenance, getProvenanceForDataset } from '../../constants/datasetProvenance.js';
import { Tooltip } from '../Common/Tooltip.jsx';
import { downloadManifest } from '../../export/manifest-export.js';

const sectionCls = 'rounded border border-[var(--border)] bg-[var(--bg-color,#0d0f12)]/40 p-2.5 flex flex-col gap-1.5 min-w-0';
const labelCls = 'text-xs font-mono font-bold tracking-wider text-[var(--text-muted,#94a3b8)]';
const btnCls = 'px-3 h-8 rounded border border-[var(--border)] text-[13px] font-mono font-bold text-[var(--text-main)] hover:bg-white/10 cursor-pointer';

const FIELDS = [
  ['OBJECT', 'object'],
  ['MISSION', 'mission'],
  ['INSTRUMENT', 'instrument'],
  ['ARCHIVE', 'archive']
];

export function ProvenanceLabView() {
  const tracks = useAppStore((s) => s.tracks) || [];
  const customDatasets = useAppStore((s) => s.customDatasets) || [];
  const updateCustomDatasetSizzle = useAppStore((s) => s.updateCustomDatasetSizzle);
  const [editingId, setEditingId] = useState(null);
  const [draftSizzle, setDraftSizzle] = useState('');

  return (
    <div data-slot="lab-provenance" className="h-full overflow-y-auto p-3 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className={labelCls}>PROVENANCE // {tracks.length} TRACK{tracks.length === 1 ? '' : 'S'}</span>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-slot="lab-provenance-export"
            className={`${btnCls} shrink-0`}
            onClick={() => downloadManifest(useAppStore.getState())}
          >
            [ Download Manifest (.md) ]
          </button>
          <Tooltip
            tip={
              <>
                <strong>What is an .MD file?</strong>
                <br />
                Markdown (.md) is a universal plain-text format that opens in any text editor and formats on GitHub and Notion. It acts as your official scientific certificate of authenticity, complete with liner notes and DSP recall values for your YouTube descriptions, Spotify metadata, and press kits.
              </>
            }
          />
        </div>
      </div>

      {tracks.map((t) => {
        const prov = getDatasetProvenance(t.dataType, customDatasets);
        const lineage = getProvenanceForDataset(t.dataType, customDatasets);
        const editing = lineage.isCustom && editingId === t.id;
        return (
          <div key={t.id} data-slot="lab-provenance-card" data-track-id={t.id} className={sectionCls}>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: t.color }} />
              <span className="text-sm font-semibold truncate">{t.name || `Track ${t.id}`}</span>
              <span className="ml-auto text-xs font-mono text-[var(--text-muted,#94a3b8)]">{t.dataType}</span>
            </div>
            {FIELDS.map(([label, key]) => (
              <div key={key} className="grid grid-cols-[90px_1fr] gap-2 text-[13px]">
                <span className={labelCls}>{label}</span>
                <span className="break-words">{prov[key]}</span>
              </div>
            ))}
            <div className="flex items-center gap-2">
              <span className={labelCls}>CELESTIAL LINEAGE</span>
              {lineage.isCustom && !editing && (
                <button
                  type="button"
                  data-slot="lab-provenance-edit-story"
                  className="text-xs font-mono font-bold text-[var(--accent)] hover:underline cursor-pointer"
                  onClick={() => {
                    setDraftSizzle(lineage.sizzle || '');
                    setEditingId(t.id);
                  }}
                >
                  [ ✎ Edit Story ]
                </button>
              )}
            </div>
            {editing ? (
              <div data-slot="lab-provenance-sizzle-editor" className="flex flex-col gap-1.5">
                <textarea
                  rows={6}
                  value={draftSizzle}
                  aria-label="Custom dataset story"
                  className="w-full px-2 py-1 rounded text-sm font-mono bg-transparent border border-[var(--border)] text-[var(--text-main)]"
                  placeholder="Describe what this data measures, telescope/observatory name, observation dates, and any striking cosmic facts..."
                  onChange={(e) => setDraftSizzle(e.target.value)}
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-slot="lab-provenance-save-story"
                    className={btnCls}
                    onClick={() => {
                      updateCustomDatasetSizzle(lineage.customId, draftSizzle.trim());
                      setEditingId(null);
                    }}
                  >
                    [ Save Story ]
                  </button>
                  <button
                    type="button"
                    data-slot="lab-provenance-cancel-story"
                    className={btnCls}
                    onClick={() => setEditingId(null)}
                  >
                    [ Cancel ]
                  </button>
                </div>
              </div>
            ) : (
              <div
                data-slot="lab-provenance-sizzle"
                className="border-l-2 border-[var(--track-accent)] bg-[var(--accent-soft)] p-2.5 rounded text-sm leading-relaxed text-[var(--text-dim)]"
                style={{ '--track-accent': t.color }}
              >
                {lineage.sizzle}
              </div>
            )}
            {prov.url && (
              <div className="grid grid-cols-[90px_1fr] gap-2 text-[13px]">
                <span className={labelCls}>SOURCE</span>
                <a href={prov.url} target="_blank" rel="noreferrer" className="break-all text-[var(--accent)] underline">
                  {prov.url}
                </a>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default ProvenanceLabView;
