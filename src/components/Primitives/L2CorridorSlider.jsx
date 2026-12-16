import React, { useEffect, useRef } from 'react';
import { beginPointerParamGesture, settleParamGesture } from '../../utils/paramGesture.js';

// RFC-014 Corridor Slider: dual-bracket range primitive shared by 05 FILTER (log, 65 Hz - 5 kHz),
// 06 OVERDRIVE (linear drive 0-100 %) and 08 PAN (linear -100..100). Five static reticle ticks sit at
// 0 / 25 / 50 / 75 / 100 % of the track; ticks inside the bracket highlight, they never move while dragging.

export const CORRIDOR_SCALES = Object.freeze({
  log: Object.freeze({ min: 65, max: 5000, lowCeil: 4800, minSpan: 40 }),
  linear: Object.freeze({ min: 0, max: 100, lowCeil: 100, minSpan: 0 }),
});

const RETICLE_POSITIONS = Object.freeze([0, 0.25, 0.5, 0.75, 1]);
const OCTAVE_PIP_HZ = Object.freeze([110, 220, 440, 880, 1760, 3520]);
const OCTAVE_SNAP_NORM = 0.015;
const DEFAULT_SLOTS = Object.freeze({ track: 'c2-sweep-track', high: 'c2-sweep-high', pip: 'c2-filter-pip', pipSnap: 'c2-filter-pip-snap' });
const isFiniteNum = (v) => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));
const fmtHz = (hz) => (hz >= 1000 ? `${(hz / 1000).toFixed(1)} kHz` : `${Math.round(hz)} Hz`);
const fmtPct = (v) => `${Math.round(v)}%`;

// Target hairlines: normalized (0..1) track positions of the TALK DEPTH modulation limits.
// Returns both nulls when the Sound Shaper is OFF or depth is 0. 05 FILTER / 06 OVERDRIVE use a single ceiling
// (depth > 0: lowPos + depth*span, depth < 0: highPos - |depth|*span); 08 PAN (symmetric) returns mid -/+ |depth|*half.
export function corridorTargetNorms({ scale = 'linear', low, high, rangeMin, rangeMax, shaper, symmetric = false }) {
  const none = { targetMinNorm: null, targetMaxNorm: null };
  const depth = shaper?.enabled ? Number(shaper.depth ?? 0.65) : 0;
  if (!Number.isFinite(depth) || depth === 0) return none;
  const cfg = CORRIDOR_SCALES[scale] || CORRIDOR_SCALES.linear;
  const lo = isFiniteNum(rangeMin) ? Number(rangeMin) : cfg.min;
  const hi = isFiniteNum(rangeMax) ? Number(rangeMax) : cfg.max;
  const toPos = (v) => (scale === 'log' ? Math.log(v / lo) / Math.log(hi / lo) : (v - lo) / (hi - lo));
  const clampV = (v) => Math.max(lo, Math.min(hi, v));
  const clampPos = (p) => Math.max(0, Math.min(1, p));
  const lowV = clampV(isFiniteNum(low) ? Number(low) : lo);
  const highV = Math.max(lowV + cfg.minSpan, Math.min(hi, isFiniteNum(high) ? Number(high) : hi));
  const lowPos = toPos(lowV);
  const highPos = toPos(highV);
  const span = highPos - lowPos;
  const mag = Math.abs(depth);
  if (symmetric) {
    const mid = (lowPos + highPos) / 2;
    const half = span / 2;
    return { targetMinNorm: clampPos(mid - mag * half), targetMaxNorm: clampPos(mid + mag * half) };
  }
  return { targetMinNorm: null, targetMaxNorm: clampPos(depth > 0 ? lowPos + depth * span : highPos - mag * span) };
}

