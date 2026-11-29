import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useAppStore, TRACK_PALETTE, TRACK_PALETTE_NAMES, MAX_TRACKS } from '../store/useAppStore';
import { DATASET_GROUPS } from './Library/DatasetLibrary.jsx';
import { TARGET_NAMES } from '../constants/moduleDspPhysics.js';
import { DatasetPickerPopover } from './Common/DatasetPickerPopover.jsx';
import { wheelSteppedValue } from './Common/SliderRow.jsx';
import { SectionHeader } from './Primitives/SectionHeader.jsx';
import { EXCITER_MODES, EXCITER_DISPLAY } from '../constants/moduleRegistry.js';

// Short uppercase badge label from a dataset id, e.g. 'pulsar-vela' -> 'PULSAR', 'exo-kepler' -> 'KEPLER'
const BADGE_OVERRIDES = { 'transient-kic': 'RED GIANT' };

const getDatasetLabel = (id, customDatasets = []) => {
  if (!id) return '';
  if (id.startsWith('custom_')) {
    const match = customDatasets.find((d) => d.id === id);
    return match?.title || match?.name || 'CUSTOM';
  }
  if (typeof BADGE_OVERRIDES !== 'undefined' && BADGE_OVERRIDES[id]) {
    return BADGE_OVERRIDES[id];
  }
  const parts = String(id).split('-');
  return (parts[0] === 'exo' && parts[1] ? parts[1] : parts[0]).toUpperCase();
};

// Check if a track name is a default/generated name (e.g., "Track 1", "Trk 2", or factory preset names like "01 PULSE CLOCK")
const isDefaultTrackName = (name) => {
  if (!name) return true;
  const trimmed = name.trim().toLowerCase();
  // Match "Track N", "Trk N" patterns
  if (/^track\s*\d+$/i.test(trimmed) || /^trk\s*\d+$/i.test(trimmed)) return true;
  // Match factory preset patterns like "01 PULSE CLOCK", "02 SUB GRAVITY" (two-digit number followed by uppercase name)
  if (/^\d{2}\s+[a-z\s]+$/i.test(trimmed)) return true;
  return false;
};

const getDatasetTitle = (id) => {
  if (TARGET_NAMES[id]) return TARGET_NAMES[id];
  for (const group of DATASET_GROUPS) {
    const found = group.items.find((i) => i.id === id);
    if (found) return found.title;
  }
  return id;
};

const getToneFallback = (toneIndex) => ({
  name: TRACK_PALETTE_NAMES[((toneIndex || 1) - 1) % TRACK_PALETTE.length],
  color: TRACK_PALETTE[((toneIndex || 1) - 1) % TRACK_PALETTE.length],
});

