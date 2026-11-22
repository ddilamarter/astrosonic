import React, { useEffect, useRef } from 'react';
import { PITCH_CEIL_HZ, PITCH_FLOOR_HZ, clamp, closestPreset, fmtHz, hzToPct, pctToHz } from '../../../utils/pitchMath.js';

const FLOOR_COLOR = '#00e5ff';
const CEIL_COLOR = '#ff9d00';

// Full-width telemetry scope with in-situ L2-GAM-SCP floor/ceiling curtain lines.
export function SanitizerScope({ raw, prepared, floorHz, ceilHz, onRange, height = 128 }) {
  const canvasRef = useRef(null);
  const wrapRef = useRef(null);
  const dragRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
    if (!ctx) return;
    const { width: w, height: h } = canvas;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#06080d';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(148,163,184,0.12)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(0, (h * i) / 4);
      ctx.lineTo(w, (h * i) / 4);
      ctx.stroke();
    }
    const trace = (data, color, width, glow) => {
      if (!data.length) return;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.shadowColor = glow || 'transparent';
      ctx.shadowBlur = glow ? 10 : 0;
      ctx.beginPath();
      data.forEach((v, i) => {
        const x = (i / Math.max(1, data.length - 1)) * w;
        const y = h - 8 - v * (h - 16);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.restore();
    };
    trace(raw, '#3a4a70', 1.5);
    trace(prepared, '#00e5ff', 2, '#00e5ff');
  }, [raw, prepared]);

  const hzAt = (clientY) => {
    const rect = wrapRef.current.getBoundingClientRect();
    return pctToHz(1 - (clientY - rect.top) / (rect.height || 1));
  };

  const move = (e) => {
    const which = dragRef.current;
    if (!which || !onRange) return;
    const hz = hzAt(e.clientY);
    const next =
      which === 'floor'
        ? { floorHz: clamp(hz, PITCH_FLOOR_HZ, ceilHz / 1.05), ceilHz }
        : { floorHz, ceilHz: clamp(hz, floorHz * 1.05, PITCH_CEIL_HZ) };
    onRange({ ...next, octave: closestPreset(next.floorHz, next.ceilHz) });
  };
  const down = (which) => (e) => {
    if (e.currentTarget.setPointerCapture) {
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
    }
    dragRef.current = which;
  };
  const up = () => {
    dragRef.current = null;
  };

  const yCeil = (1 - hzToPct(ceilHz)) * 100;
  const yFloor = (1 - hzToPct(floorHz)) * 100;

  const curtain = (which, y, color, hz, tagBelow) => (
    <div
      key={which}
      data-slot={`scope-${which}`}
      data-hz={Math.round(hz)}
      onPointerDown={down(which)}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: `${y}%`,
        height: 16,
        marginTop: -8,
        cursor: 'ns-resize',
        touchAction: 'none'
      }}
    >
      <div style={{ position: 'absolute', left: 0, right: 0, top: 7, height: 2, background: color, boxShadow: `0 0 6px ${color}` }} />
      <span
        data-slot={`scope-${which}-tag`}
        style={{
          position: 'absolute',
          left: 6,
          top: tagBelow ? 10 : -4,
          fontFamily: 'monospace',
          fontSize: 10,
          fontWeight: 700,
          color,
          background: 'rgba(6,8,13,0.85)',
          padding: '0 4px',
          borderRadius: 2
        }}
      >
        {which === 'ceiling' ? 'CEIL' : 'FLOOR'} {fmtHz(hz)}
      </span>
      <div
        data-slot={`scope-${which}-handle`}
        style={{
          position: 'absolute',
          right: 8,
          top: 2,
          width: 28,
          height: 12,
          borderRadius: 3,
          background: '#161e2e',
          border: `1px solid ${color}`,
          boxShadow: `0 0 6px ${color}`
        }}
      />
    </div>
  );

  return (
    <div
      ref={wrapRef}
      data-slot="sanitizer-scope-wrap"
      data-floor-hz={Math.round(floorHz)}
      data-ceil-hz={Math.round(ceilHz)}
      style={{
        position: 'relative',
        width: '100%',
        height,
        flexShrink: 0,
        userSelect: 'none',
        border: '1px solid #2c3a57',
        borderRadius: 4,
        overflow: 'hidden',
        background: '#06080d'
      }}
    >
      <canvas
        ref={canvasRef}
        width={1200}
        height={height}
        data-slot="sanitizer-scope"
        style={{ width: '100%', height, display: 'block' }}
      />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: `${yCeil}%`, background: 'rgba(0,0,0,0.55)', pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: `${yFloor}%`, bottom: 0, background: 'rgba(0,0,0,0.55)', pointerEvents: 'none' }} />
      {curtain('ceiling', yCeil, CEIL_COLOR, ceilHz, false)}
      {curtain('floor', yFloor, FLOOR_COLOR, floorHz, true)}
    </div>
  );
}

export default SanitizerScope;
