import React from 'react';
import { DrawerFader, useModuleDrawerState } from '../ModuleDrawerViews';
import { ShaperSplit } from '../ShaperSplit.jsx';
import { useAppStore, GROOVE_SLICE_OPTIONS, normalizeGrooveSteps, normalizeGrooveSlices } from '../../../store/useAppStore.js';

// One-Click Groove step cycle: normal -> accent -> rest -> ratchet -> normal
const GROOVE_STEP_NEXT = Object.freeze({ normal: 'accent', accent: 'rest', rest: 'ratchet', ratchet: 'normal' });
const GROOVE_STEP_LABEL = Object.freeze({ normal: '·', accent: 'ACC', rest: 'REST', ratchet: 'RAT' });

export function DensityDrawerView() {
  return <ShaperSplit moduleName="density"><DensityControls /></ShaperSplit>;
}

function DensityControls() {
  const { activeTrack, mm, set } = useModuleDrawerState();
  const generateTrackGroove = useAppStore((s) => s.generateTrackGroove);
  const p = { enabled: true, rate: 4, subdivision: '1/16', depth: 75, grid: 8, gate: 50, thresh: 20, shift: 0, ...(mm.density || {}) };
  const s = (k, v) => set('density', k, v);
  const steps = normalizeGrooveSteps(p.grooveSteps);
  const slices = normalizeGrooveSlices(p.grooveSlices);
  const locked = p.grooveLock === true;
  return (
    <>
      <div className="mode-dropdown-bar">
        <span className="mode-dropdown-label">Mode</span>
        <select value={p.grid} onChange={(e) => s('grid', Number(e.target.value))}>
          <option value={2}>1/2 (Half Note)</option>
          <option value={4}>1/4 (Quarter Note)</option>
          <option value={16 / 3}>1/8D (Dotted Eighth)</option>
          <option value={8}>1/8 (Eighth Note)</option>
          <option value={12}>1/8T (Eighth Triplet)</option>
          <option value={16}>1/16 (Sixteenth Note)</option>
          <option value={24}>1/16T (Sixteenth Triplet)</option>
          <option value={32}>1/32 (Thirty-Second Roll)</option>
        </select>
      </div>
      <div className="mode-dropdown-bar">
        <span className="mode-dropdown-label">Shift</span>
        <select data-slot="c2-rhythm-shift" value={Number(p.shift) || 0} onChange={(e) => s('shift', Number(e.target.value))}>
          <option value={0}>0 (None)</option>
          <option value={0.25}>1/16</option>
          <option value={0.5}>1/8</option>
          <option value={0.75}>1/8D</option>
          <option value={1}>1/4 (Backbeat)</option>
          <option value={2}>1/2 (Half Bar)</option>
        </select>
      </div>
      <div className="mode-dropdown-bar" data-slot="c2-rhythm-groove-bar">
        <button
          type="button"
          className="btn-hw btn-hw-sm"
          data-slot="c2-rhythm-groove-btn"
          disabled={!activeTrack || locked}
          title={locked ? 'Groove LOCK is on: unlock to generate a new groove' : 'Generate a new deterministic 8-step groove'}
          onClick={() => activeTrack && generateTrackGroove(activeTrack.id)}
        >
          [ 🎲 GROOVE ]
        </button>
        <button
          type="button"
          className={`btn-hw btn-hw-sm${locked ? ' is-active' : ''}`}
          data-slot="c2-rhythm-groove-lock"
          aria-pressed={locked}
          onClick={() => s('grooveLock', !locked)}
        >
          [ LOCK ]
        </button>
        <span className="mode-dropdown-label">Slices</span>
        <select data-slot="c2-rhythm-groove-slices" value={slices} onChange={(e) => s('grooveSlices', Number(e.target.value))}>
          {GROOVE_SLICE_OPTIONS.map((n) => (
            <option key={n} value={n}>{n === 0 ? '0 (Off)' : n}</option>
          ))}
        </select>
      </div>
      <div
        data-slot="c2-rhythm-groove-strip"
        style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: 4, margin: '6px 0' }}
      >
        {steps.map((st, i) => (
          <button
            key={i}
            type="button"
            className="btn-hw btn-hw-sm"
            data-slot="c2-rhythm-groove-step"
            data-step-index={i}
            data-step-state={st}
            aria-label={`Groove step ${i + 1}: ${st}`}
            title={`Step ${i + 1}: ${st} (click to cycle)`}
            onClick={() => s('grooveSteps', steps.map((v, j) => (j === i ? GROOVE_STEP_NEXT[v] : v)))}
          >
            {GROOVE_STEP_LABEL[st]}
          </button>
        ))}
      </div>
      <DrawerFader paramKey="depth" gestureKey="density" label="Peak Accent" value={p.depth} min={0} max={100} defaultValue={75} unit="%" onChange={(v) => s('depth', v)} />
      <DrawerFader paramKey="gate" gestureKey="density" label="Gate Length" value={p.gate} min={10} max={95} defaultValue={50} unit="%" onChange={(v) => s('gate', v)} />
      <DrawerFader paramKey="thresh" gestureKey="density" label="Activity Threshold" value={p.thresh} min={0} max={90} defaultValue={20} unit="%" onChange={(v) => s('thresh', v)} />
    </>
  );
}