export default function TrackManager() {
  const tracks = useAppStore((state) => state.tracks) || [];
  const selectedTrackId = useAppStore((state) => state.selectedTrackId);
  const setSelectedTrackId = useAppStore((state) => state.setSelectedTrackId);
  const addTrack = useAppStore((state) => state.addTrack);
  const removeTrack = useAppStore((state) => state.removeTrack);
  const updateTrackMixer = useAppStore((state) => state.updateTrackMixer);
  const setTrackDataType = useAppStore((state) => state.setTrackDataType);
  const setTrackExciterMode = useAppStore((state) => state.setTrackExciterMode);
  const renameTrack = useAppStore((state) => state.renameTrack);
  const overwriteTrack = useAppStore((state) => state.overwriteTrack);
  const customDatasets = useAppStore((s) => s.customDatasets || []);

  // Dataset picker popover state. Rendered in a portal so the track list's
  // overflow-y-auto and Column 1's overflow-hidden cannot clip it.
  const [pickerState, setPickerState] = useState(null); // { trackId, rect, dataType }

  // "Clone To..." popover state (modeless micro-popover anchored to the clone button).
  const [cloneState, setCloneState] = useState(null); // { sourceId, rect }
  const clonePopoverRef = useRef(null);

  const handleClone = (sourceId, targetId) => {
    overwriteTrack(sourceId, targetId);
    setSelectedTrackId(targetId);
    setCloneState(null);
  };

  useEffect(() => {
    if (!cloneState) return undefined;
    const close = () => setCloneState(null);
    const onMouseDown = (e) => {
      if (clonePopoverRef.current && clonePopoverRef.current.contains(e.target)) return;
      // Let the trigger button handle its own toggle
      if (e.target.closest && e.target.closest('[data-clone-trigger]')) return;
      close();
    };
    const onKey = (e) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [cloneState]);

  // Inline track rename (double-click the name). Empty input reverts to the default label.
  const [editingId, setEditingId] = useState(null);
  const commitRename = (track, raw) => {
    if (editingId !== track.id) return; // already committed / cancelled
    setEditingId(null);
    const next = String(raw || '').trim().slice(0, 40) || `Track ${track.id}`;
    if (next !== track.name) renameTrack(track.id, next);
  };

  const startEditing = (track) => {
    setSelectedTrackId(track.id);
    setEditingId(track.id);
  };

  const formatPan = (val) => {
    if (val === 0) return 'C';
    return val < 0 ? `L${Math.abs(val)}` : `R${val}`;
  };

  const formatTilt = (val) => {
    if (val === 0) return '0%';
    return val > 0 ? `+${val}%` : `${val}%`;
  };

  return (
    <div data-slot="c1-track-manager" className="cyber-panel col-sources flex flex-col flex-1 min-h-0 p-4">
      {/* Module Header */}
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10 !border-b-white/10">
        <div className="flex items-center gap-2">
          <SectionHeader className="!border-b-0 !pb-0">
            Track Manager
          </SectionHeader>
          <span data-slot="c1-track-count" className="text-xs px-1.5 py-0.5 rounded bg-[var(--bg-color,#0d0f12)] text-[var(--text-muted,#94a3b8)] border border-[var(--border,#2d3748)]">
            {tracks.length}
          </span>
        </div>
        <button
          data-slot="c1-add-track-btn"
          onClick={addTrack}
          disabled={tracks.length >= MAX_TRACKS}
          className={`text-xs font-medium px-2 py-0.5 rounded bg-[var(--bg-color,#0d0f12)] border border-[var(--border,#2d3748)] transition-all flex items-center gap-1 ${
            tracks.length >= MAX_TRACKS
              ? 'opacity-50 cursor-not-allowed text-[var(--text-muted,#94a3b8)]'
              : 'hover:bg-[var(--accent,#00e5ff)]/20 text-[var(--accent,#00e5ff)] hover:border-[var(--accent,#00e5ff)]/50'
          }`}
          title={tracks.length >= MAX_TRACKS ? `Maximum of ${MAX_TRACKS} tracks reached` : "Add Track"}
        >
          <span>+</span> Add Track
        </button>
      </div>

      {/* Dynamic Scrollable Track List */}
      <div className="flex-1 min-h-0 overflow-y-auto space-y-1 pr-1">
        {tracks.map((track, index) => {
          const isSelected = track.id === selectedTrackId;
          const toneIndex = track.toneIndex || 1;
          const fallback = getToneFallback(toneIndex);
          const trackColor = track.color || fallback.color;
          const mixer = track.mixer || {
            volume: track.volume ?? 75,
            pan: track.pan ?? 0,
            mute: track.mute ?? false,
            solo: track.solo ?? false,
          };

          return (
            <div
              key={track.id}
              data-slot="c1-track-strip"
              data-track-id={track.id}
              onClick={() => setSelectedTrackId(track.id)}
              style={
                isSelected
                  ? {
                      borderLeftColor: trackColor,
                      borderLeftWidth: '4px',
                      borderColor: trackColor,
                      backgroundColor: `${trackColor}35`,
                      boxShadow: `inset 0 1px 0 rgba(255, 255, 255, 0.12), inset 0 -1px 0 rgba(0, 0, 0, 0.6), 0 0 16px ${trackColor}40`,
                    }
                  : undefined
              }
              className={`track-card p-1.5 rounded-lg border transition-all cursor-pointer flex flex-col gap-1 ${
                isSelected
                  ? ''
                  : 'border-[var(--border,#2d3748)] hover:brightness-125'
              }`}
            >
              {/* Top handle bar: safe target for cursor selection */}
              <div
                onClick={() => setSelectedTrackId(track.id)}
                className="-mx-2 -mt-2 h-3 flex items-center justify-center cursor-pointer group"
                title="Select track"
              >
                <span className="w-8 h-0.5 rounded-full bg-[var(--border,#2d3748)] opacity-60 group-hover:opacity-100 transition-opacity" />
              </div>

              {/* Row 1: Track Index, Track Label, Tone Chip, and Delete Action */}
              <div className="group flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-2 flex-1 min-w-0 pr-2">
                  <span
                    data-slot="c1-track-index"
                    className="text-[10px] font-mono font-semibold text-[var(--text-muted,#94a3b8)] tracking-wider shrink-0 whitespace-nowrap"
                  >
                    {`TRK ${index + 1}`}
                  </span>
                  <span
                    className="w-2 h-2 rounded-full flex-shrink-0 shrink-0"
                    style={{
                      backgroundColor: trackColor,
                      boxShadow: isSelected ? `0 0 8px ${trackColor}` : 'none',
                    }}
                  />
                  {editingId === track.id ? (
                    <input
                      autoFocus
                      type="text"
                      data-slot="c1-track-name-input"
                      defaultValue={isDefaultTrackName(track.name) ? getDatasetLabel(track.dataType, customDatasets) : track.name}
                      maxLength={40}
                      onClick={(e) => e.stopPropagation()}
                      onDoubleClick={(e) => e.stopPropagation()}
                      onFocus={(e) => e.target.select()}
                      onBlur={(e) => commitRename(track, e.target.value)}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === 'Enter') commitRename(track, e.currentTarget.value);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      className="text-sm font-bold tracking-tight min-w-0 w-full px-1 rounded bg-[var(--bg-color,#0d0f12)] text-[var(--text-main,#e2e8f0)] border border-[var(--accent,#00e5ff)]/50 outline-none"
                    />
                  ) : (
                    <div
                      data-slot="c1-track-title"
                      className="flex items-center min-w-0"
                      onClick={(e) => e.stopPropagation()}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        startEditing(track);
                      }}
                    >
                      <span
                        data-slot="c1-track-name"
                        className={`text-[10px] font-bold tracking-tight truncate block min-w-0 ${
                          isSelected
                            ? 'text-[var(--text-main)]'
                            : 'text-[var(--text-muted,#94a3b8)]'
                        }`}
                        title="Double-click to rename"
                      >
                        {isDefaultTrackName(track.name) ? getDatasetLabel(track.dataType, customDatasets) : track.name}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          startEditing(track);
                        }}
                        className="track-rename-btn ml-1.5 opacity-0 group-hover:opacity-100 hover:text-cyan-400 transition-opacity text-xs text-[var(--text-muted,#94a3b8)]"
                        title="Rename Track"
                      >
                        ✎
                      </button>
                    </div>
                  )}
                </div>

                <div className="ml-auto shrink-0 flex items-center gap-1.5">
                  <button
                    type="button"
                    data-dataset-trigger
                    data-slot="c1-dataset-trigger"
                    onClick={(e) => {
                      e.stopPropagation();
                      const rect = e.currentTarget.getBoundingClientRect();
                      setPickerState((prev) =>
                        prev?.trackId === track.id
                          ? null
                          : { trackId: track.id, rect, dataType: track.dataType }
                      );
                    }}
                    className="px-2 py-0.5 rounded text-[10px] font-mono font-bold tracking-wider uppercase transition-all flex items-center gap-1 shrink-0 max-w-[90px] truncate border border-[var(--border,#2d3748)] bg-[var(--bg-color,#0d0f12)] hover:border-[var(--accent,#00e5ff)]/50 text-[var(--text-muted,#94a3b8)] hover:text-[var(--text-main,#e2e8f0)]"
                    title={`Current: ${getDatasetTitle(track.dataType)} — Click to assign dataset`}
                  >
                    <span className="truncate max-w-[140px]">{getDatasetLabel(track.dataType, customDatasets)}</span>
                    <span className="text-xs opacity-70">▾</span>
                  </button>
                  <button
                    type="button"
                    data-slot="c1-track-clone-btn"
                    data-clone-trigger
                    onClick={(e) => {
                      e.stopPropagation();
                      const rect = e.currentTarget.getBoundingClientRect();
                      setCloneState((prev) =>
                        prev?.sourceId === track.id ? null : { sourceId: track.id, rect }
                      );
                    }}
                    className="text-[12px] text-[var(--text-muted,#94a3b8)] hover:text-[var(--accent,#00e5ff)] px-1 transition-colors leading-none"
                    title="Clone To..."
                  >
                    ⧉
                  </button>

                  <select
                    data-slot="c1-exciter-select"
                    aria-label="Exciter mode"
                    title="Exciter"
                    value={track.exciterMode || 'harmonic'}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => {
                      e.stopPropagation();
                      setTrackExciterMode(track.id, e.target.value);
                    }}
                    className="max-w-[76px] px-1 py-0.5 rounded text-[10px] font-mono font-bold tracking-wider uppercase bg-[var(--bg-color,#0d0f12)] border border-[var(--border,#2d3748)] text-[var(--text-muted,#94a3b8)] hover:text-[var(--text-main,#e2e8f0)]"
                  >
                    {EXCITER_MODES.map((mode) => (
                      <option key={mode} value={mode}>{EXCITER_DISPLAY[mode].badge}</option>
                    ))}
                  </select>
                  {tracks.length > 1 && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        removeTrack(track.id);
                      }}
                      data-slot="c1-track-remove-btn" className="text-lg text-[var(--text-muted,#94a3b8)] hover:text-red-400 px-1 transition-colors leading-none"
                      title="Remove Track"
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>


              {/* Row 2: Mixer Controls (M/S Buttons + VOL & FIELD Sliders) */}
              <div className="grid grid-cols-[auto_1fr] gap-2 items-center pt-0.5 border-t border-white/10">
                <div className="flex flex-col gap-0.5">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      updateTrackMixer(track.id, 'mute', !mixer.mute);
                    }}
                    className={`w-[22px] h-[22px] text-[11px] font-bold tracking-wider p-0 rounded-sm flex items-center justify-center transition-colors ${
                      mixer.mute
                        ? 'bg-amber-500/30 text-amber-300 border border-amber-500/60'
                        : 'bg-[var(--bg-color,#0d0f12)] text-[var(--text-muted,#94a3b8)] border border-white/10 hover:text-[var(--text-main,#e2e8f0)]'
                    }`}
                    data-slot="c1-mute-btn"
                    title="Mute"
                  >
                    M
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      updateTrackMixer(track.id, 'solo', !mixer.solo);
                    }}
                    style={
                      mixer.solo
                        ? {
                            backgroundColor: `${trackColor}30`,
                            color: trackColor,
                            borderColor: `${trackColor}80`,
                          }
                        : undefined
                    }
                    className={`w-[22px] h-[22px] text-[11px] font-bold tracking-wider p-0 rounded-sm flex items-center justify-center transition-colors ${
                      mixer.solo
                        ? 'border'
                        : 'bg-[var(--bg-color,#0d0f12)] text-[var(--text-muted,#94a3b8)] border border-white/10 hover:text-[var(--text-main,#e2e8f0)]'
                    }`}
                    data-slot="c1-solo-btn"
                    title="Solo"
                  >
                    S
                  </button>
                </div>

                <div className="flex flex-col gap-0.5 min-w-0">
                  <div className="flex items-center gap-0.5">
                    <span className="text-[9px] font-medium text-[var(--text-muted,#94a3b8)] w-7 shrink-0">
                      VOL
                    </span>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      data-slot="c1-vol-fader"
                      value={mixer.volume}
                      style={{ accentColor: trackColor, '--fader-accent': trackColor }}
                      onDoubleClick={() => {
                        setSelectedTrackId(track.id);
                        updateTrackMixer(track.id, 'volume', 80);
                      }}
                      onChange={(e) => {
                        setSelectedTrackId(track.id);
                        updateTrackMixer(track.id, 'volume', Number(e.target.value));
                      }}
                      className="mixer-fader w-full"
                    />
                    <span className="text-[9px] font-semibold text-[var(--text-muted,#94a3b8)] font-mono w-9 text-right shrink-0">
                      {mixer.volume}
                    </span>
                  </div>

                  <div className="flex items-center gap-0.5">
                    <span className="text-[9px] font-medium text-[var(--text-muted,#94a3b8)] w-7 shrink-0">
                      PAN
                    </span>
                    <input
                      type="range"
                      min="-50"
                      max="50"
                      data-slot="c1-pan-fader"
                      value={mixer.pan}
                      style={{ accentColor: trackColor, '--fader-accent': trackColor }}
                      onDoubleClick={() => {
                        setSelectedTrackId(track.id);
                        updateTrackMixer(track.id, 'pan', 0);
                      }}
                      onChange={(e) => {
                        setSelectedTrackId(track.id);
                        updateTrackMixer(track.id, 'pan', Number(e.target.value));
                      }}
                      className="mixer-fader w-full"
                    />
                    <span className="text-[9px] font-semibold text-[var(--text-muted,#94a3b8)] font-mono w-9 text-right shrink-0">
                      {formatPan(mixer.pan)}
                    </span>
                  </div>

                  <div className="flex items-center gap-0.5 mt-1 pt-1.5 border-t border-white/[0.06]">
                    <span className="text-[9px] font-medium text-[var(--text-muted,#94a3b8)] w-7 shrink-0">
                      TILT
                    </span>
                    <input
                      type="range"
                      min="-100"
                      max="100"
                      step="1"
                      data-slot="c1-tilt-fader"
                      value={mixer.tilt ?? 0}
                      style={{ accentColor: trackColor, '--fader-accent': trackColor }}
                      onDoubleClick={() => {
                        setSelectedTrackId(track.id);
                        updateTrackMixer(track.id, 'tilt', 0);
                      }}
                      onChange={(e) => {
                        setSelectedTrackId(track.id);
                        updateTrackMixer(track.id, 'tilt', Number(e.target.value));
                      }}
                      ref={(el) => {
                        if (!el || el.dataset.wheelBound) return;
                        el.dataset.wheelBound = '1';
                        el.addEventListener('wheel', (e) => {
                          e.preventDefault();
                          setSelectedTrackId(track.id);
                          const cur = useAppStore.getState().tracks.find((t) => t.id === track.id);
                          const curTilt = cur?.mixer?.tilt ?? 0;
                          const next = wheelSteppedValue({
                            value: curTilt,
                            min: -100,
                            max: 100,
                            step: 1,
                            deltaY: e.deltaY,
                            shiftKey: e.shiftKey,
                          });
                          if (next !== curTilt) updateTrackMixer(track.id, 'tilt', next);
                        }, { passive: false });
                      }}
                      className="mixer-fader fader-square-thumb w-full"
                    />
                    <span className="text-[9px] font-semibold text-[var(--text-muted,#94a3b8)] font-mono w-9 text-right shrink-0">
                      {formatTilt(mixer.tilt ?? 0)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {cloneState &&
        createPortal(
          <div
            ref={clonePopoverRef}
            data-slot="c1-clone-popover"
            style={{
              top: (() => {
                const POPOVER_H = 240;
                const GAP = 4;
                const MARGIN = 12;
                const belowTop = cloneState.rect.bottom + GAP;
                // If placing below would clip the viewport bottom, flip above the trigger
                if (belowTop + POPOVER_H > window.innerHeight - MARGIN) {
                  return Math.max(MARGIN, cloneState.rect.top - POPOVER_H - GAP);
                }
                return Math.max(MARGIN, belowTop);
              })(),
              left: Math.max(12, Math.min(window.innerWidth - 212, cloneState.rect.left)),
              color: 'var(--text-main)',
              background: 'var(--lab-surface, #161b26)',
              border: '1px solid var(--border)',
              boxShadow: '0 12px 28px -8px rgba(0,0,0,0.6), 0 0 1px var(--border)',
            }}
            className="fixed z-[9999] w-[200px] max-h-[240px] overflow-y-auto rounded-lg p-1.5 flex flex-col gap-1"
          >
            <div
              className="text-xs font-mono font-bold tracking-widest uppercase px-1 pb-1 border-b border-[var(--border)]"
              style={{ color: 'var(--accent)' }}
            >
              Clone To...
            </div>
            {tracks
              .filter((t) => t.id !== cloneState.sourceId)
              .map((t) => (
                <button
                  key={t.id}
                  type="button"
                  data-slot="c1-clone-target-btn"
                  data-target-id={t.id}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    console.log('[CLONE TRIGGER]', { sourceId: cloneState?.sourceId, targetId: t.id });
                    handleClone(cloneState.sourceId, t.id);
                  }}
                  className="text-left text-xs font-mono px-2 py-1 rounded truncate transition-colors text-[var(--text-muted,#94a3b8)] hover:text-[var(--accent,#00e5ff)] hover:bg-white/5"
                >
                  {`[ Track ${tracks.findIndex((x) => x.id === t.id) + 1}: ${!isDefaultTrackName(t.name) ? t.name + ' / ' : ''}${getDatasetLabel(t.dataType, customDatasets)} ]`}
                </button>
              ))}
          </div>,
          document.body
        )}

      <DatasetPickerPopover
        isOpen={!!pickerState}
        onClose={() => setPickerState(null)}
        onSelectDataset={(itemId) => {
          setTrackDataType(pickerState.trackId, itemId);
          setSelectedTrackId(pickerState.trackId);
        }}
        title={'ASSIGN DATASET // TRACK ' + (pickerState?.trackId || '')}
        selectedId={pickerState?.dataType || null}
        position={pickerState ? { top: pickerState.rect.bottom + 6, left: pickerState.rect.left } : { top: 0, left: 0 }}
      />
    </div>
  );
}

