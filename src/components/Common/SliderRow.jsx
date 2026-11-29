import React, { useEffect, useRef } from 'react';
import { beginPointerParamGesture, settleParamGesture } from '../../utils/paramGesture.js';

// Scroll-wheel stepping: ~2.5% of (max - min) per notch, ~0.5% fine-tune when Shift is held.
const WHEEL_STEP_RATIO = 0.025;
const WHEEL_FINE_RATIO = 0.005;

// Pure wheel math: returns the next clamped value on the `step` grid (always moves by at least one step).
export function wheelSteppedValue({ value, min, max, step = 1, deltaY, shiftKey = false }) {
  const lo = Number(min);
  const hi = Number(max);
  const st = Number(step) > 0 ? Number(step) : 1;
  const cur = Number.isFinite(Number(value)) ? Number(value) : lo;
  const span = hi - lo;
  if (!(span > 0) || !Number.isFinite(Number(deltaY)) || Number(deltaY) === 0) return cur;
  const dir = Number(deltaY) < 0 ? 1 : -1;
  const baseIncrement = span * (shiftKey ? WHEEL_FINE_RATIO : WHEEL_STEP_RATIO);
  const effectiveDelta = !shiftKey && Number(step) > 0 ? Math.max(Number(step), baseIncrement) : baseIncrement;
  let snapped = lo + Math.round((cur + dir * effectiveDelta - lo) / st) * st;
  if (snapped === cur) snapped = cur + dir * st;
  const clamped = Math.min(hi, Math.max(lo, snapped));
  const decimals = (String(st).split('.')[1] || '').length;
  return Number(clamped.toFixed(decimals));
}

export function SliderRow({
  label,
  value,
  displayValue,
  min,
  max,
  step = 1,
  defaultValue,
  onChange,
  unit = '',
  dataSlot,
  headerAction,
  detents,
  anchorNorm = null,
  targetNorm = null,
  gestureKey = null
}) {
  const handleDoubleClick = () => {
    if (defaultValue !== undefined && onChange) {
      onChange(defaultValue);
    }
  };

  // Non-passive wheel listener (React's onWheel is passive, so preventDefault would be ignored).
  const rowRef = useRef(null);
  const latestRef = useRef(null);
  latestRef.current = { value, min, max, step, onChange, gestureKey };
  useEffect(() => {
    const el = rowRef.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      const cur = latestRef.current;
      if (!cur || !cur.onChange) return;
      if (cur.gestureKey) settleParamGesture(cur.gestureKey);
      e.preventDefault();
      const next = wheelSteppedValue({ value: cur.value, min: cur.min, max: cur.max, step: cur.step, deltaY: e.deltaY, shiftKey: e.shiftKey });
      if (next !== Number(cur.value)) cur.onChange(next);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  return (
    <div ref={rowRef} className="slider-row" data-slot={dataSlot}>
      <div className="slider-meta">
        {headerAction ? (
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="min-w-[64px] whitespace-nowrap font-semibold" style={{ fontSize: '0.6875rem' }}>{label}</span>
            {headerAction}
          </div>
        ) : (
          <span className="min-w-[64px] whitespace-nowrap font-semibold" style={{ fontSize: '0.6875rem' }}>{label}</span>
        )}
        <span className="val-badge min-w-[48px] whitespace-nowrap text-right font-mono font-bold" style={{ fontSize: '0.6875rem' }}>
          {displayValue !== undefined ? displayValue : `${value}${unit}`}
        </span>
      </div>
      <div className="relative">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange && onChange(Number(e.target.value))}
          onDoubleClick={handleDoubleClick}
          onPointerDown={gestureKey ? () => beginPointerParamGesture(gestureKey) : undefined}
          onKeyDown={gestureKey ? () => settleParamGesture(gestureKey) : undefined}
          title="Double-click to reset"
        />
        {Number.isFinite(anchorNorm) && (
          <div
            data-slot="c2-anchor-dot"
            data-anchor={Math.min(1, Math.max(0, anchorNorm)).toFixed(3)}
            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none rounded-full"
            style={{
              left: `${Math.min(1, Math.max(0, anchorNorm)) * 100}%`,
              width: 5,
              height: 5,
              background: 'rgb(103, 232, 249)',
              boxShadow: '0 0 4px rgba(103, 232, 249, 0.8)',
            }}
          />
        )}
        {Number.isFinite(targetNorm) && (
          <div
            data-slot="c2-target-hairline"
            data-target="max"
            className="absolute top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ left: `${Math.min(1, Math.max(0, targetNorm)) * 100}%`, width: 0, height: 12, borderLeft: '1px dashed rgb(103, 232, 249)', opacity: 0.45 }}
          />
        )}
        {Array.isArray(detents) && detents.length > 1 && (
          <div className="pointer-events-none absolute inset-x-0 top-1/2 h-2 -translate-y-1/2" aria-hidden="true" data-slot="slider-detents">
            {detents.map((d) => {
              const span = Number(max) - Number(min);
              const pct = span > 0 ? ((Number(d) - Number(min)) / span) * 100 : 0;
              return (
                <span
                  key={String(d)}
                  data-slot="slider-detent-tick"
                  className="absolute top-0 h-2 w-px bg-slate-400/60"
                  style={{ left: `${pct}%` }}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

