import React, { useRef } from 'react';
import { clamp, hzToPct, pctToHz, PITCH_FLOOR_HZ, PITCH_CEIL_HZ, fmtHz } from '../../utils/pitchMath.js';

const H = 220;

export function PitchTower({ minHz, maxHz, onChange, 'data-slot': dataSlot = 'gam-twr' }) {
  const trackRef = useRef(null);
  const dragRef = useRef(null);

  const hzAt = (clientY) => {
    const rect = trackRef.current.getBoundingClientRect();
    return pctToHz(1 - (clientY - rect.top) / (rect.height || 1));
  };

  const down = (which) => (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    e.stopPropagation();
    dragRef.current = {
      which,
      startHz: hzAt(e.clientY),
      minHz,
      maxHz,
    };
  };

  const move = (e) => {
    const d = dragRef.current;
    if (!d || !onChange) return;
    const hz = hzAt(e.clientY);
    if (d.which === 'min') {
      onChange({ minHz: clamp(hz, PITCH_FLOOR_HZ, maxHz / 1.05), maxHz });
    } else if (d.which === 'max') {
      onChange({ minHz, maxHz: clamp(hz, minHz * 1.05, PITCH_CEIL_HZ) });
    } else {
      const ratio = clamp(hz / d.startHz, PITCH_FLOOR_HZ / d.minHz, PITCH_CEIL_HZ / d.maxHz);
      onChange({ minHz: d.minHz * ratio, maxHz: d.maxHz * ratio });
    }
  };

  const up = (e) => {
    dragRef.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };

  const lo = hzToPct(minHz);
  const hi = hzToPct(maxHz);

  const thumb = (which, pct, color) => (
    <div
      data-slot={`${dataSlot}-${which}`}
      role="slider"
      aria-label={which === 'min' ? 'Pitch floor' : 'Pitch ceiling'}
      aria-valuenow={Math.round(which === 'min' ? minHz : maxHz)}
      onPointerDown={down(which)}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      style={{
        position: 'absolute', left: -6, right: -6, height: 12, top: `${(1 - pct) * 100}%`, marginTop: -6,
        cursor: 'ns-resize', touchAction: 'none', borderRadius: 3,
        background: 'linear-gradient(#2c3a57, #161d2a)', border: `1px solid ${color}`,
        boxShadow: `0 0 8px ${color}, 0 3px 5px rgba(0,0,0,0.7)`,
      }}
    />
  );

  return (
    <div data-slot={dataSlot} data-min-hz={Math.round(minHz)} data-max-hz={Math.round(maxHz)}
      style={{ display: 'flex', gap: 10, alignItems: 'center', fontFamily: 'monospace', userSelect: 'none' }}>
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: H, fontSize: 9, color: '#5b6b8c' }}>
        <span>12k</span><span>2k</span><span>200</span><span>20</span>
      </div>
      <div ref={trackRef} style={{ position: 'relative', width: 36, height: H, background: '#06080d', border: '1px solid #2c3a57', borderRadius: 4 }}>
        <div
          data-slot={`${dataSlot}-corridor`}
          onPointerDown={down('shift')}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          style={{
            position: 'absolute', left: 0, right: 0, top: `${(1 - hi) * 100}%`, height: `${Math.max(0, hi - lo) * 100}%`,
            background: 'rgba(0,229,255,0.25)', borderTop: '1px solid #ff9d00', borderBottom: '1px solid #00e5ff',
            cursor: 'grab', touchAction: 'none',
          }}
        />
        {thumb('max', hi, '#ff9d00')}
        {thumb('min', lo, '#00e5ff')}
      </div>
      <div style={{ fontSize: 10, display: 'grid', gap: 4 }}>
        <span style={{ color: '#ff9d00' }}>{fmtHz(maxHz)}</span>
        <span style={{ color: '#00e5ff' }}>{fmtHz(minHz)}</span>
      </div>
    </div>
  );
}

export default PitchTower;
