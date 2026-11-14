import React from 'react';
import { DrawerFader, useModuleDrawerState } from '../ModuleDrawerViews';
import { VolcaShaperSplit } from '../VolcaShaperSplit.jsx';

export function DensityDrawerView() {
  return <VolcaShaperSplit moduleName="density"><DensityControls /></VolcaShaperSplit>;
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
          <option value={4}>1/4 Note (Beat Pulse)</option>
          <option value={8}>1/8 Note (Groove)</option>
          <option value={16}>1/16 Note (Fast Step)</option>
          <option value={32}>1/32 Note (Roll)</option>
        </select>
      </div>
      <DrawerFader paramKey="depth" label="Modulation Depth (Ratchet)" value={p.depth} min={0} max={100} defaultValue={75} unit="%" onChange={(v) => s('depth', v)} />
      <DrawerFader paramKey="gate" label="Gate Length" value={p.gate} min={10} max={95} defaultValue={50} unit="%" onChange={(v) => s('gate', v)} />
      <DrawerFader paramKey="thresh" label="Activity Threshold" value={p.thresh} min={0} max={90} defaultValue={20} unit="%" onChange={(v) => s('thresh', v)} />
    </>
  );
}
