import React from 'react';
import { OVERDRIVE_MODES, DEFAULT_OVERDRIVE_MODE, resolveOverdriveMode } from '../../../constants/overdrivePresets.js';
import { OVERDRIVE_DISPLAY } from '../../../constants/moduleRegistry.js';
import { DrawerFader, useModuleDrawerState } from '../ModuleDrawerViews';
import { VolcaShaperSplit } from '../VolcaShaperSplit.jsx';

export function OverdriveDrawerView() {
  return <VolcaShaperSplit moduleName="overdrive"><OverdriveControls /></VolcaShaperSplit>;
}

function OverdriveControls() {
  const { mm, set } = useModuleDrawerState();
  const p = { enabled: false, mode: DEFAULT_OVERDRIVE_MODE, drive: 15, tone: 800, warmth: 5, mix: 50, ...(mm.overdrive || {}) };
  const driveMode = resolveOverdriveMode(p.mode);
  const s = (k, v) => set('overdrive', k, v);
  return (
    <>
      <div className="mode-dropdown-bar">
        <span className="mode-dropdown-label">Mode</span>
        <select value={driveMode.id} onChange={(e) => s('mode', e.target.value)}>
          {OVERDRIVE_MODES.map((m) => (
            <option key={m.id} value={m.id}>{OVERDRIVE_DISPLAY[m.id]?.name || m.name}</option>
          ))}
        </select>
      </div>
      <DrawerFader paramKey="drive" label="Drive Amount" value={p.drive} min={0} max={100} defaultValue={50} unit="%" onChange={(v) => s('drive', v)} />
      <DrawerFader paramKey="tone" label="Mid Focus Sweep" value={p.tone} min={300} max={2500} step={50} defaultValue={800} unit=" Hz" onChange={(v) => s('tone', v)} />
      <DrawerFader paramKey="warmth" label="Harmonic Warmth (Even Order)" value={p.warmth} min={0} max={20} defaultValue={5} unit="%" onChange={(v) => s('warmth', v)} />
      <DrawerFader paramKey="mix" label="Dry / Wet Mix" value={p.mix} min={0} max={100} defaultValue={50} unit="%" onChange={(v) => s('mix', v)} />
    </>
  );
}
