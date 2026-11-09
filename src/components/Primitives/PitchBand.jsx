import React, { useRef } from 'react';

export const PITCH_MIN_HZ = 20;
export const PITCH_MAX_HZ = 12000;
const FLOOR_LIMITS = [20, 1000];
const CEIL_LIMITS = [100, 12000];
const LOG_SPAN = Math.log(PITCH_MAX_HZ / PITCH_MIN_HZ);

const hzToPct = (hz) => Math.max(0, Math.min(1, Math.log(hz / PITCH_MIN_HZ) / LOG_SPAN));
const pctToHz = (p) => PITCH_MIN_HZ * Math.exp(Math.max(0, Math.min(1, p)) * LOG_SPAN);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const formatHz = (hz) => (hz >= 1000 ? `${(hz / 1000).toFixed(2)} kHz` : `${Math.round(hz)} Hz`);

export function PitchBand({ minHz = 320, maxHz = 1200, onChange, 'data-slot': dataSlot = 'pitch-bnd' }) {
  const trackRef = useRef(null);
  const dragRef = useRef(null);

  const lo = hzToPct(minHz);
  const hi = hzToPct(maxHz);
  const octaves = Math.log2(Math.max(maxHz, 1) / Math.max(minHz, 1));

  const hzAt = (clientX) => {
    const rect = trackRef.current.getBoundingClientRect();
    return pctToHz((clientX - rect.left) / (rect.width || 1));
  };

  const move = (which, clientX) => {
    if (!onChange) return;
    const hz = hzAt(clientX);
    if (which === 'min') {
      const next = clamp(hz, FLOOR_LIMITS[0], Math.min(FLOOR_LIMITS[1], maxHz / 1.05));
      onChange({ minHz: Math.round(next), maxHz });
    } else {
      const next = clamp(hz, Math.max(CEIL_LIMITS[0], minHz * 1.05), CEIL_LIMITS[1]);
      onChange({ minHz, maxHz: Math.round(next) });
    }
  };

  const down = (which) => (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = which;
    e.stopPropagation();
  };
  const onMove = (e) => {
    if (dragRef.current) move(dragRef.current, e.clientX);
  };
  const up = (e) => {
    dragRef.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };

  const handle = (which, pct, label) => (
    <div
      data-slot={`${dataSlot}-${which}`}
      role="slider"
      aria-label={label}
      aria-valuemin={which === 'min' ? FLOOR_LIMITS[0] : CEIL_LIMITS[0]}
      aria-valuemax={which === 'min' ? FLOOR_LIMITS[1] : CEIL_LIMITS[1]}
      aria-valuenow={Math.round(which === 'min' ? minHz : maxHz)}
      onPointerDown={down(which)}
      onPointerMove={onMove}
      onPointerUp={up}
      onPointerCancel={up}
      style={{
        position: 'absolute',
        left: `${pct * 100}%`,
        top: 6,
        width: 14,
        height: 44,
        marginLeft: -7,
        borderRadius: 3,
        cursor: 'ew-resize',
        touchAction: 'none',
        background: 'linear-gradient(#2c3a57, #161d2a)',
        border: `1px solid ${which === 'min' ? '#00e5ff' : '#ff9d00'}`,
        boxShadow: `0 0 8px ${which === 'min' ? 'rgba(0,229,255,0.6)' : 'rgba(255,157,0,0.6)'}, 0 3px 5px rgba(0,0,0,0.7)`,
      }}
    />
  );

  return (
    <div
      data-slot={dataSlot}
      data-min-hz={Math.round(minHz)}
      data-max-hz={Math.round(maxHz)}
      style={{ width: '100%', fontFamily: 'monospace', userSelect: 'none' }}
    >
      <div ref={trackRef} style={{ position: 'relative', height: 56, margin: '0 8px' }}>
        <div
          style={{
            position: 'absolute', left: 0, right: 0, top: 20, height: 16,
            background: '#06080d', border: '1px solid #2c3a57', borderRadius: 3,
          }}
        />
        <div
          data-slot={`${dataSlot}-corridor`}
          style={{
            position: 'absolute', left: `${lo * 100}%`, width: `${Math.max(0, hi - lo) * 100}%`, top: 20, height: 16,
            background: 'rgba(0,229,255,0.28)', border: '1px solid #00e5ff', borderRadius: 3,
            boxShadow: '0 0 10px rgba(0,229,255,0.5)', overflow: 'hidden', whiteSpace: 'nowrap',
            fontSize: 9, lineHeight: '14px', color: '#00e5ff', textAlign: 'center',
          }}
        >
          ░░ ACTIVE DATA GAMUT ░░
        </div>
        {handle('min', lo, 'Pitch floor')}
        {handle('max', hi, 'Pitch ceiling')}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', margin: '0 8px', fontSize: 9, color: '#5b6b8c' }}>
        <span>20 Hz</span><span>200</span><span>2k</span><span>12k</span>
      </div>
      <div style={{ marginTop: 10, fontSize: 11, display: 'grid', gap: 2 }}>
        <div data-slot={`${dataSlot}-floor`} style={{ color: '#00e5ff' }}>FLOOR: [{Math.round(minHz)} Hz]</div>
        <div data-slot={`${dataSlot}-ceiling`} style={{ color: '#ff9d00' }}>CEILING: [{Math.round(maxHz)} Hz]</div>
        <div data-slot={`${dataSlot}-span`} style={{ color: '#00e5ff' }}>SPAN: [{octaves.toFixed(1)} Octaves]</div>
      </div>
    </div>
  );
}

export default PitchBand;
