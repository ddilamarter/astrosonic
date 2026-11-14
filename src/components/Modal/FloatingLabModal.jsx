import React, { useEffect, useRef, useState } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { ScratchpadSynth } from '../../dsp/scratchpad-synth.js';
import { ReverbLabView } from './ReverbLabView.jsx';
import { IngestLabView } from './IngestLabView.jsx';
import { ProvenanceLabView } from '../Lab/ProvenanceLabView.jsx';
import { ModulationLabView } from './ModulationLabView.jsx';
import { StagingBay } from '../archetypes/StagingBay/StagingBay.jsx';
import { useLiveVault } from '../archetypes/StagingBay/useLiveVault.js';
import {
  SculptDrawerView,
  PitchDrawerView,
  VelocityDrawerView,
  FilterDrawerView,
  OverdriveDrawerView,
  EqDrawerView,
  PanDrawerView,
  DensityDrawerView,
  DelayDrawerView
} from '../Deck/ModuleDrawerViews';
import { C2WindowPowerJewel } from './C2WindowPowerJewel.jsx';

const INGEST_VIEW_TABS = [
  { id: 'vault', label: '[ SANITIZER VAULT ]' },
  { id: 'legacy', label: '[ LEGACY INGEST LAB ]' }
];

function IngestLabFloatingView() {
  const closeFloatingLab = useAppStore((s) => s.closeFloatingLab);
  const payload = useAppStore((s) => s.floatingLabs?.INGEST?.payload || null);
  const [view, setView] = useState('vault');
  const vault = useLiveVault({ targetTrackId: payload?.targetTrackId ?? null });
  useEffect(() => () => ScratchpadSynth.stopPreview(), []);
  return (
    <div className="h-full min-h-0 flex flex-col">
      <div className="flex items-center gap-2 px-3 py-1.5 shrink-0 border-b border-[var(--border)]">
        {INGEST_VIEW_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            data-slot={`ingest-view-${t.id}`}
            aria-pressed={view === t.id}
            onClick={() => setView(t.id)}
            className="px-2 py-0.5 rounded text-[11px] font-mono font-bold cursor-pointer"
            style={{
              border: `1px solid ${view === t.id ? 'var(--accent)' : 'var(--border)'}`,
              color: view === t.id ? 'var(--accent)' : 'var(--text-main)',
              background: view === t.id ? 'var(--accent-soft)' : 'transparent'
            }}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="flex-1 min-h-0 overflow-hidden">
        {view === 'vault' ? (
          <StagingBay vault={vault} stockAssets={vault.stockAssets} />
        ) : (
          <div className="h-full overflow-y-auto">
            <IngestLabView onInducted={() => closeFloatingLab("INGEST")} payload={payload || {}} />
          </div>
        )}
      </div>
    </div>
  );
}

const MIN_W = 740;
const MIN_H = 500;
const TITLE_BAR_H = 36;

const LAB_REGISTRY = {
  REVERB: { title: 'Reverb Lab', icon: '🧪', View: ReverbLabView },
  INGEST: { title: 'Ingest Lab', icon: '🧪', View: IngestLabFloatingView },
  PROVENANCE: { title: 'Provenance Lab', icon: '🔭', View: ProvenanceLabView },
  OBSERVATORY: { title: 'OBSERVATORY', icon: '🔭', View: IngestLabFloatingView },
  MODULATION: { title: 'Amalgamation Lab', icon: '∿', View: ModulationLabView },
  // C2 module drawers (lifted 1:1 into independent windows). Order mirrors MODULE_KEYS (01-10).
  MOD_SCULPT: { title: '01 SCULPT', icon: '∿', View: SculptDrawerView, minW: 360, minH: 220 },
  MOD_PITCH: { title: '02 PITCH', icon: '∿', View: PitchDrawerView, minW: 560, minH: 260 },
  MOD_VELOCITY: { title: '03 VELOCITY', icon: '∿', View: VelocityDrawerView, minW: 360, minH: 220 },
  MOD_FILTER: { title: '05 FILTER', icon: '∿', View: FilterDrawerView, minW: 560, minH: 260 },
  MOD_OVERDRIVE: { title: '06 OVERDRIVE', icon: '∿', View: OverdriveDrawerView, minW: 560, minH: 260 },
  MOD_EQ: { title: '07 EQ', icon: '∿', View: EqDrawerView, minW: 360, minH: 220 },
  MOD_PAN: { title: '08 PAN', icon: '∿', View: PanDrawerView, minW: 560, minH: 260 },
  MOD_DENSITY: { title: '09 DENSITY', icon: '∿', View: DensityDrawerView, minW: 360, minH: 220 },
  MOD_DELAY: { title: '10 DELAY', icon: '∿', View: DelayDrawerView, minW: 560, minH: 260 }
};

// Edge / corner resize handles: dx/dy are the axes this handle moves (-1 = leading edge)
const HANDLES = [
  { id: 'n', dx: 0, dy: -1, style: { top: 0, left: 8, right: 8, height: 6, cursor: 'ns-resize' } },
  { id: 's', dx: 0, dy: 1, style: { bottom: 0, left: 8, right: 8, height: 6, cursor: 'ns-resize' } },
  { id: 'w', dx: -1, dy: 0, style: { left: 0, top: 8, bottom: 8, width: 6, cursor: 'ew-resize' } },
  { id: 'e', dx: 1, dy: 0, style: { right: 0, top: 8, bottom: 8, width: 6, cursor: 'ew-resize' } },
  { id: 'nw', dx: -1, dy: -1, style: { top: 0, left: 0, width: 12, height: 12, cursor: 'nwse-resize' } },
  { id: 'ne', dx: 1, dy: -1, style: { top: 0, right: 0, width: 12, height: 12, cursor: 'nesw-resize' } },
  { id: 'sw', dx: -1, dy: 1, style: { bottom: 0, left: 0, width: 12, height: 12, cursor: 'nesw-resize' } },
  { id: 'se', dx: 1, dy: 1, style: { bottom: 0, right: 0, width: 16, height: 16, cursor: 'nwse-resize' } },
];

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function LabWindow({ type, entry }) {
  const closeFloatingLabStore = useAppStore((s) => s.closeFloatingLab);
  const focusFloatingLab = useAppStore((s) => s.focusFloatingLab);
  const toggleMaximizeStore = useAppStore((s) => s.toggleMaximizeFloatingLab);
  const setFloatingLabRectStore = useAppStore((s) => s.setFloatingLabRect);
  const closeFloatingLab = () => closeFloatingLabStore(type);
  const toggleMaximize = () => toggleMaximizeStore(type);
  const setFloatingLabRect = (r) => setFloatingLabRectStore(type, r);

  const dragRef = useRef(null);

  const lab = LAB_REGISTRY[type];
  if (!lab) return null;
  const { rect, isMaximized } = entry;
  const View = lab.View;
  const minW = lab.minW ?? MIN_W;
  const minH = lab.minH ?? MIN_H;

  // ---- Dragging (title bar, native pointer capture) ----
  const onDragStart = (e) => {
    if (isMaximized || e.button !== 0) return;
    if (e.target.closest('button, [role="switch"]')) return; // chrome buttons and window power jewel keep their own clicks
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { px: e.clientX, py: e.clientY, x: rect.x, y: rect.y };
  };
  const onDragMove = (e) => {
    const d = dragRef.current;
    if (!d) return;
    const x = clamp(d.x + (e.clientX - d.px), 0, Math.max(0, window.innerWidth - rect.w));
    const y = clamp(d.y + (e.clientY - d.py), 0, Math.max(0, window.innerHeight - TITLE_BAR_H));
    setFloatingLabRect({ x, y });
  };
  const onDragEnd = (e) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  // ---- Resizing (edge / corner handles) ----
  const onResizeStart = (h) => (e) => {
    if (isMaximized || e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { resize: h, px: e.clientX, py: e.clientY, ...rect };
  };
  const onResizeMove = (e) => {
    const d = dragRef.current;
    if (!d || !d.resize) return;
    const { dx, dy } = d.resize;
    const ddx = e.clientX - d.px;
    const ddy = e.clientY - d.py;
    let { x, y, w, h } = d;
    if (dx === 1) w = clamp(d.w + ddx, minW, Math.max(minW, window.innerWidth - d.x));
    if (dx === -1) {
      w = clamp(d.w - ddx, minW, Math.max(minW, d.x + d.w));
      x = d.x + d.w - w;
    }
    if (dy === 1) h = clamp(d.h + ddy, minH, Math.max(minH, window.innerHeight - d.y));
    if (dy === -1) {
      h = clamp(d.h - ddy, minH, Math.max(minH, d.y + d.h));
      y = d.y + d.h - h;
    }
    setFloatingLabRect({ x, y, w, h });
  };
  const onResizeEnd = (e) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const chromeBtn = 'px-2 h-6 rounded border border-[var(--border)] text-[13px] font-mono text-[var(--text-main)] hover:bg-[var(--accent-soft)] cursor-pointer';

  const panelStyle = isMaximized
    ? { left: 8, top: 8, width: 'calc(100vw - 16px)', height: 'calc(100vh - 16px)' }
    : {
        left: rect.x,
        top: rect.y,
        width: Math.min(rect.w, window.innerWidth),
        height: Math.min(rect.h, window.innerHeight),
      };

  return (
      <div
        className="pointer-events-auto absolute flex flex-col rounded-lg overflow-hidden"
        data-lab-type={type}
        onPointerDownCapture={() => focusFloatingLab(type)}
        style={{
          ...panelStyle,
          zIndex: entry.zIndex,
          minWidth: minW,
          minHeight: minH,
          color: 'var(--text-main)',
          background: 'var(--lab-surface, #161b26)',
          border: '1px solid var(--border)',
          boxShadow: '0 20px 40px -10px rgba(0,0,0,0.6), 0 0 1px var(--border)',
        }}
        role="dialog"
        aria-label={lab.title}
      >
        {/* Draggable title bar */}
        <div
          className="flex items-center gap-2 px-3 shrink-0 border-b border-[var(--border)] rounded-t-lg select-none"
          style={{ background: 'var(--lab-chrome, #262626)', color: 'var(--text-main)', height: TITLE_BAR_H, cursor: isMaximized ? 'default' : 'move', touchAction: 'none' }}
          onPointerDown={onDragStart}
          onPointerMove={onDragMove}
          onPointerUp={onDragEnd}
          onPointerCancel={onDragEnd}
          onDoubleClick={(e) => { if (!e.target.closest('button, [role="switch"]')) toggleMaximize(); }}
        >
          <span className="text-sm font-mono font-bold tracking-wider">{lab.icon} {lab.title.toUpperCase()}</span>
          <div className="ml-auto flex items-center gap-1.5">
            <button type="button" className={chromeBtn} title={isMaximized ? 'Restore' : 'Maximize'} aria-label="Maximize or restore lab" onClick={toggleMaximize}>[ ⛶ ]</button>
            <C2WindowPowerJewel labType={type} />
            <button type="button" className={chromeBtn} title="Close" aria-label="Close lab" onClick={closeFloatingLab}>[ ✕ ]</button>
          </div>
        </div>

        {/* Lab body */}
        <div className="flex-1 min-h-0 overflow-hidden rounded-b-lg">
          {type.startsWith('MOD_') ? (
            <div className="p-4 flex flex-col gap-3 overflow-y-auto h-full">
              <View />
            </div>
          ) : (
            <View />
          )}
        </div>

        {/* Resize handles (edges + corners) */}
        {!isMaximized && HANDLES.map((h) => (
          <div
            key={h.id}
            aria-hidden="true"
            style={{ position: 'absolute', touchAction: 'none', zIndex: 5, ...h.style }}
            onPointerDown={onResizeStart(h)}
            onPointerMove={onResizeMove}
            onPointerUp={onResizeEnd}
            onPointerCancel={onResizeEnd}
          >
            {h.id === 'se' && (
              <span className="absolute right-0.5 bottom-0 text-xs leading-none text-[var(--text-muted,#94a3b8)] pointer-events-none">◢</span>
            )}
          </div>
        ))}
      </div>
  );
}

export function FloatingLabModal() {
  const floatingLabs = useAppStore((s) => s.floatingLabs);
  const closeFloatingLab = useAppStore((s) => s.closeFloatingLab);

  const openTypes = Object.keys(floatingLabs).filter((t) => floatingLabs[t]?.open && LAB_REGISTRY[t]);
  const anyOpen = openTypes.length > 0;

  // Global Escape closes only the top-most (highest zIndex) open lab.
  useEffect(() => {
    if (!anyOpen) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      const labs = useAppStore.getState().floatingLabs;
      let top = null;
      Object.keys(labs).forEach((t) => {
        if (labs[t].open && (top === null || labs[t].zIndex >= labs[top].zIndex)) top = t;
      });
      if (top) closeFloatingLab(top);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [anyOpen, closeFloatingLab]);

  if (!anyOpen) return null;

  return (
    <div className="fixed inset-0 pointer-events-none z-50">
      {openTypes.map((type) => (
        <LabWindow key={type} type={type} entry={floatingLabs[type]} />
      ))}
    </div>
  );
}

export default FloatingLabModal;

