import React from 'react';
import { DrawerFader, useModuleDrawerState } from '../ModuleDrawerViews';
import { ShaperSplit } from '../ShaperSplit.jsx';
import { filterPipCount } from '../../../dsp/soundShaperEngine.js';
import { L2CorridorSlider, corridorTargetNorms } from '../../Primitives/L2CorridorSlider.jsx';

// 05 FILTER corridor (log 65 Hz - 5 kHz). The canonical primitive lives in Primitives/L2CorridorSlider.jsx.
// Resting origin of the ghost needle on the log track: LOW edge when TALK DEPTH >= 0, HIGH edge when < 0.
const FILTER_LOG_MIN_HZ = 65;
const FILTER_LOG_MAX_HZ = 5000;
export function filterRestingAnchorNorm(shaper, low, high) {
  const edgeHz = Number(shaper?.depth ?? 0) >= 0 ? low : high;
  const hz = Math.max(FILTER_LOG_MIN_HZ, Math.min(FILTER_LOG_MAX_HZ, Number(edgeHz) || FILTER_LOG_MIN_HZ));
  return Math.log(hz / FILTER_LOG_MIN_HZ) / Math.log(FILTER_LOG_MAX_HZ / FILTER_LOG_MIN_HZ);
}
export function VocalSweepCorridor({ low, high, onLowChange, onHighChange, pipCount = 8, pipSnap = false, onPipSnapToggle, targetMinNorm = null, targetMaxNorm = null, anchorNorm = null }) {
  return (
    <L2CorridorSlider
      scale="log"
      low={low}
      high={high}
      anchorNorm={anchorNorm}
      onLowChange={onLowChange}
      onHighChange={onHighChange}
      lowLabel="LOW"
      highLabel="HIGH"
      title="CORRIDOR (65–5k)"
      ariaLow="Sweep corridor LOW"
      ariaHigh="Sweep corridor HIGH"
      lowParamKey="cutoff"
      gestureKey="filter"
      highParamKey="cutoffHigh"
      pipCount={pipCount}
      pipSnap={pipSnap}
      onPipSnapToggle={onPipSnapToggle}
      targetMinNorm={targetMinNorm}
      targetMaxNorm={targetMaxNorm}
      showPipSnap
      dataSlotPrefix="c2-sweep-corridor"
      slots={{ track: 'c2-sweep-track', high: 'c2-sweep-high', highSlot: 'c2-drawer-fader', pip: 'c2-filter-pip', pipSnap: 'c2-filter-pip-snap' }}
    />
  );
}


export function FilterDrawerView() {
  return <ShaperSplit moduleName="filter"><FilterControls /></ShaperSplit>;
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
      <VocalSweepCorridor low={p.cutoff} high={p.cutoffHigh ?? 3400} onLowChange={(v) => s('cutoff', v)} onHighChange={(v) => s('cutoffHigh', v)} pipCount={filterPipCount(p.soundShaper)} pipSnap={Boolean(p.pipSnap)} onPipSnapToggle={() => s('pipSnap', !p.pipSnap)} anchorNorm={filterRestingAnchorNorm(p.soundShaper, p.cutoff, p.cutoffHigh ?? 3400)} {...corridorTargetNorms({ scale: 'log', low: p.cutoff, high: p.cutoffHigh ?? 3400, shaper: p.soundShaper })} />
      <DrawerFader paramKey="resonance" gestureKey="filter" label="Resonance (Q)" value={p.resonance} displayValue={Number(p.resonance).toFixed(1)} min={0.1} max={10} step={0.1} defaultValue={1.5} onChange={(v) => s('resonance', v)} />
    </>
  );
}
