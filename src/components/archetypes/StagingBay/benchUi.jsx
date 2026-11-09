import React, { useEffect, useRef } from 'react';

export const CYAN = 'var(--accent, #22d3ee)';
export const AMBER = '#f59e0b';
export const RED = '#ef4444';

export const btn = {
  background: 'transparent',
  borderWidth: 1,
  borderStyle: 'solid',
  borderColor: 'var(--border, #374151)',
  color: 'var(--text-main, #e5e7eb)',
  padding: '2px 8px',
  fontSize: 11,
  fontFamily: 'monospace',
  cursor: 'pointer',
  borderRadius: 3
};
export const btnActive = { ...btn, borderColor: CYAN, color: CYAN };
export const inputStyle = {
  background: '#05080f',
  color: 'inherit',
  border: '1px solid var(--border, #374151)',
  fontSize: 12,
  padding: 3
};

export function ScopeCanvas({ raw, prepared }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
    if (!ctx) return;
    const { width: w, height: h } = canvas;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#05080f';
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
    trace(raw, '#64748b', 1.5);
    trace(prepared, '#22d3ee', 2, '#22d3ee');
  }, [raw, prepared]);
  return (
    <canvas
      ref={ref}
      width={720}
      height={100}
      data-slot="sanitizer-scope"
      style={{ width: '100%', height: 100, border: '1px solid var(--border, #374151)', borderRadius: 4, flexShrink: 0 }}
    />
  );
}

export function Tip({ text, slot = 'tip' }) {
  return (
    <span
      data-slot={slot}
      title={text}
      aria-label={text}
      tabIndex={0}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 14,
        height: 14,
        borderRadius: '50%',
        border: '1px solid #2c3a57',
        color: '#00e5ff',
        fontSize: 9,
        fontFamily: 'monospace',
        fontWeight: 700,
        cursor: 'help',
        flexShrink: 0
      }}
    >
      ?
    </span>
  );
}

export function Toggle({ on, onChange, label, slot }) {
  return (
    <button type="button" data-slot={slot} aria-pressed={on} onClick={() => onChange(!on)} style={on ? btnActive : btn}>
      {on ? '● ' : '○ '}
      {label}
    </button>
  );
}

export function PrepCard({ title, children, className }) {
  return (
    <div
      className={className}
      style={{
        background: 'var(--panel-bg, #0f172a)',
        border: '1px solid var(--border, #374151)',
        borderRadius: 4,
        padding: 8,
        display: 'flex',
        flexDirection: 'column',
        gap: 6
      }}
    >
      <div style={{ fontSize: 11, fontWeight: 700, color: CYAN, fontFamily: 'monospace' }}>{title}</div>
      {children}
    </div>
  );
}
