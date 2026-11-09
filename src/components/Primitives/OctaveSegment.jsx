import React from 'react';

export const OCTAVES = ['SUB', 'BAS', 'MID', 'HI'];

export function OctaveSegment({ value = 'MID', onChange, 'data-slot': dataSlot = 'pitch-seg' }) {
  return (
    <div
      data-slot={dataSlot}
      data-value={value}
      role="radiogroup"
      aria-label="Octave segment selector"
      style={{
        display: 'flex',
        gap: 4,
        padding: 4,
        background: '#06080d',
        border: '1px solid #2c3a57',
        borderRadius: 6,
      }}
    >
      {OCTAVES.map((oct) => {
        const active = oct === value;
        return (
          <button
            key={oct}
            type="button"
            role="radio"
            aria-checked={active}
            data-slot={`${dataSlot}-${oct}`}
            onClick={() => onChange && onChange(oct)}
            style={{
              flex: 1,
              minWidth: 40,
              height: 40,
              fontFamily: 'monospace',
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: 1,
              cursor: 'pointer',
              borderRadius: 4,
              border: `1px solid ${active ? '#00e5ff' : '#2c3a57'}`,
              background: active ? '#06222b' : '#141b2b',
              color: active ? '#00e5ff' : '#5b6b8c',
              boxShadow: active
                ? '0 0 10px #00e5ff, inset 0 0 8px rgba(0,229,255,0.35)'
                : 'inset 0 2px 3px rgba(0,0,0,0.6)',
              transform: active ? 'translateY(1px)' : 'none',
            }}
          >
            {oct}
          </button>
        );
      })}
    </div>
  );
}

export default OctaveSegment;
