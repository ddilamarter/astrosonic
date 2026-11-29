import React, { useEffect, useRef, useState } from 'react';
import { beginPointerParamGesture, settleParamGesture } from '../../utils/paramGesture.js';

// L2-FDR canonical console fader. Brushed aluminum cap in a milled well,
// matching L2RotaryKnob hardware tokens.
const SIZE_TIERS = {
  standard: { capLong: 30, capShort: 18, track: 8, notch: 2, label: 11, scale: 1, well: 28, slit: '#020408', tick: '#46587c', tickCount: 11 },
  compact: { capLong: 24, capShort: 14.5, track: 6.5, notch: 1.5, label: 9.5, scale: 0.8, well: 22.4, slit: '#3b5278', tick: '#a9bcd9', tickCount: 5 },
};


export function L2Fader({
  orientation = 'vertical',
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  unit = '',
  label,
  sublabel,
  length,
  size = 'standard',
  steps,
  dataSlot = 'L2-FDR',
  hideReadout = false,
  gestureKey = null,
}) {
  const tier = SIZE_TIERS[size] || SIZE_TIERS.standard;
  const CAP_LONG = tier.capLong;
  const CAP_SHORT = tier.capShort;
  const WELL_W = tier.well;
  const S = tier.scale;
  const vertical = orientation !== 'horizontal';
  const travel = length || (vertical ? 160 : 200);
  const range = max - min || 1;
  const hasSteps = Array.isArray(steps) && steps.length > 0;
  const trackRef = useRef(null);
  const dragRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const num = Number(value);
  const clamped = Math.max(min, Math.min(max, Number.isFinite(num) ? num : min));
  const t = (clamped - min) / range;
  const total = travel + CAP_LONG;
  const capOffset = (vertical ? 1 - t : t) * travel;

  const snap = (v) => {
    const c = Math.max(min, Math.min(max, v));
    if (hasSteps) {
      return steps.reduce((b, s) => (Math.abs(s.value - c) < Math.abs(b.value - c) ? s : b), steps[0]).value;
    }
    const q = Math.round((c - min) / step) * step + min;
    return Math.max(min, Math.min(max, Number(q.toFixed(6))));
  };

  const emit = (v) => {
    if (v !== value && onChange) onChange(v);
  };

  const valueFromPointer = (clientX, clientY) => {
    const rect = trackRef.current.getBoundingClientRect();
    const raw = vertical ? clientY - rect.top : clientX - rect.left;
    const rel = raw - CAP_LONG / 2;
    // Within 2px of either track end snaps to the exact end value (prevents 1%-2% / 98%-99% sticking).
    let frac;
    if (rel <= 2) frac = vertical ? 1 : 0;
    else if (rel >= travel - 2) frac = vertical ? 0 : 1;
    else frac = vertical ? 1 - rel / travel : rel / travel;
    return snap(min + frac * range);
  };

  // Latest render values for native listeners and rAF callbacks (avoids stale closures).
  const latestRef = useRef(null);
  latestRef.current = { clamped, emit, snap, steps, hasSteps, step, min, max, onChange, valueFromPointer, gestureKey };
  const rafRef = useRef(null);
  const pendingPointerRef = useRef(null);

  const fromPointer = (clientX, clientY) => {
    emit(valueFromPointer(clientX, clientY));
  };

  // 60fps coalescing: pointer moves store the latest position; one rAF per frame resolves and emits.
  // emit() already skips when the snapped value equals the current prop value.
  const commitPointer = (x, y) => {
    const cur = latestRef.current;
    cur.emit(cur.valueFromPointer(x, y));
  };

  const flushPointer = () => {
    rafRef.current = null;
    const p = pendingPointerRef.current;
    pendingPointerRef.current = null;
    if (!p || !dragRef.current) return;
    commitPointer(p.x, p.y);
  };

  const cancelPendingPointer = () => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    pendingPointerRef.current = null;
  };

  // Native non-passive wheel (React onWheel is passive, so preventDefault would be ignored).
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      const cur = latestRef.current;
      if (!cur || !cur.onChange || e.deltaY === 0) return;
      if (cur.gestureKey) settleParamGesture(cur.gestureKey);
      e.preventDefault();
      const dir = e.deltaY < 0 ? 1 : -1;
      const span = cur.max - cur.min;
      const stepSize = e.shiftKey ? cur.step : Math.max(cur.step, Math.round(span * 0.02));
      let next;
      if (cur.hasSteps) {
        const sorted = [...cur.steps].sort((a, b) => a.value - b.value);
        const idx = sorted.findIndex((s) => s.value === cur.snap(cur.clamped));
        const nextIdx = Math.max(0, Math.min(sorted.length - 1, idx + dir));
        next = sorted[nextIdx].value;
      } else {
        next = cur.snap(Math.max(cur.min, Math.min(cur.max, cur.clamped + dir * stepSize)));
      }
      if (next !== cur.clamped) cur.emit(next);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      pendingPointerRef.current = null;
    };
  }, []);

  const onPointerDown = (e) => {
    if (gestureKey) beginPointerParamGesture(gestureKey);
    if (e.currentTarget.setPointerCapture) {
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
    }
    dragRef.current = true;
    setDragging(true);
    cancelPendingPointer();
    fromPointer(e.clientX, e.clientY);
  };
  const onPointerMove = (e) => {
    if (!dragRef.current) return;
    pendingPointerRef.current = { x: e.clientX, y: e.clientY };
    if (rafRef.current === null) rafRef.current = requestAnimationFrame(flushPointer);
  };
  const onPointerUp = () => {
    // Commit the final pending coordinate before the frame is canceled so fast edge drags land on 0% / 100%.
    const pending = pendingPointerRef.current;
    if (rafRef.current !== null && pending && dragRef.current) {
      commitPointer(pending.x, pending.y);
    }
    dragRef.current = null;
    setDragging(false);
    cancelPendingPointer();
  };

  const onKeyDown = (e) => {
    const inc = e.key === 'ArrowUp' || e.key === 'ArrowRight';
    const dec = e.key === 'ArrowDown' || e.key === 'ArrowLeft';
    if (!inc && !dec) return;
    if (gestureKey) settleParamGesture(gestureKey);
    e.preventDefault();
    if (hasSteps) {
      const sorted = [...steps].sort((a, b) => a.value - b.value);
      const idx = sorted.findIndex((s) => s.value === snap(clamped));
      const next = Math.max(0, Math.min(sorted.length - 1, idx + (inc ? 1 : -1)));
      emit(sorted[next].value);
    } else {
      emit(snap(clamped + (inc ? step : -step)));
    }
  };

  const current = hasSteps ? steps.find((s) => s.value === snap(clamped)) : null;
  const text = current ? current.label : `${Math.round(clamped * 100) / 100}${unit}`;
  const readout = label ? `${text} // ${label}` : text;

  const tickPositions = hasSteps
    ? steps.map((s) => ({ p: (s.value - min) / range, label: s.label }))
    : Array.from({ length: tier.tickCount }, (_, i) => ({ p: i / (tier.tickCount - 1), label: null }));

  const axis = (p) => CAP_LONG / 2 + (vertical ? 1 - p : p) * travel;

  const capStyle = {
    position: 'absolute',
    boxSizing: 'border-box',
    width: vertical ? CAP_SHORT : CAP_LONG,
    height: vertical ? CAP_LONG : CAP_SHORT,
    left: vertical ? (WELL_W - CAP_SHORT) / 2 : capOffset,
    top: vertical ? capOffset : (WELL_W - CAP_SHORT) / 2,
    borderRadius: 3 * S,
    background: 'linear-gradient(135deg, #232d40 0%, #141b27 50%, #0d121c 100%)',
    border: '1px solid #2c3a57',
    boxShadow: dragging
      ? '0 2px 6px rgba(0,0,0,0.8), inset 0 1px 0 rgba(255,255,255,0.12)'
      : '0 4px 10px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.08)',
    cursor: vertical ? 'ns-resize' : 'ew-resize',
    touchAction: 'none',
    outline: 'none',
    overflow: 'hidden',
  };

  const knurl = {
    position: 'absolute',
    inset: 0,
    pointerEvents: 'none',
    backgroundImage: `repeating-linear-gradient(${vertical ? '0deg' : '90deg'}, rgba(255,255,255,0.05) 0px, rgba(255,255,255,0.05) 1px, transparent 1px, transparent ${3 * S}px)`,
  };

  const notch = {
    position: 'absolute',
    background: '#00e5ff',
    boxShadow: '0 0 2px #00e5ff, 0 0 4px rgba(0,229,255,0.6)',
    pointerEvents: 'none',
    ...(vertical
      ? { left: 2 * S, right: 2 * S, top: '50%', height: tier.notch, marginTop: -tier.notch / 2 }
      : { top: 2 * S, bottom: 2 * S, left: '50%', width: tier.notch, marginLeft: -tier.notch / 2 }),
  };

  return (
    <div
      data-slot={dataSlot}
      style={{
        display: 'inline-flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 4,
        userSelect: 'none',
      }}
    >
      {sublabel ? (
        <div data-slot={`${dataSlot}-sublabel`} style={{ fontFamily: 'monospace', fontSize: 9, color: '#2c3a57', letterSpacing: 1 }}>
          {sublabel}
        </div>
      ) : null}
      <div
        ref={trackRef}
        data-slot={`${dataSlot}-track`}
        style={{
          position: 'relative',
          width: vertical ? WELL_W : total,
          height: vertical ? total : WELL_W,
          flex: 'none',
        }}
      >
        <div
          data-slot={`${dataSlot}-well`}
          style={{
            position: 'absolute',
            boxSizing: 'border-box',
            background: '#080c14',
            border: '1px solid #1a2233',
            borderRadius: 4 * S,
            boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.9), inset 0 0 2px rgba(0,0,0,0.8)',
            left: vertical ? 0 : CAP_LONG / 2 - 6 * S,
            top: vertical ? CAP_LONG / 2 - 6 * S : 0,
            width: vertical ? WELL_W : travel + 12 * S,
            height: vertical ? travel + 12 * S : WELL_W,
          }}
        />
        <div
          data-slot={`${dataSlot}-slit`}
          style={{
            position: 'absolute',
            background: tier.slit,
            ...(vertical
              ? { left: WELL_W / 2 - tier.track / 2, width: tier.track, top: CAP_LONG / 2, height: travel, borderRadius: tier.track / 2 }
              : { top: WELL_W / 2 - tier.track / 2, height: tier.track, left: CAP_LONG / 2, width: travel, borderRadius: tier.track / 2 }),
          }}
        />
        {tickPositions.map((tk, i) => (
          <React.Fragment key={i}>
            <div
              data-slot={`${dataSlot}-tick`}
              style={{
                position: 'absolute',
                background: tier.tick,
                pointerEvents: 'none',
                ...(vertical
                  ? { left: -7 * S, width: 5 * S, height: 1, top: axis(tk.p) - 0.5 }
                  : { top: -7 * S, height: 5 * S, width: 1, left: axis(tk.p) - 0.5 }),
              }}
            />
            {tk.label ? (
              <div
                style={{
                  position: 'absolute',
                  fontFamily: 'monospace',
                  fontSize: tier.label,
                  fontWeight: 600,
                  lineHeight: `${12 * S}px`,
                  color: '#7b8fae',
                  pointerEvents: 'none',
                  whiteSpace: 'nowrap',
                  ...(vertical
                    ? { left: WELL_W + 4 * S, top: axis(tk.p) - 6 * S }
                    : { top: WELL_W + 3 * S, left: axis(tk.p), transform: 'translateX(-50%)' }),
                }}
              >
                {tk.label}
              </div>
            ) : null}
          </React.Fragment>
        ))}
        <div
          data-slot={`${dataSlot}-cap`}
          role="slider"
          tabIndex={0}
          aria-label={label || 'Fader'}
          aria-orientation={vertical ? 'vertical' : 'horizontal'}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={clamped}
          aria-valuetext={readout}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={onKeyDown}
          style={capStyle}
        >
          <div style={knurl} />
          <div style={notch} />
        </div>
      </div>
      {hideReadout ? null : (
      <div
        data-slot={`${dataSlot}-readout`}
        style={{
          marginTop: 2,
          background: 'transparent',
          border: 'none',
          padding: 0,
          fontFamily: 'monospace',
          fontSize: 10 * S,
          fontWeight: 700,
          color: '#00e5ff',
          whiteSpace: 'nowrap',
          textAlign: 'center',
        }}
      >
        {readout}
      </div>
      )}
    </div>
  );
}

export default L2Fader;
