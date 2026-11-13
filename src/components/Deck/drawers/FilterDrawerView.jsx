import React from 'react';
import { DrawerFader, useModuleDrawerState } from '../ModuleDrawerViews';
import { VolcaShaperSplit } from '../VolcaShaperSplit.jsx';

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
      <DrawerFader paramKey="cutoff" label="Base Cutoff (Floor)" value={p.cutoff} min={20} max={5000} step={10} defaultValue={2500} unit=" Hz" onChange={(v) => s('cutoff', v)} />
      <DrawerFader paramKey="resonance" label="Resonance (Q)" value={p.resonance} displayValue={Number(p.resonance).toFixed(1)} min={0.1} max={10} step={0.1} defaultValue={1.5} onChange={(v) => s('resonance', v)} />
    </>
  );
}