export function L2CorridorSlider({
  low, high, onLowChange, onHighChange, scale = 'linear', rangeMin, rangeMax,
  lowLabel = 'LOW', highLabel = 'HIGH', title = 'CORRIDOR', ariaLow = 'Corridor LOW', ariaHigh = 'Corridor HIGH',
  lowParamKey, highParamKey, lowDefault, highDefault, pipCount = 0, pipSnap = false, onPipSnapToggle,
  showPipSnap = false, slots = {}, dataSlotPrefix = 'c2-corridor', targetMinNorm = null, targetMaxNorm = null, anchorNorm = null, gestureKey = null,
}) {
  const cfg = CORRIDOR_SCALES[scale] || CORRIDOR_SCALES.linear;
  const isLog = scale === 'log';
  const sl = { ...DEFAULT_SLOTS, ...slots };
  const lo = isFiniteNum(rangeMin) ? Number(rangeMin) : cfg.min;
  const hi = isFiniteNum(rangeMax) ? Number(rangeMax) : cfg.max;
  const fmt = isLog ? fmtHz : fmtPct;
  const lowRef = useRef(null);
  const highRef = useRef(null);
  const trackRef = useRef(null);

  // Value <-> normalized track position. Log scale for the filter (Hz), linear for percent corridors.
  const toPos = (v) => (isLog ? Math.log(v / lo) / Math.log(hi / lo) : (v - lo) / (hi - lo));
  const fromPos = (p) => (isLog ? lo * Math.pow(hi / lo, p) : lo + p * (hi - lo));
  const clampV = (v) => Math.max(lo, Math.min(hi, v));
  const lowV = clampV(isFiniteNum(low) ? Number(low) : (lowDefault ?? lo));
  const highV = Math.max(lowV + cfg.minSpan, Math.min(hi, isFiniteNum(high) ? Number(high) : (highDefault ?? hi)));
  const lowPos = toPos(lowV);
  const highPos = toPos(highV);
  const handleStyle = { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', margin: 0, appearance: 'none', background: 'transparent', pointerEvents: 'none' };

  // The handle nearest the pointer's X rises to z-30 so LOW stays grabbable even when it sits under HIGH.
  const pickLowFromX = (x) => {
    if (x >= highPos) return false;
    if (x <= lowPos) return true;
    return (x - lowPos) <= (highPos - x);
  };
  const raiseNearestHandle = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const pickLow = pickLowFromX((e.clientX - rect.left) / rect.width);
    if (lowRef.current) lowRef.current.style.zIndex = pickLow ? '30' : '20';
    if (highRef.current) highRef.current.style.zIndex = pickLow ? '20' : '30';
  };

  // Magnetic octave pull (log scale only). Percent corridors snap to whole units via step={1}.
  const snapValue = (v) => {
    if (!isLog) return Math.round(v);
    let best = v;
    let bestDist = OCTAVE_SNAP_NORM;
    OCTAVE_PIP_HZ.forEach((pip) => {
      const dist = Math.abs(toPos(v) - toPos(pip));
      if (dist <= bestDist) { best = pip; bestDist = dist; }
    });
    return Math.round(best);
  };

  // Latest props for the non-passive wheel listener (React's onWheel cannot preventDefault).
  // Shift = 0.5 % fine trim; plain wheel = 2.5 % coarse step on the normalized track.
  const latestRef = useRef(null);
  latestRef.current = { lowV, highV, lowPos, highPos, onLowChange, onHighChange, gestureKey };
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      const cur = latestRef.current;
      if (!cur || e.deltaY === 0) return;
      if (cur.gestureKey) settleParamGesture(cur.gestureKey);
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const x = rect.width ? (e.clientX - rect.left) / rect.width : 0.5;
      const dir = e.deltaY < 0 ? 1 : -1;
      const stepPos = dir * (e.shiftKey ? 0.005 : 0.025);
      const pickLow = x >= cur.highPos ? false : x <= cur.lowPos ? true : (x - cur.lowPos) <= (cur.highPos - x);
      if (pickLow) {
        const pos = Math.max(0, Math.min(toPos(Math.min(cfg.lowCeil, cur.highV - cfg.minSpan)), cur.lowPos + stepPos));
        cur.onLowChange?.(Math.round(fromPos(pos)));
      } else {
        const pos = Math.max(toPos(Math.max(lo, cur.lowV + cfg.minSpan)), Math.min(1, cur.highPos + stepPos));
        cur.onHighChange?.(Math.round(fromPos(pos)));
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scale, lo, hi]);

  const sliderLow = Math.round(lowPos * 1000);
  const sliderHigh = Math.round(highPos * 1000);
  // Containment: anchor pip, target hairlines and ghost limits are clamped to the live [LOW, HIGH] corridor track.
  const unitPos = (v) => Math.max(0, Math.min(1, Number(v)));
  const inCorridor = (p) => Math.max(lowPos, Math.min(highPos, p));
  const anchorPos = isFiniteNum(anchorNorm) ? inCorridor(unitPos(anchorNorm)) : null;
  const targetMinPos = isFiniteNum(targetMinNorm) ? inCorridor(unitPos(targetMinNorm)) : null;
  const targetMaxPos = isFiniteNum(targetMaxNorm) ? inCorridor(unitPos(targetMaxNorm)) : null;
  // Reticle tick is lit when it sits inside the bracket (inclusive); ticks never reposition.
  const reticleLit = (p) => p >= lowPos - 1e-6 && p <= highPos + 1e-6;
  const readout = `${lowLabel}: ${fmt(lowV)} · ${highLabel}: ${fmt(highV)}`;

  return (
    <div data-slot={dataSlotPrefix} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-mono font-bold tracking-wider uppercase text-cyan-300 whitespace-nowrap">
            {title}
          </span>
          {showPipSnap && (
            <button
              type="button"
              data-slot={sl.pipSnap}
              aria-pressed={pipSnap}
              onClick={onPipSnapToggle}
              title="Magnetic snap to beat-synced corridor pips"
              className={`btn-hw btn-hw-sm whitespace-nowrap shrink-0${pipSnap ? ' is-active' : ''}`}
            >
              [ STEP FREQ ]
            </button>
          )}
        </div>
        <span className="text-[10px] font-mono font-bold text-slate-300 whitespace-nowrap shrink-0">
          {readout}
        </span>
      </div>
      <div
        ref={trackRef}
        className="relative h-6"
        style={{ width: '100%', touchAction: 'none' }}
        data-slot={sl.track}
        onPointerDown={(e) => { raiseNearestHandle(e); if (gestureKey) beginPointerParamGesture(gestureKey); }}
        onKeyDown={gestureKey ? () => settleParamGesture(gestureKey) : undefined}
        onPointerMove={raiseNearestHandle}
      >
        <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-1.5 rounded-full" style={{ background: 'var(--border)' }} />
        <div
          className="absolute top-1/2 -translate-y-1/2 h-1.5 rounded-full"
          style={{ left: `${lowPos * 100}%`, width: `${(highPos - lowPos) * 100}%`, background: 'var(--accent)' }}
        />
        {RETICLE_POSITIONS.map((p) => {
          const lit = reticleLit(p);
          return (
            <div
              key={p}
              data-slot="c2-reticle-tick"
              data-tick={String(p)}
              data-lit={lit ? 'true' : 'false'}
              className="absolute top-1/2 -translate-y-1/2 pointer-events-none"
              style={{
                left: `${p * 100}%`,
                width: 1,
                height: 10,
                background: lit ? 'rgba(103, 232, 249, 0.95)' : 'rgba(148, 163, 184, 0.45)',
                boxShadow: lit ? '0 0 4px rgba(103, 232, 249, 0.8)' : 'none',
              }}
            />
          );
        })}
        {targetMinPos !== null && (
          <div
            data-slot="c2-target-hairline"
            data-target="min"
            className="absolute top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ left: `${targetMinPos * 100}%`, width: 0, height: 12, borderLeft: '1px dashed rgb(103, 232, 249)', opacity: 0.45 }}
          />
        )}
        {targetMaxPos !== null && (
          <div
            data-slot="c2-target-hairline"
            data-target="max"
            className="absolute top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ left: `${targetMaxPos * 100}%`, width: 0, height: 12, borderLeft: '1px dashed rgb(103, 232, 249)', opacity: 0.45 }}
          />
        )}
        {anchorPos !== null && (
          <div
            data-slot="c2-anchor-dot"
            data-anchor={anchorPos.toFixed(3)}
            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none rounded-full"
            style={{
              left: `${anchorPos * 100}%`,
              width: 5,
              height: 5,
              background: 'rgb(103, 232, 249)',
              boxShadow: '0 0 4px rgba(103, 232, 249, 0.8)',
            }}
          />
        )}
        {isLog && Array.from({ length: pipCount }, (_, m) => (
          <div
            key={`pip-${m}`}
            data-slot={sl.pip}
            className="absolute top-1/2 -translate-y-1/2 pointer-events-none"
            style={{
              left: `${(lowPos + (highPos - lowPos) * (m / pipCount)) * 100}%`,
              width: 1,
              height: 10,
              background: pipSnap ? 'rgba(103, 232, 249, 0.95)' : 'rgba(148, 163, 184, 0.45)',
              boxShadow: pipSnap ? '0 0 4px rgba(103, 232, 249, 0.8)' : 'none',
            }}
          />
        ))}
        <input
          ref={lowRef}
          type="range"
          aria-label={ariaLow}
          data-slot="c2-drawer-fader"
          data-param-key={lowParamKey}
          min={0}
          max={1000}
          step={1}
          value={sliderLow}
          onChange={(e) => onLowChange(Math.min(isLog ? cfg.lowCeil : hi, snapValue(fromPos(Number(e.target.value) / 1000))))}
          className="pointer-events-none absolute inset-0 w-full h-full appearance-none bg-transparent [&::-webkit-slider-thumb]:pointer-events-auto [&::-moz-range-thumb]:pointer-events-auto"
          style={{ ...handleStyle, zIndex: 20 }}
        />
        <input
          ref={highRef}
          type="range"
          aria-label={ariaHigh}
          data-slot={sl.highSlot ?? sl.high}
          data-param-key={highParamKey}
          min={0}
          max={1000}
          step={1}
          value={sliderHigh}
          onChange={(e) => onHighChange(Math.min(hi, Math.max(lowV + cfg.minSpan, snapValue(fromPos(Number(e.target.value) / 1000)))))}
          className="pointer-events-none absolute inset-0 w-full h-full appearance-none bg-transparent [&::-webkit-slider-thumb]:pointer-events-auto [&::-moz-range-thumb]:pointer-events-auto"
          style={{ ...handleStyle, zIndex: 20 }}
        />
      </div>
    </div>
  );
}

export default L2CorridorSlider;
