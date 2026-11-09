import React, { useRef, useState } from 'react';

// Shared Bay 01 (L2-ROT-SLEW-STEP) radial dial skin: knurled conic cap, 2px rim,
// cyan pointer notch, and bar detent pips. Used by all stepped rotaries.
const PX_PER_DEG = 1.5;
const W = 170;
const H = 76;
const KNOB = 52;
const CX = W / 2;
const CY = 44;

const pos = (deg, r) => {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: CX + Math.cos(rad) * r, y: CY + Math.sin(rad) * r };
};

export function SteppedDial({
  detents,
  activeId,
  onSelect,
  readout,
  dataSlot,
  dataValue,
  ariaLabel,
  dialRole = 'slider',
  dialAria = {},
  toggleOnClick = false,
  readoutSlot = 'readout',
}) {
  const [dragAngle, setDragAngle] = useState(null);
  const dragRef = useRef(null);
  const minA = detents[0].angle;
  const maxA = detents[detents.length - 1].angle;
  const active = detents.find((d) => d.id === activeId) || detents[0];
  const angle = dragAngle !== null ? dragAngle : active.angle;
  const nearest = (a) =>
    detents.reduce((b, d) => (Math.abs(d.angle - a) < Math.abs(b.angle - a) ? d : b), detents[0]);
  const select = (id) => {
    if (id !== activeId && onSelect) onSelect(id);
  };

  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = { startX: e.clientX, startY: e.clientY, startAngle: active.angle, moved: false };
    setDragAngle(active.angle);
  };
  const onPointerMove = (e) => {
    const d = dragRef.current;
    if (!d) return;
    if (Math.abs(e.clientX - d.startX) > 3 || Math.abs(e.clientY - d.startY) > 3) d.moved = true;
    const next = Math.max(minA, Math.min(maxA, d.startAngle + (d.startY - e.clientY) / PX_PER_DEG));
    setDragAngle(next);
    select(nearest(next).id);
  };
  const onPointerUp = (e) => {
    const d = dragRef.current;
    if (!d) return;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    dragRef.current = null;
    const finalAngle = dragAngle !== null ? dragAngle : active.angle;
    setDragAngle(null);
    if (toggleOnClick && !d.moved) {
      const other = detents.find((x) => x.id !== activeId) || detents[0];
      select(other.id);
    } else {
      select(nearest(finalAngle).id);
    }
  };

  return (
    <div
      data-slot={dataSlot}
      data-value={dataValue}
      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', userSelect: 'none' }}
    >
      <div style={{ position: 'relative', width: W, height: H }}>
        {detents.map((d) => {
          const on = d.id === activeId;
          const t = pos(d.angle, KNOB / 2 + 6);
          return (
            <div
              key={d.id}
              data-slot={`${dataSlot}-${d.slot}`}
              onClick={() => select(d.id)}
              style={{
                position: 'absolute',
                left: t.x - 1.5,
                top: t.y - 4,
                width: 3,
                height: 8,
                borderRadius: 2,
                background: on ? '#00e5ff' : '#2c3a57',
                boxShadow: on ? '0 0 6px #00e5ff' : 'none',
                transform: `rotate(${d.angle}deg)`,
                cursor: 'pointer',
              }}
            />
          );
        })}
        <div
          data-slot={`${dataSlot}-dial`}
          role={dialRole}
          aria-label={ariaLabel}
          {...dialAria}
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
            background: 'conic-gradient(from 0deg, #161d2a, #3a4a70, #161d2a, #3a4a70, #161d2a)',
            border: '2px solid #2c3a57',
            boxShadow: '0 4px 10px rgba(0,0,0,0.7), inset 0 0 8px rgba(0,0,0,0.6)',
            transform: `rotate(${angle}deg)`,
            transition: dragAngle === null ? 'transform 120ms ease-out' : 'none',
          }}
        >
          <div
            style={{
              position: 'absolute',
              left: KNOB / 2 - 3.5,
              top: 3,
              width: 3,
              height: KNOB * 0.32,
              borderRadius: 2,
              background: '#00e5ff',
              boxShadow: '0 0 6px #00e5ff',
            }}
          />
        </div>
      </div>
      <div
        data-slot={`${dataSlot}-${readoutSlot}`}
        style={{
          marginTop: 8,
          background: 'transparent',
          border: 'none',
          padding: 0,
          fontFamily: 'monospace',
          fontSize: 10,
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

export default SteppedDial;
