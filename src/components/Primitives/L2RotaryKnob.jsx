import React, { useEffect, useRef, useState } from 'react';
import { wheelSteppedValue } from '../Common/SliderRow.jsx';

// L2-ROT canonical rotary dial. Approved Bay 01 cosmetic, parameterized:
// 'stepped' (2 or 4+ detents with cyan pips) or 'continuous' (outer reference arc).
const KNOB_STANDARD = 64;
const KNOB_COMPACT = 48;
const W_STANDARD = 150;
const W_COMPACT = 120;
const H_STANDARD = 100;
const H_COMPACT = 80;
const PIP_OFFSET_STANDARD = 7;
const PIP_OFFSET_COMPACT = 5;
const PX_PER_DEG = 1.5;
const ARC_MIN = -135;
const ARC_SPAN = 270;
const PX_FULL = 160;
const LOG_K = 1.2;
const DETENT_ANGLE = -135;
const SWEEP_MIN = -110;
const SWEEP_MAX = 135;
const DETENT_SNAP = (DETENT_ANGLE + SWEEP_MIN) / 2;
const DEFAULT_HOME = { label: 'AUTO', sublabel: 'NORMALIZED', value: 'AUTO' };

const DEFAULT_ANGLES = {
  2: [-35, 35],
  4: [-60, -20, 20, 60],
};

const SIZES = {
  standard: { knob: KNOB_STANDARD, w: W_STANDARD, h: H_STANDARD, cy: 52, pipOffset: PIP_OFFSET_STANDARD },
  compact: { knob: KNOB_COMPACT, w: W_COMPACT, h: H_COMPACT, cy: 42, pipOffset: PIP_OFFSET_COMPACT },
  micro: { knob: 36, w: 60, h: 58, cy: 29, pipOffset: 4 },
};

const resolveSteps = (steps) => {
  const list = Array.isArray(steps) ? steps.filter((s) => s && typeof s === 'object') : [];
  const n = list.length;
  return list.map((s, i) => {
    let angle = s.angle;
    if (angle === undefined) {
      angle = DEFAULT_ANGLES[n] ? DEFAULT_ANGLES[n][i] : n > 1 ? -60 + (120 * i) / (n - 1) : 0;
    }
    return { ...s, angle };
  });
};

// 4-step detent sweep: evenly spaced radial ticks across the 270-degree arc (VAR 02 // 4-STEP DETENTED).
const DETENT_TICK_ANGLES = [-135, -45, 45, 135];

