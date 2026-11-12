import React, { useEffect, useMemo, useState } from 'react';
import { BAR_SEC, analyzeColumn } from './sanitizerDsp.js';
import { btn, btnActive } from './benchUi.jsx';

const mono = { fontFamily: 'monospace' };
const heading = { ...mono, fontSize: 11, fontWeight: 'bold', color: '#94a3b8', marginBottom: 8 };
const actionBtn = { ...btn, flex: 1, padding: '6px 8px', fontSize: 11 };

function fmt(n) {
  if (!Number.isFinite(n)) return '—';
  return Math.abs(n) >= 1000 || (Math.abs(n) < 0.01 && n !== 0) ? n.toExponential(2) : String(Math.round(n * 1000) / 1000);
}

function telemetry(asset) {
  const p = asset.params || {};
  const names = Object.keys(asset.columns || {});
  const col = (asset.columns && (asset.columns[p.column || asset.column] || asset.columns[names[0]])) || [];
  const info = analyzeColumn(col);
  const hasValues = info.count - info.nulls > 0;
  return {
    samples: info.count,
    nulls: info.nulls,
    range: hasValues ? `${fmt(info.min)} → ${fmt(info.max)}` : '—',
    pitch: p.floorHz && p.ceilHz ? `${p.octave || 'MID'} · ${p.floorHz}–${p.ceilHz} Hz` : '—',
    duration: p.bars ? `${p.bars} bars (${fmt(p.bars * BAR_SEC)} s)` : '—'
  };
}

function Row({ label, value, slot }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
      <span style={{ color: '#94a3b8' }}>{label}</span>
      <span data-slot={slot} style={{ color: '#cbd5e1', textAlign: 'right' }}>
        {value}
      </span>
    </div>
  );
}

const shell = {
  width: 270,
  background: 'var(--panel-bg, #0b1220)',
  border: '1px solid var(--border, #374151)',
  borderRadius: 4,
  padding: 12,
  flexShrink: 0,
  overflowY: 'auto'
};

function ActionDeck({ asset, title, editable, auditioning, onAudition, onEdit, onDelete }) {
  const lock = { opacity: editable ? 1 : 0.4, cursor: editable ? 'pointer' : 'not-allowed' };
  const confirmDelete = () => {
    if (window.confirm(`Delete "${title}" from USER VAULT? This cannot be undone.`)) onDelete(asset.id);
  };
  return (
    <div data-slot="inspector-actions" style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 14 }}>
      <div style={{ display: 'flex', gap: 6 }}>
        <button
          type="button"
          data-slot="btn-audition"
          onClick={() => onAudition(asset)}
          style={{
            ...actionBtn,
            background: auditioning ? '#ef4444' : '#00e5ff',
            color: '#06080d',
            fontWeight: 'bold',
            border: '2px outset #7df3ff',
            borderColor: auditioning ? '#fca5a5' : '#7df3ff',
            borderStyle: 'outset',
            boxShadow: auditioning ? '0 0 8px rgba(239, 68, 68, 0.45)' : '0 0 8px rgba(0, 229, 255, 0.45)'
          }}
        >
          {auditioning ? '[ ◼ STOP ]' : '[ ▶ PLAY ]'}
        </button>
        <button type="button" data-slot="btn-edit-prep" disabled={!editable} title={editable ? 'Open in Sanitizer bench' : 'Factory assets are read-only'} onClick={() => onEdit(asset.id)} style={{ ...actionBtn, ...lock }}>
          [ ⚙ EDIT PREP ]
        </button>
      </div>
      <button
        type="button"
        data-slot="btn-delete"
        disabled={!editable}
        onClick={confirmDelete}
        style={{ ...btn, padding: '4px 8px', fontSize: 10, color: editable ? '#b45f5f' : '#94a3b8', borderColor: editable ? '#7f3a3a' : 'var(--border, #374151)', background: 'transparent', opacity: editable ? 1 : 0.4, cursor: editable ? 'pointer' : 'not-allowed' }}
      >
        [ ✕ Delete Asset ]
      </button>
    </div>
  );
}

