import React from 'react';
import { DrawerFader, useModuleDrawerState } from '../ModuleDrawerViews';
import { VolcaShaperSplit } from '../VolcaShaperSplit.jsx';

export function PanDrawerView() {
  return <VolcaShaperSplit moduleName="pan"><PanControls /></VolcaShaperSplit>;
}

function PanControls() {
  const { mm, set } = useModuleDrawerState();
  const p = { enabled: true, spread: 50, orbit: false, depth: 100, offset: 0, mode: 'data', ...(mm.pan || {}) };
  const s = (k, v) => set('pan', k, v);
  return (
    <>
      <div className="mode-dropdown-bar">
        <span className="mode-dropdown-label">Mode</span>
        <select value={p.mode} onChange={(e) => s('mode', e.target.value)}>
          <option value="transit">Transit Sweep (Left ➔ Right)</option>
          <option value="orbit">Cosmic Orbit (L ↔ R Pendulum)</option>
          <option value="data">Dynamic Flux (Modulated by Data)</option>
        </select>
      </div>
      <DrawerFader paramKey="depth" label="Modulation Depth" value={p.depth} min={0} max={100} defaultValue={100} unit="%" onChange={(v) => s('depth', v)} />
      <DrawerFader paramKey="offset" label="Center Offset" value={p.offset} displayValue={`${p.offset}% (${p.offset === 0 ? 'Center' : p.offset < 0 ? 'Left' : 'Right'})`} min={-100} max={100} defaultValue={0} onChange={(v) => s('offset', v)} />
    </>
  );
}
