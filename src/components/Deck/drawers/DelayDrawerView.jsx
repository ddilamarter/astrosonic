import React from 'react';
import { DrawerFader, useModuleDrawerState } from '../ModuleDrawerViews';
import { VolcaShaperSplit } from '../VolcaShaperSplit.jsx';

export function DelayDrawerView() {
  return <VolcaShaperSplit moduleName="delay"><DelayControls /></VolcaShaperSplit>;
}

function DelayControls() {
  const { mm, set } = useModuleDrawerState();
  const p = { enabled: false, time: '1/8', feedback: 30, mix: 0, ...(mm.delay || {}) };
  const s = (k, v) => set('delay', k, v);
  return (
    <>
      <div className="mode-dropdown-bar">
        <span className="mode-dropdown-label">Time</span>
        <select value={p.time} onChange={(e) => s('time', e.target.value)}>
          <option value="1/16">1/16 (Sixteenth)</option>
          <option value="1/8">1/8 (Eighth)</option>
          <option value="1/8D">1/8D (Dotted Eighth)</option>
          <option value="1/4">1/4 (Quarter)</option>
          <option value="1/2">1/2 (Half)</option>
        </select>
      </div>
      <DrawerFader paramKey="feedback" label="Feedback" value={p.feedback} min={0} max={88} defaultValue={30} unit="%" onChange={(v) => s('feedback', v)} />
      <DrawerFader paramKey="mix" label="Mix" value={p.mix} min={0} max={100} defaultValue={0} unit="%" onChange={(v) => s('mix', v)} />
    </>
  );
}