// Domain-agnostic provenance grid: any vessel injects { label, value } pairs via asset.metaFields.
function MetaGrid({ fields }) {
  if (!Array.isArray(fields) || fields.length === 0) return null;
  return (
    <div style={{ marginBottom: 14 }}>
      <h4 style={heading}>PROVENANCE</h4>
      <div
        data-slot="inspector-meta-grid"
        style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '4px 10px', fontSize: 10, ...mono, padding: 8, border: '1px solid var(--border, #374151)', borderRadius: 3, background: '#05080f' }}
      >
        {fields.map((f, i) => (
          <React.Fragment key={`${f.label}-${i}`}>
            <span data-slot="meta-label" style={{ color: '#94a3b8' }}>{f.label}</span>
            <span data-slot="meta-value" style={{ color: '#cbd5e1', textAlign: 'right', wordBreak: 'break-word' }}>{String(f.value)}</span>
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

function Telemetry({ stats, origin }) {
  return (
    <div>
      <h4 style={heading}>DATASET TELEMETRY</h4>
      <div data-slot="inspector-telemetry" style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 10, ...mono }}>
        <Row label="Sample Count" value={stats.samples} slot="tel-samples" />
        <Row label="Null Count" value={stats.nulls} slot="tel-nulls" />
        <Row label="Detected Range" value={stats.range} slot="tel-range" />
        <Row label="Pitch Register" value={stats.pitch} slot="tel-pitch" />
        <Row label="Duration" value={stats.duration} slot="tel-duration" />
        <Row label="Origin" value={origin} slot="tel-origin" />
      </div>
    </div>
  );
}

export function InspectorDeck({ asset, editable, auditioning, onAudition, onEdit, onRename, onDelete, onNotes, onLoad, onCloneToSanitizer }) {
  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [notes, setNotes] = useState('');
  const [saved, setSaved] = useState(false);
  const id = asset ? asset.id : null;

  const saveNotes = () => {
    onNotes(asset.id, notes);
    setSaved(true);
    setTimeout(() => setSaved(false), 1200);
  };

  useEffect(() => {
    setRenaming(false);
    setSaved(false);
    setNotes(asset ? asset.description || '' : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const stats = useMemo(() => (asset ? telemetry(asset) : null), [asset]);

  if (!asset) {
    return (
      <div data-slot="inspector-deck" style={shell}>
        <h3 style={{ ...heading, color: 'var(--accent, #22d3ee)' }}>INSPECTOR DECK</h3>
        <p style={{ ...mono, fontSize: 10, color: '#94a3b8' }}>Select an asset row to inspect.</p>
      </div>
    );
  }

  const title = asset.displayName || asset.name;
  const isUser = asset.source === 'User CSV';

  const commitRename = () => {
    const name = renameValue.trim();
    if (name && name !== title) onRename(asset.id, name);
    setRenaming(false);
  };

  return (
    <div data-slot="inspector-deck" style={shell}>
      <div style={{ marginBottom: 12, paddingBottom: 8, borderBottom: '1px solid var(--border, #374151)' }}>
        {renaming ? (
          <input
            data-slot="rename-input"
            autoFocus
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitRename();
              if (e.key === 'Escape') setRenaming(false);
            }}
            style={{ width: '100%', boxSizing: 'border-box', background: '#05080f', color: 'inherit', border: '1px solid var(--accent, #22d3ee)', ...mono, fontSize: 12, padding: 3 }}
          />
        ) : (
          <h3 data-slot="inspector-title" style={{ ...mono, fontSize: 13, fontWeight: 'bold', color: 'var(--accent, #22d3ee)', margin: 0, wordBreak: 'break-word' }}>
            {title}
          </h3>
        )}
        <div>
          <button
            type="button"
            data-slot="btn-rename"
            disabled={!editable || renaming}
            onClick={() => {
              setRenameValue(title);
              setRenaming(true);
            }}
            style={{ ...mono, background: 'transparent', border: 'none', padding: '4px 0 0', fontSize: 10, color: '#94a3b8', cursor: editable && !renaming ? 'pointer' : 'not-allowed', opacity: editable && !renaming ? 1 : 0.4 }}
          >
            [ ✎ Rename Asset ]
          </button>
        </div>
        <span
          data-slot="inspector-origin-badge"
          style={{ ...mono, display: 'inline-block', marginTop: 6, fontSize: 9, color: isUser ? '#f59e0b' : '#94a3b8', border: `1px solid ${isUser ? '#f59e0b' : 'var(--border, #374151)'}`, borderRadius: 3, padding: '1px 6px' }}
        >
          {isUser ? 'User CSV' : `Source: ${asset.source}`}
        </span>
      </div>

      <ActionDeck
        asset={asset}
        title={title}
        editable={editable}
        auditioning={auditioning}
        onAudition={onAudition}
        onEdit={onEdit}
        onDelete={onDelete}
      />

      <MetaGrid fields={asset.metaFields} />

      {editable ? (
        <div style={{ marginBottom: 14 }}>
          <h4 style={heading}>NOTES &amp; ORIGIN</h4>
          <textarea
            data-slot="asset-notes"
            value={notes}
            placeholder="Add custom notes, flare timings, or instrument intent..."
            onChange={(e) => setNotes(e.target.value)}
            rows={5}
            style={{ ...mono, width: '100%', boxSizing: 'border-box', resize: 'vertical', background: '#05080f', color: '#cbd5e1', border: '1px solid var(--border, #374151)', outline: 'none', fontSize: 11, padding: 6, borderRadius: 3 }}
          />
          <button
            type="button"
            data-slot="btn-save-description"
            onClick={saveNotes}
            style={{ ...btnActive, width: '100%', marginTop: 6, padding: '5px 8px', fontSize: 11, background: 'transparent' }}
          >
            {saved ? 'Saved!' : '[ ✓ SAVE DESCRIPTION ]'}
          </button>
        </div>
      ) : (
        <div style={{ marginBottom: 14 }}>
          <h4 style={heading}>MISSION &amp; SONIC NOTES</h4>
          <p data-slot="asset-mission-notes" style={{ ...mono, margin: 0, fontSize: 11, lineHeight: 1.5, color: '#cbd5e1' }}>
            {asset.description || 'Curated factory telemetry stream.'}
          </p>
        </div>
      )}

      <Telemetry stats={stats} origin={editable ? asset.source : 'Factory ROM'} />

      {onLoad && (
        <button type="button" data-slot="btn-load-selected-dataset" style={{ ...btnActive, width: '100%', marginTop: 12 }} onClick={() => onLoad(asset)}>
          [ LOAD TO TRACK ]
        </button>
      )}

      {asset.isFactory && onCloneToSanitizer && (
        <button
          type="button"
          data-slot="btn-clone-to-sanitizer"
          title="Create an editable copy in the Sanitizer (FACTORY ROM stays read-only)"
          style={{ ...btn, width: '100%', marginTop: 6, padding: '5px 8px', fontSize: 11 }}
          onClick={() => onCloneToSanitizer(asset)}
        >
          [ CLONE TO SANITIZER ]
        </button>
      )}
    </div>
  );
}

export default InspectorDeck;
