import React, { useRef } from 'react';
import { clamp, centerHz, spanOctaves, fromCenterSpan, PITCH_FLOOR_HZ, PITCH_CEIL_HZ, fmtHz } from '../../utils/pitchMath.js';

const C_MIN = 40;
const C_MAX = 5000;
const S_MIN = 0.2;
const S_MAX = 5.0;
const SWEEP_DEG = 270;
const PX_FULL = 200;

function Dial({ label, norm, text, color, onNorm, slot }) {
  const dragRef = useRef(null);
  const angle = -SWEEP_DEG / 2 + norm * SWEEP_DEG;
  return (
    <div style={{ textAlign: 'center', fontFamily: 'monospace' }}>
      <div
        data-slot={slot}
        role="slider"
        aria-label={label}
        aria-valuenow={Math.round(norm * 100)}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture?.(e.pointerId);
          dragRef.current = { y: e.clientY, n: norm };
        }}
        onPointerMove={(e) => {
          const d = dragRef.current;
          if (!d) return;
          onNorm(clamp(d.n + (d.y - e.clientY) / PX_FULL, 0, 1));
        }}
        onPointerUp={(e) => { dragRef.current = null; e.currentTarget.releasePointerCapture?.(e.pointerId); }}
        onPointerCancel={() => { dragRef.current = null; }}
        style={{
          position: 'relative', width: 56, height: 56, borderRadius: '50%', cursor: 'ns-resize', touchAction: 'none',
          background: 'radial-gradient(circle at 35% 30%, #2c3a57, #161d2a)', border: `1px solid ${color}`,
          boxShadow: `0 0 8px ${color}55, inset 0 2px 4px rgba(0,0,0,0.6)`, margin: '0 auto',
        }}
      >
        <div style={{
          position: 'absolute', left: '50%', top: 4, width: 3, height: 20, marginLeft: -1.5, background: color,
          borderRadius: 2, transformOrigin: '50% 24px', transform: `rotate(${angle}deg)`, boxShadow: `0 0 6px ${color}`,
        }} />
      </div>
      <div style={{ fontSize: 9, color: '#5b6b8c', marginTop: 4 }}>{label}</div>
      <div style={{ fontSize: 11, color }}>{text}</div>
    </div>
  );
}

export function PitchCenterAperture({ minHz, maxHz, onChange, 'data-slot': dataSlot = 'gam-ctr' }) {
  const center = centerHz(minHz, maxHz);
  const span = spanOctaves(minHz, maxHz);
  const cNorm = clamp(Math.log(center / C_MIN) / Math.log(C_MAX / C_MIN), 0, 1);
  const sNorm = clamp((span - S_MIN) / (S_MAX - S_MIN), 0, 1);

  const emit = (c, s) => {
    const r = fromCenterSpan(c, s);
    onChange({ minHz: clamp(r.minHz, PITCH_FLOOR_HZ, PITCH_CEIL_HZ), maxHz: clamp(r.maxHz, PITCH_FLOOR_HZ, PITCH_CEIL_HZ) });
  };

  return (
    <div data-slot={dataSlot} style={{ display: 'flex', gap: 24, justifyContent: 'center' }}>
      <Dial
        slot={`${dataSlot}-center`} label="CENTER" color="#00e5ff" norm={cNorm} text={fmtHz(center)}
        onNorm={(n) => emit(C_MIN * Math.pow(C_MAX / C_MIN, n), span)}
      />
      <Dial
        slot={`${dataSlot}-aperture`} label="APERTURE" color="#ff9d00" norm={sNorm} text={`${span.toFixed(2)} Oct`}
        onNorm={(n) => emit(center, S_MIN + n * (S_MAX - S_MIN))}
      />
    </div>
  );
}

export default PitchCenterAperture;
