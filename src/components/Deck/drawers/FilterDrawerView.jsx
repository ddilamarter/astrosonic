import React, { useRef } from 'react';
import { DrawerFader, useModuleDrawerState } from '../ModuleDrawerViews';
import { VolcaShaperSplit } from '../VolcaShaperSplit.jsx';

const CORRIDOR_MIN_HZ = 65;
const CORRIDOR_MAX_HZ = 5000;
const CORRIDOR_LOW_CEIL_HZ = 4900;
const CORRIDOR_MIN_SPAN_HZ = 40;

const hzToPos = (hz) => Math.log(hz / CORRIDOR_MIN_HZ) / Math.log(CORRIDOR_MAX_HZ / CORRIDOR_MIN_HZ);
const posToHz = (pos) => CORRIDOR_MIN_HZ * Math.pow(CORRIDOR_MAX_HZ / CORRIDOR_MIN_HZ, pos);
const fmtHz = (hz) => (hz >= 1000 ? `${(hz / 1000).toFixed(1)} kHz` : `${Math.round(hz)} Hz`);

// Visual Vocal Sweep Corridor: log-scaled LOW / HIGH range handles across 65 Hz - 5 kHz.
export function VocalSweepCorridor({ low, high, onLowChange, onHighChange }) {
  const lowRef = useRef(null);
  const highRef = useRef(null);
  const lowHz = Math.max(CORRIDOR_MIN_HZ, Math.min(CORRIDOR_LOW_CEIL_HZ, Number(low) || 2500));
  const highHz = Math.max(lowHz + CORRIDOR_MIN_SPAN_HZ, Math.min(CORRIDOR_MAX_HZ, Number(high) || 3400));
  const lowPos = hzToPos(lowHz);
  const highPos = hzToPos(highHz);
  const handleStyle = { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', margin: 0, appearance: 'none', background: 'transparent', pointerEvents: 'none' };
  // The handle nearest the pointer's X rises to z-30 so LOW stays grabbable even when it sits under HIGH.
  const raiseNearestHandle = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const x = (e.clientX - rect.left) / rect.width;
    let pickLow;
    if (x >= highPos) pickLow = false;
    else if (x <= lowPos) pickLow = true;
    else pickLow = (x - lowPos) <= (highPos - x);
    if (lowRef.current) lowRef.current.style.zIndex = pickLow ? '30' : '20';
    if (highRef.current) highRef.current.style.zIndex = pickLow ? '20' : '30';
  };
  return (
    <div data-slot="c2-sweep-corridor" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-mono font-bold tracking-wider uppercase text-cyan-300 whitespace-nowrap">
          CORRIDOR (65–5k)
        </span>
        <span className="text-[10px] font-mono font-bold text-slate-300 whitespace-nowrap">
          LOW: {fmtHz(lowHz)} · HIGH: {fmtHz(highHz)}
        </span>
      </div>
      <div
        className="relative h-6"
        style={{ width: '100%' }}
        data-slot="c2-sweep-track"
        onPointerDown={raiseNearestHandle}
        onPointerMove={raiseNearestHandle}
      >
        <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-1.5 rounded-full" style={{ background: 'var(--border)' }} />
        <div
          className="absolute top-1/2 -translate-y-1/2 h-1.5 rounded-full"
          style={{ left: `${lowPos * 100}%`, width: `${(highPos - lowPos) * 100}%`, background: 'var(--accent)' }}
        />
        <input
          ref={lowRef}
          type="range"
          aria-label="Sweep corridor LOW"
          data-slot="c2-drawer-fader"
          data-param-key="cutoff"
          min={0}
          max={1000}
          step={1}
          value={Math.round(lowPos * 1000)}
          onChange={(e) => onLowChange(Math.min(CORRIDOR_LOW_CEIL_HZ, Math.round(posToHz(Number(e.target.value) / 1000))))}
          className="pointer-events-none absolute inset-0 w-full h-full appearance-none bg-transparent [&::-webkit-slider-thumb]:pointer-events-auto [&::-moz-range-thumb]:pointer-events-auto"
          style={{ ...handleStyle, zIndex: 20 }}
        />
        <input
          ref={highRef}
          type="range"
          aria-label="Sweep corridor HIGH"
          data-slot="c2-sweep-high"
          min={0}
          max={1000}
          step={1}
          value={Math.round(highPos * 1000)}
          onChange={(e) => onHighChange(Math.min(CORRIDOR_MAX_HZ, Math.max(lowHz + CORRIDOR_MIN_SPAN_HZ, Math.round(posToHz(Number(e.target.value) / 1000)))))}
          className="pointer-events-none absolute inset-0 w-full h-full appearance-none bg-transparent [&::-webkit-slider-thumb]:pointer-events-auto [&::-moz-range-thumb]:pointer-events-auto"
          style={{ ...handleStyle, zIndex: 20 }}
        />
      </div>
    </div>
  );
}

export function FilterDrawerView() {
  return <VolcaShaperSplit moduleName="filter"><FilterControls /></VolcaShaperSplit>;
}

function FilterControls() {
  const { mm, set } = useModuleDrawerState();
  const p = { enabled: true, cutoff: 2500, resonance: 1.5, depth: 50, mode: 'lowpass', ...(mm.filter || {}) };
  const s = (k, v) => set('filter', k, v);
  return (
    <>
      <div className="mode-dropdown-bar" data-slot="c2-drawer-mode" data-param-key="mode">
        <span className="mode-dropdown-label">Mode</span>
        <select value={p.mode || 'lowpass'} onChange={(e) => s('mode', e.target.value)}>
          <option value="lowpass">Lowpass</option>
          <option value="bandpass">Bandpass</option>
          <option value="highpass">Highpass</option>
        </select>
      </div>
      <VocalSweepCorridor low={p.cutoff} high={p.cutoffHigh ?? 3400} onLowChange={(v) => s('cutoff', v)} onHighChange={(v) => s('cutoffHigh', v)} />
      <DrawerFader paramKey="resonance" label="Resonance (Q)" value={p.resonance} displayValue={Number(p.resonance).toFixed(1)} min={0.1} max={10} step={0.1} defaultValue={1.5} onChange={(v) => s('resonance', v)} />
    </>
  );
}
