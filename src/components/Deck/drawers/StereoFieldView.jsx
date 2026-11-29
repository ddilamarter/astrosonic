import React from 'react';
import { DrawerFader, useModuleDrawerState } from '../ModuleDrawerViews';
import { ShaperSplit } from '../ShaperSplit.jsx';
import { L2CorridorSlider, corridorTargetNorms } from '../../Primitives/L2CorridorSlider.jsx';

export function StereoFieldView() {
  return <ShaperSplit moduleName="pan"><StereoFieldControls /></ShaperSplit>;
}

function StereoFieldControls() {
  const { mm, set } = useModuleDrawerState();
  const p = { enabled: true, panLeft: -50, panRight: 50, mode: 'data', ...(mm.pan || {}) };
  if (!['data', 'widen', 'orbit'].includes(p.mode)) p.mode = 'data';
  const s = (k, v) => set('pan', k, v);
  return (
    <>
      <div className="mode-dropdown-bar">
        <span className="mode-dropdown-label">Mode</span>
        <select value={p.mode} onChange={(e) => s('mode', e.target.value)}>
          <option value="data">DATA (Telemetry Flux Position)</option>
          <option value="widen">MID WIDEN (Mono-Safe Spectral Widener)</option>
          <option value="orbit">ORBIT (Spatial Pendulum)</option>
        </select>
      </div>
      <L2CorridorSlider
        scale="linear"
        low={p.panLeft}
        high={p.panRight}
        lowDefault={-50}
        highDefault={50}
        rangeMin={-100}
        rangeMax={100}
        lowLabel="L"
        highLabel="R"
        title="STEREO CORRIDOR"
        ariaLow="Stereo corridor LEFT"
        ariaHigh="Stereo corridor RIGHT"
        lowParamKey="panLeft"
        gestureKey="pan"
        highParamKey="panRight"
        onLowChange={(v) => s('panLeft', Math.min(v, p.panRight))}
        onHighChange={(v) => s('panRight', Math.max(v, p.panLeft))}
        {...corridorTargetNorms({ scale: 'linear', low: p.panLeft, high: p.panRight, rangeMin: -100, rangeMax: 100, shaper: p.soundShaper, symmetric: true })}
        anchorNorm={((p.panLeft + p.panRight) / 2 + 100) / 200}
        dataSlotPrefix="c2-pan-corridor"
        slots={{ track: 'c2-pan-track', high: 'c2-pan-high', highSlot: 'c2-drawer-fader', pip: 'c2-pan-pip', pipSnap: 'c2-pan-pip-snap' }}
      />
    </>
  );
}
