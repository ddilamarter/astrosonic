import React, { useRef } from 'react';
import { clamp, hzToPct, pctToHz, PITCH_FLOOR_HZ, PITCH_CEIL_HZ, fmtHz } from '../../utils/pitchMath.js';

const W = 260;
const H = 160;

export function PitchScope({ minHz, maxHz, onChange, 'data-slot': dataSlot = 'gam-scp' }) {
  const svgRef = useRef(null);
  const dragRef = useRef(null);

  const hzAt = (clientY) => {
    const rect = svgRef.current.getBoundingClientRect();
    return pctToHz(1 - (clientY - rect.top) / (rect.height || 1));
  };

  const move = (e) => {
    const which = dragRef.current;
    if (!which || !onChange) return;
    const hz = hzAt(e.clientY);
    if (which === 'min') onChange({ minHz: clamp(hz, PITCH_FLOOR_HZ, maxHz / 1.05), maxHz });
    else onChange({ minHz, maxHz: clamp(hz, minHz * 1.05, PITCH_CEIL_HZ) });
  };

  const down = (which) => (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = which;
  };
  const up = (e) => {
    dragRef.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };

  const yMax = (1 - hzToPct(maxHz)) * H;
  const yMin = (1 - hzToPct(minHz)) * H;

  let path = '';
  for (let x = 0; x <= W; x += 2) {
    const y = H / 2 + Math.sin(x / 9) * 22 * Math.sin(x / 55 + 1);
    path += `${x === 0 ? 'M' : 'L'}${x},${y.toFixed(1)} `;
  }

  const line = (which, y, color) => (
    <g key={which}>
      <line x1={0} x2={W} y1={y} y2={y} stroke={color} strokeWidth={1} />
      <rect
        data-slot={`${dataSlot}-${which}`}
        x={0} y={y - 8} width={W} height={16} fill="transparent"
        style={{ cursor: 'ns-resize', touchAction: 'none' }}
        onPointerDown={down(which)} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      />
      <text x={4} y={which === 'max' ? y + 11 : y - 3} fill={color} fontSize={9} fontFamily="monospace">
        {fmtHz(which === 'max' ? maxHz : minHz)}
      </text>
    </g>
  );

  return (
    <div data-slot={dataSlot} data-min-hz={Math.round(minHz)} data-max-hz={Math.round(maxHz)} style={{ userSelect: 'none' }}>
      <svg ref={svgRef} width={W} height={H} style={{ background: '#06080d', border: '1px solid #2c3a57', borderRadius: 4, display: 'block' }}>
        <rect x={0} y={0} width={W} height={yMax} fill="rgba(0,0,0,0.55)" />
        <rect x={0} y={yMin} width={W} height={Math.max(0, H - yMin)} fill="rgba(0,0,0,0.55)" />
        <rect x={0} y={yMax} width={W} height={Math.max(0, yMin - yMax)} fill="rgba(0,229,255,0.08)" />
        <path d={path} fill="none" stroke="#00e5ff" strokeWidth={1.5} />
        {line('max', yMax, '#ff9d00')}
        {line('min', yMin, '#00e5ff')}
      </svg>
    </div>
  );
}

export default PitchScope;