export function L2RotaryKnob({
  size = 'standard',
  mode = 'stepped',
  value = 0,
  onChange,
  steps = [],
  // Optional 4-step detents: [{ value, label }]. Renders radial ticks and snaps drag / wheel to them.
  detents,
  min: minProp,
  max: maxProp,
  step = 0.01,
  homeDetent: homeDetentProp = DEFAULT_HOME,
  // Only an explicitly passed step snaps continuous drag; otherwise drag stays at full pixel resolution.
  hasExplicitStep = false,
  unit = '',
  taper = 'linear',
  label,
  dataSlot = 'L2-ROT',
}) {
  const [dragAngle, setDragAngle] = useState(null);
  const dragRef = useRef(null);
  const rootRef = useRef(null);
  const latestRef = useRef(null);
  // Non-passive native wheel (React onWheel is passive, so preventDefault would be ignored).
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      const cur = latestRef.current;
      if (!cur || !cur.onChange) return;
      e.preventDefault();
      if (cur.detentValues) {
        // Wheel steps one detent per notch, snapping to the 4 positions (never a fractional value).
        const vals = cur.detentValues;
        const idx = vals.findIndex((v) => Number(v) === Number(cur.value));
        const from = idx >= 0 ? idx : 0;
        if (!e.deltaY) return;
        // Scroll up (deltaY < 0) steps forward / clockwise (+1 detent); scroll down steps back (-1).
        const dir = e.deltaY < 0 ? 1 : -1;
        const nextIdx = Math.max(0, Math.min(vals.length - 1, from + dir));
        if (vals[nextIdx] !== Number(cur.value)) cur.onChange(vals[nextIdx]);
        return;
      }
      if (cur.stepped) return;
      const lo = cur.min !== undefined ? cur.min : 0;
      const hi = cur.max !== undefined ? cur.max : cur.switched ? 1 : 100;
      const next = wheelSteppedValue({ value: cur.value, min: lo, max: hi, step: cur.step, deltaY: e.deltaY, shiftKey: e.shiftKey });
      if (next !== Number(cur.value)) cur.onChange(next);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);
  // Detents resolve to stepped steps at fixed sweep angles, so drag and click snap to the 4 positions.
  const detentList = Array.isArray(detents) && detents.length > 0 ? detents : null;
  const detentSteps = detentList
    ? detentList.map((d, i) => ({ value: d.value, label: d.label, sublabel: d.sublabel, angle: DETENT_TICK_ANGLES[i] ?? 0 }))
    : null;
  const stepped = mode === 'stepped' || Boolean(detentSteps);
  const switched = mode === 'switched';
  const detentValues = detentSteps ? detentSteps.map((d) => d.value) : null;
  latestRef.current = { value, min: minProp, max: maxProp, step, onChange, stepped, switched, detentValues };
  const geom = SIZES[size] || SIZES.standard;
  const isMicro = geom === SIZES.micro;
  const isCompact = geom === SIZES.compact || isMicro;
  const KNOB = geom.knob;
  const W = geom.w;
  const H = geom.h;
  const CX = W / 2;
  const CY = geom.cy;
  const PIP_R = KNOB / 2 + geom.pipOffset;
  const homeDetent = homeDetentProp && typeof homeDetentProp === 'object' ? homeDetentProp : DEFAULT_HOME;
  const pos = (deg, r) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return { x: CX + Math.cos(rad) * r, y: CY + Math.sin(rad) * r };
  };
  const arcPath = (a0, a1, r) => {
    const p0 = pos(a0, r);
    const p1 = pos(a1, r);
    const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
    return `M ${p0.x} ${p0.y} A ${r} ${r} 0 ${large} 1 ${p1.x} ${p1.y}`;
  };
  const READOUT_FONT_SIZE = isMicro ? 8 : isCompact ? 9.5 : 11;
  const POINTER_WIDTH = isCompact ? 1.5 : 3;
  const POINTER_HEIGHT = isMicro ? 5 : isCompact ? 6 : KNOB * 0.32;
  const PIP_DIAMETER = isCompact ? 3 : 4;
  
  const min = minProp !== undefined ? minProp : 0;
  const max = maxProp !== undefined ? maxProp : switched ? 1 : 100;
  const inDetent = switched && value === homeDetent.value;
  const list = stepped ? (detentSteps || resolveSteps(steps)) : [];
  const hasSteps = list.length > 0;

  const exact = hasSteps ? list.find((s) => s.value === value) : null;
  const nearestByAngle = (a) =>
    list.reduce((b, s) => (Math.abs(s.angle - a) < Math.abs(b.angle - a) ? s : b), list[0]);
  const closestByValue = hasSteps
    ? list.reduce((b, s) => (Math.abs(Number(s.value) - Number(value)) < Math.abs(Number(b.value) - Number(value)) ? s : b), list[0])
    : null;
  const current = exact || closestByValue;

  const range = max - min || 1;
  const clamped = Math.max(min, Math.min(max, Number(value) || 0));
  const valueToT = (v) => {
    const lin = (Math.max(min, Math.min(max, v)) - min) / range;
    return taper === 'log' ? Math.log(1 + lin * (Math.exp(LOG_K) - 1)) / LOG_K : lin;
  };
  const tToValue = (t) => {
    const lin = taper === 'log' ? (Math.exp(LOG_K * t) - 1) / (Math.exp(LOG_K) - 1) : t;
    return min + lin * range;
  };
  const contT = valueToT(clamped);
  const contAngle = switched
    ? inDetent
      ? DETENT_ANGLE
      : SWEEP_MIN + (SWEEP_MAX - SWEEP_MIN) * contT
    : ARC_MIN + ARC_SPAN * contT;

  const restAngle = stepped ? (current ? current.angle : 0) : contAngle;
  const angle = dragAngle !== null ? dragAngle : restAngle;

  const emit = (v) => {
    if (v !== value && onChange) onChange(v);
  };

  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startAngle: restAngle,
      startT: contT,
      moved: false,
    };
    if (stepped) setDragAngle(restAngle);
  };

  const onPointerMove = (e) => {
    const d = dragRef.current;
    if (!d) return;
    if (Math.abs(e.clientX - d.startX) > 3 || Math.abs(e.clientY - d.startY) > 3) d.moved = true;
    if (stepped) {
      if (!hasSteps) return;
      const lo = list[0].angle;
      const hi = list[list.length - 1].angle;
      const next = Math.max(lo, Math.min(hi, d.startAngle + (d.startY - e.clientY) / PX_PER_DEG));
      setDragAngle(next);
      emit(nearestByAngle(next).value);
    } else if (switched) {
      const a = Math.max(DETENT_ANGLE, Math.min(SWEEP_MAX, d.startAngle + (d.startY - e.clientY) / PX_PER_DEG));
      if (a < DETENT_SNAP) {
        emit(homeDetent.value);
      } else {
        const t = (Math.max(SWEEP_MIN, a) - SWEEP_MIN) / (SWEEP_MAX - SWEEP_MIN);
        const raw = min + t * range;
        const snapped = step > 0 ? Math.round((raw - min) / step) * step + min : raw;
        emit(Math.max(min, Math.min(max, Number(snapped.toFixed(4)))));
      }
    } else {
      const nt = Math.max(0, Math.min(1, d.startT + (d.startY - e.clientY) / PX_FULL));
      const raw = tToValue(nt);
      emit(hasExplicitStep && step > 0 ? Math.round((raw - min) / step) * step + min : raw);
    }
  };

  const onPointerUp = (e) => {
    const d = dragRef.current;
    if (!d) return;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    dragRef.current = null;
    if (!stepped || !hasSteps) return;
    const finalAngle = dragAngle !== null ? dragAngle : restAngle;
    setDragAngle(null);
    if (list.length === 2 && !d.moved) {
      const other = list.find((s) => s !== current) || list[0];
      emit(other.value);
    } else {
      emit(nearestByAngle(finalAngle).value);
    }
  };

  let readout;
  if (stepped) {
    readout = current ? (current.sublabel ? `${current.label} // ${current.sublabel}` : current.label) : '';
  } else if (switched) {
    readout = inDetent
      ? homeDetent.sublabel
        ? `${homeDetent.label} // ${homeDetent.sublabel}`
        : homeDetent.label
      : `${Number(value).toFixed(2)} // MANUAL TRIM`;
  } else {
    readout = `${Math.round(clamped * 10) / 10}${unit}`;
  }

  return (
    <div
      ref={rootRef}
      data-slot={dataSlot}
      data-value={String(value)}
      data-mode={mode}
      data-detented={detentSteps ? String(detentSteps.length) : undefined}
      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', userSelect: 'none' }}
    >
      {label ? (
        <div
          data-slot={`${dataSlot}-label`}
          style={{ fontFamily: 'monospace', fontSize: 9, color: '#6b7a99', marginBottom: 2, textTransform: 'uppercase', letterSpacing: 1 }}
        >
          {label}
        </div>
      ) : null}
      <div style={{ position: 'relative', width: W, height: H }}>
        {stepped ? (
          list.map((s, i) => {
            const on = exact === s;
            const t = pos(s.angle, PIP_R);
            return (
              <div
                key={`${i}-${String(s.value)}`}
                data-slot={`${dataSlot}-pip-${i}`}
                onClick={() => emit(s.value)}
                style={{
                  position: 'absolute',
                  left: t.x - PIP_DIAMETER / 2,
                  top: t.y - PIP_DIAMETER,
                  width: PIP_DIAMETER,
                  height: PIP_DIAMETER * 2,
                  borderRadius: 2,
                  background: on ? '#00e5ff' : '#2c3a57',
                  boxShadow: on ? '0 0 6px #00e5ff, 0 0 10px rgba(0,229,255,0.5)' : 'none',
                  transform: `rotate(${s.angle}deg)`,
                  cursor: 'pointer',
                }}
              />
            );
          })
        ) : switched ? (
          <>
            <svg
              data-slot={`${dataSlot}-arc`}
              width={W}
              height={H}
              style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none' }}
            >
              <path d={arcPath(SWEEP_MIN, SWEEP_MAX, PIP_R)} fill="none" stroke="#2c3a57" strokeWidth={isCompact ? 1.5 : 2} strokeLinecap="round" />
              {!inDetent && contT > 0 ? (
                <path
                  d={arcPath(SWEEP_MIN, contAngle, PIP_R)}
                  fill="none"
                  stroke="#00e5ff"
                  strokeWidth={isCompact ? 1.5 : 2}
                  strokeLinecap="round"
                  style={{ filter: 'drop-shadow(0 0 3px #00e5ff)' }}
                />
              ) : null}
            </svg>
            <div
              data-slot={`${dataSlot}-pip-home`}
              onClick={() => emit(homeDetent.value)}
              style={{
                position: 'absolute',
                left: pos(DETENT_ANGLE, PIP_R).x - PIP_DIAMETER / 2,
                top: pos(DETENT_ANGLE, PIP_R).y - PIP_DIAMETER,
                width: PIP_DIAMETER,
                height: PIP_DIAMETER * 2,
                borderRadius: 2,
                background: inDetent ? '#00e5ff' : '#2c3a57',
                boxShadow: inDetent ? '0 0 6px #00e5ff, 0 0 10px rgba(0,229,255,0.5)' : 'none',
                transform: `rotate(${DETENT_ANGLE}deg)`,
                cursor: 'pointer',
              }}
            />
          </>
        ) : (
          <svg
            data-slot={`${dataSlot}-arc`}
            width={W}
            height={H}
            style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none' }}
          >
            <path d={arcPath(ARC_MIN, ARC_MIN + ARC_SPAN, PIP_R)} fill="none" stroke="#2c3a57" strokeWidth={isCompact ? 1.5 : 2} strokeLinecap="round" />
            {contT > 0 ? (
              <path
                d={arcPath(ARC_MIN, contAngle, PIP_R)}
                fill="none"
                stroke="#00e5ff"
                strokeWidth={isCompact ? 1.5 : 2}
                strokeLinecap="round"
                style={{ filter: 'drop-shadow(0 0 3px #00e5ff)' }}
              />
            ) : null}
          </svg>
        )}
        <div
          data-slot={`${dataSlot}-dial`}
          role="slider"
          aria-label={label || 'Rotary'}
          aria-valuetext={readout}
          aria-valuemin={stepped ? undefined : min}
          aria-valuemax={stepped ? undefined : max}
          aria-valuenow={stepped || inDetent ? undefined : clamped}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          style={{
            position: 'absolute',
            left: CX - KNOB / 2,
            top: CY - KNOB / 2,
            width: KNOB,
            height: KNOB,
            boxSizing: 'border-box',
            borderRadius: '50%',
            cursor: 'ns-resize',
            touchAction: 'none',
            background: 'radial-gradient(circle closest-side, transparent calc(100% - 6px), rgba(255,255,255,0.04) calc(100% - 6px), rgba(255,255,255,0.04) calc(100% - 5px), transparent calc(100% - 5px)), radial-gradient(circle at 50% 50%, rgba(34, 211, 238, 0.14) 0%, rgba(34, 211, 238, 0.06) 28%, rgba(20, 26, 36, 0) 48%), radial-gradient(circle at 50% 42%, #1e2633 0%, #141a24 60%, #0e131b 100%)',
            border: '1px solid #2c3645',
            boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.75), inset 0 0 0 1px rgba(0,0,0,0.5), 0 2px 6px rgba(0,0,0,0.6)',
            transform: `rotate(${angle}deg)`,
            transition: dragAngle === null && stepped ? 'transform 120ms ease-out' : 'none',
          }}
        >
          <div
            style={{
              position: 'absolute',
              left: KNOB / 2 - POINTER_WIDTH / 2,
              top: isCompact ? 2 : 3,
              width: POINTER_WIDTH,
              height: POINTER_HEIGHT,
              borderRadius: 2,
              background: '#22d3ee',
              boxShadow: '0 0 4px rgba(34,211,238,0.8)',
            }}
          />
        </div>
      </div>
      <div
        data-slot={`${dataSlot}-readout`}
        style={{
          marginTop: 2,
          background: 'transparent',
          border: 'none',
          padding: 0,
          fontFamily: 'monospace',
          fontSize: READOUT_FONT_SIZE,
          fontWeight: 700,
          color: '#00e5ff',
          whiteSpace: 'nowrap',
          textAlign: 'center',
        }}
      >
        {readout}
      </div>
    </div>
  );
}

export default L2RotaryKnob;
