import React from 'react';
import { DrawerFader, useModuleDrawerState } from '../ModuleDrawerViews';
import { ShaperSplit } from '../ShaperSplit.jsx';

export function DensityDrawerView() {
  return <ShaperSplit moduleName="density"><DensityControls /></ShaperSplit>;
}

function DensityControls() {
  const { mm, set } = useModuleDrawerState();
  const p = { enabled: true, rate: 4, subdivision: '1/16', depth: 75, grid: 8, gate: 50, thresh: 20, ...(mm.density || {}) };
  const s = (k, v) => set('density', k, v);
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
      <DrawerFader paramKey="depth" gestureKey="density" label="Peak Accent" value={p.depth} min={0} max={100} defaultValue={75} unit="%" onChange={(v) => s('depth', v)} />
      <DrawerFader paramKey="gate" gestureKey="density" label="Gate Length" value={p.gate} min={10} max={95} defaultValue={50} unit="%" onChange={(v) => s('gate', v)} />
      <DrawerFader paramKey="thresh" gestureKey="density" label="Activity Threshold" value={p.thresh} min={0} max={90} defaultValue={20} unit="%" onChange={(v) => s('thresh', v)} />
    </>
  );
}
