import React from 'react';
import { OVERDRIVE_MODES, DEFAULT_OVERDRIVE_MODE, resolveOverdriveMode } from '../../../constants/overdrivePresets.js';
import { OVERDRIVE_DISPLAY } from '../../../constants/moduleRegistry.js';
import { DrawerFader, useModuleDrawerState } from '../ModuleDrawerViews';
import { ShaperSplit } from '../ShaperSplit.jsx';
import { L2CorridorSlider, corridorTargetNorms } from '../../Primitives/L2CorridorSlider.jsx';

export function OverdriveDrawerView() {
  return <ShaperSplit moduleName="overdrive"><OverdriveControls /></ShaperSplit>;
}

function OverdriveControls() {
  const { mm, set } = useModuleDrawerState();
  const p = { enabled: false, mode: DEFAULT_OVERDRIVE_MODE, driveMin: 15, driveMax: 85, tone: 800, warmth: 5, mix: 50, ...(mm.overdrive || {}) };
  const driveMode = resolveOverdriveMode(p.mode);
  const s = (k, v) => set('overdrive', k, v);
  return (
    <>
      <div className="mode-dropdown-bar">
        <span className="mode-dropdown-label">Mode</span>
        <select className="pr-7" value={driveMode.id} onChange={(e) => s('mode', e.target.value)}>
          {OVERDRIVE_MODES.map((m) => (
            <option key={m.id} value={m.id}>{OVERDRIVE_DISPLAY[m.id]?.name || m.name}</option>
          ))}
        </select>
      </div>
      <L2CorridorSlider
        scale="linear"
        low={p.driveMin}
        high={p.driveMax}
        lowDefault={15}
        highDefault={85}
        rangeMin={0}
        rangeMax={100}
        lowLabel="MIN"
        highLabel="MAX"
        title="DRIVE CORRIDOR"
        ariaLow="Drive corridor MIN"
        ariaHigh="Drive corridor MAX"
        lowParamKey="driveMin"
        highParamKey="driveMax"
        gestureKey="overdrive"
        onLowChange={(v) => s('driveMin', Math.min(v, p.driveMax))}
        onHighChange={(v) => s('driveMax', Math.max(v, p.driveMin))}
        {...corridorTargetNorms({ scale: 'linear', low: p.driveMin, high: p.driveMax, rangeMin: 0, rangeMax: 100, shaper: p.soundShaper })}
        anchorNorm={(Number(p.soundShaper?.depth ?? 0) >= 0 ? p.driveMin : p.driveMax) / 100}
        dataSlotPrefix="c2-drive-corridor"
        slots={{ track: 'c2-drive-track', high: 'c2-drive-high', highSlot: 'c2-drawer-fader', pip: 'c2-drive-pip', pipSnap: 'c2-drive-pip-snap' }}
      />
      <DrawerFader paramKey="tone" gestureKey="overdrive" label="Mid Focus Sweep" value={p.tone} min={300} max={2500} step={50} defaultValue={800} unit=" Hz" onChange={(v) => s('tone', v)} />
      <DrawerFader paramKey="warmth" gestureKey="overdrive" label="Harmonic Warmth (Even Order)" value={p.warmth} min={0} max={20} defaultValue={5} unit="%" onChange={(v) => s('warmth', v)} />
    </>
  );
}
