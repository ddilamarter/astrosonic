import React, { useEffect, useRef } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { ScratchpadSynth } from '../../dsp/scratchpad-synth.js';
import { ReverbLabView } from './ReverbLabView.jsx';
import { IngestLabView } from './IngestLabView.jsx';
import { ProvenanceLabView } from '../Lab/ProvenanceLabView.jsx';
import { ObservatoryModal } from './ObservatoryModal.jsx';

function IngestLabFloatingView() {
  const closeFloatingLab = useAppStore((s) => s.closeFloatingLab);
  useEffect(() => () => ScratchpadSynth.stopPreview(), []);
  return (
    <div className="h-full overflow-y-auto">
      <IngestLabView onInducted={closeFloatingLab} />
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
  OBSERVATORY: { title: 'Observatory', icon: '🔭', View: ObservatoryModal }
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

export function FloatingLabModal() {
  const floatingLab = useAppStore((s) => s.floatingLab);
  const closeFloatingLab = useAppStore((s) => s.closeFloatingLab);
  const toggleMaximize = useAppStore((s) => s.toggleMaximizeFloatingLab);
  const setFloatingLabRect = useAppStore((s) => s.setFloatingLabRect);

  const dragRef = useRef(null);

  // Global Escape closes whichever floating lab is open.
  const isOpen = Boolean(floatingLab?.open);
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') closeFloatingLab();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, closeFloatingLab]);

  if (!floatingLab?.open) return null;
  const lab = LAB_REGISTRY[floatingLab.labType];
  if (!lab) return null;
  const { rect, isMaximized } = floatingLab;
  const View = lab.View;

  // ---- Dragging (title bar, native pointer capture) ----
  const onDragStart = (e) => {
    if (isMaximized || e.button !== 0) return;
    if (e.target.closest('button')) return; // chrome buttons keep their own clicks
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
    if (dx === 1) w = clamp(d.w + ddx, MIN_W, Math.max(MIN_W, window.innerWidth - d.x));
    if (dx === -1) {
      w = clamp(d.w - ddx, MIN_W, Math.max(MIN_W, d.x + d.w));
      x = d.x + d.w - w;
    }
    if (dy === 1) h = clamp(d.h + ddy, MIN_H, Math.max(MIN_H, window.innerHeight - d.y));
    if (dy === -1) {
      h = clamp(d.h - ddy, MIN_H, Math.max(MIN_H, d.y + d.h));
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
    <div className="fixed inset-0 pointer-events-none z-50">
      <div
        className="pointer-events-auto absolute flex flex-col rounded-lg overflow-hidden"
        style={{
          ...panelStyle,
          minWidth: MIN_W,
          minHeight: MIN_H,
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
          onDoubleClick={(e) => { if (!e.target.closest('button')) toggleMaximize(); }}
        >
          <span className="text-sm font-mono font-bold tracking-wider">{lab.icon} {lab.title.toUpperCase()}</span>
          <div className="ml-auto flex items-center gap-1.5">
            <button type="button" className={chromeBtn} title={isMaximized ? 'Restore' : 'Maximize'} aria-label="Maximize or restore lab" onClick={toggleMaximize}>[ ⛶ ]</button>
            <button type="button" className={chromeBtn} title="Close" aria-label="Close lab" onClick={closeFloatingLab}>[ ✕ ]</button>
          </div>
        </div>

        {/* Lab body */}
        <div className="flex-1 min-h-0 overflow-hidden rounded-b-lg">
          <View />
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
    </div>
  );
}

export default FloatingLabModal;

