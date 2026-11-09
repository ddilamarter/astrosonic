import React, { useRef } from 'react';

const STEPS = [
  { key: 'HI', range: '1.2 kHz – 5.0 kHz' },
  { key: 'MID', range: '320 Hz – 1.2 kHz' },
  { key: 'BAS', range: '80 Hz – 320 Hz' },
  { key: 'SUB', range: '20 Hz – 80 Hz' },
];

const TRACK_H = 168;
const STEP_H = TRACK_H / 3;
const CAP_H = 20;

export function OctaveFader({ value = 'MID', onChange, 'data-slot': dataSlot = 'pitch-fdr' }) {
  const trackRef = useRef(null);
  const dragging = useRef(false);

  const idx = Math.max(0, STEPS.findIndex((s) => s.key === value));
  const capTop = idx * STEP_H;

  const pick = (clientY) => {
    const rect = trackRef.current.getBoundingClientRect();
    const y = Math.max(0, Math.min(TRACK_H, clientY - rect.top));
    const next = STEPS[Math.round(y / STEP_H)].key;
    if (next !== value && onChange) onChange(next);
  };

  const onPointerDown = (e) => {
    dragging.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pick(e.clientY);
  };
  const onPointerMove = (e) => {
    if (dragging.current) pick(e.clientY);
  };
  const onPointerUp = (e) => {
    dragging.current = false;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };

  return (
    <div
      data-slot={dataSlot}
      data-value={value}
      style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'center', gap: 10, padding: `${CAP_H / 2}px 0`, userSelect: 'none' }}
    >
      <div style={{ position: 'relative', height: TRACK_H, width: 40 }}>
        {STEPS.map((s, i) => (
          <button
            key={s.key}
            type="button"
            data-slot={`${dataSlot}-${s.key}`}
            onClick={() => onChange && onChange(s.key)}
            style={{
              position: 'absolute',
              right: 0,
              top: i * STEP_H - 9,
              height: 18,
              padding: 0,
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              fontFamily: 'monospace',
              fontSize: 10,
              fontWeight: 700,
              color: s.key === value ? '#00e5ff' : '#5b6b8c',
            }}
          >
            {s.key}
            <span style={{ width: 8, height: 2, background: s.key === value ? '#00e5ff' : '#2c3a57' }} />
          </button>
        ))}
      </div>

      <div
        ref={trackRef}
        role="slider"
        aria-label="Octave fader"
        aria-valuetext={value}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{
          position: 'relative',
          width: 28,
          height: TRACK_H,
          cursor: 'ns-resize',
          touchAction: 'none',
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: 12,
            top: 0,
            width: 4,
            height: TRACK_H,
            background: '#06080d',
            border: '1px solid #2c3a57',
            borderRadius: 2,
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: capTop - CAP_H / 2,
            width: 28,
            height: CAP_H,
            borderRadius: 3,
            background: 'linear-gradient(#3a4a70, #1d2740)',
            border: '1px solid #00e5ff',
            boxShadow: '0 0 8px rgba(0,229,255,0.6), 0 3px 5px rgba(0,0,0,0.7)',
            transition: 'top 100ms ease-out',
          }}
        >
          <div style={{ margin: '8px 3px 0', height: 2, background: '#00e5ff' }} />
        </div>
      </div>

      <div style={{ position: 'relative', height: TRACK_H, width: 84 }}>
        {STEPS.map((s, i) => (
          <div
            key={s.key}
            data-slot={`${dataSlot}-range-${s.key}`}
            style={{
              position: 'absolute',
              left: 0,
              top: i * STEP_H - 7,
              fontFamily: 'monospace',
              fontSize: 10,
              whiteSpace: 'nowrap',
              color: s.key === value ? '#00e5ff' : '#3a4767',
              textShadow: s.key === value ? '0 0 6px #00e5ff' : 'none',
            }}
          >
            {s.range}
          </div>
        ))}
      </div>
    </div>
  );
}

export default OctaveFader;
