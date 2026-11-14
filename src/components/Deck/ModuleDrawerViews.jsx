import React from 'react';
import { useAppStore, TRACK_PALETTE } from '../../store/useAppStore.js';
import { SliderRow } from '../Common/SliderRow.jsx';
import { LabLauncher } from '../Primitives/LabLauncher.jsx';
import { OVERDRIVE_MODES, DEFAULT_OVERDRIVE_MODE, resolveOverdriveMode } from '../../constants/overdrivePresets.js';
import { EQ_TOPOLOGY_LABELS, OVERDRIVE_DISPLAY } from '../../constants/moduleRegistry.js';
import { VolcaShaperSplit } from './VolcaShaperSplit.jsx';

// Drawer control wrapper: tags a SliderRow with the canonical MODULE_BOM parameter key (layout-neutral).
export function DrawerFader({ paramKey, ...props }) {
  return (
    <div data-slot="c2-drawer-fader" data-param-key={paramKey} style={{ display: 'contents' }}>
      <SliderRow {...props} />
    </div>
  );
}

// Shared per-track module derivation (mirrors MappingDeck.jsx state merging exactly).
export function useModuleDrawerState() {
  const activeTrack = useAppStore((s) =>
    (s.tracks || []).find((t) => t.id === s.selectedTrackId) || (s.tracks || [])[0]
  );
  const activeColor = activeTrack?.color || TRACK_PALETTE[0];
  const sculpt = useAppStore((s) => s.sculpt);
  const updateSculpt = useAppStore((s) => s.updateSculpt);
  const updateTrackModule = useAppStore((s) => s.updateTrackModule);
  const mm = activeTrack?.mappingModules || {};
  const set = (mod, param, v) => updateTrackModule(activeTrack?.id, mod, param, v);
  return { activeTrack, activeColor, sculpt, updateSculpt, mm, set };
}

export function SculptDrawerView() {
  const { activeColor, sculpt, updateSculpt } = useModuleDrawerState();
  return (
    <>
      <DrawerFader paramKey="slewAttack" label="Attack Smoothing" value={sculpt.slewAttack} min={0} max={2000} step={10} defaultValue={100} unit=" ms" onChange={(slewAttack) => updateSculpt({ slewAttack })} />
      <SliderRow label="Decay Smoothing" value={sculpt.slewDecay} min={0} max={4000} step={10} defaultValue={500} unit=" ms" onChange={(slewDecay) => updateSculpt({ slewDecay })} />
      <div className="mode-dropdown-bar" style={{ marginTop: '12px' }}>
        <span className="mode-dropdown-label">Invert Curve</span>
        <button type="button" className="cyber-badge" role="switch" data-slot="c2-drawer-fader" data-param-key="invert" aria-checked={sculpt.invert} onClick={() => updateSculpt({ invert: !sculpt.invert })} style={{ cursor: 'pointer', color: sculpt.invert ? activeColor : 'var(--text-muted)' }}>
          {sculpt.invert ? 'INVERTED' : 'NORMAL'}
        </button>
      </div>
      <span className="param-desc">Flip data upside-down to create rhythmic ducking effects.</span>
    </>
  );
}

function PitchControls() {
  const { mm, set } = useModuleDrawerState();
  const p = { enabled: true, coarse: 0, fine: 0, snap: 0, register: 0, depth: 50, glide: 0, glideMode: 'glide', ...(mm.pitch || {}) };
  const s = (k, v) => set('pitch', k, v);
  return (
    <>
      <DrawerFader paramKey="depth" label="Modulation Depth" value={p.depth} min={0} max={100} defaultValue={50} unit="%" onChange={(v) => s('depth', v)} />
      <DrawerFader paramKey="register" label="Octave" value={p.register} displayValue={`${p.register > 0 ? '+' : ''}${p.register} (${p.register === 0 ? 'Normal' : p.register > 0 ? 'High' : 'Sub'})`} min={-2} max={2} defaultValue={0} onChange={(v) => s('register', v)} />
      <DrawerFader paramKey="snap" label="Tune to Scale" value={p.snap} displayValue={`${p.snap}% (${p.snap === 0 ? 'Raw Drift' : p.snap === 100 ? 'Quantized' : 'Blended'})`} min={0} max={100} defaultValue={0} onChange={(v) => s('snap', v)} />
      <DrawerFader paramKey="glide" label="Glide / Portamento" value={p.glide} min={0} max={200} step={5} defaultValue={0} unit=" ms" onChange={(v) => s('glide', v)} />
      <div className="mode-dropdown-bar" style={{ marginTop: '8px' }}>
        <span className="mode-dropdown-label">Glide Mode</span>
        <div role="radiogroup" aria-label="Pitch glide mode" data-slot="c2-pitch-glide-mode" className="flex gap-1">
          {[['glide', 'GLIDE'], ['step', 'STEP (5TH/OCT)']].map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={p.glideMode === id}
              onClick={() => s('glideMode', id)}
              className="px-2 h-6 rounded text-[10px] font-mono font-bold cursor-pointer whitespace-nowrap"
              style={{ border: `1px solid ${p.glideMode === id ? 'var(--accent)' : 'var(--border)'}`, color: p.glideMode === id ? 'var(--accent)' : 'var(--text-muted)' }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

export function PitchDrawerView() {
  return <VolcaShaperSplit moduleName="pitch"><PitchControls /></VolcaShaperSplit>;
}


export function VelocityDrawerView() {
  const { mm, set } = useModuleDrawerState();
  const p = { enabled: true, sensitivity: 80, mode: 'expander', depth: 100, floor: 0, curve: 0, smooth: 0, ...(mm.velocity || {}) };
  const s = (k, v) => set('velocity', k, v);
  return (
    <>
      <div className="mode-dropdown-bar">
        <span className="mode-dropdown-label">Mode</span>
        <select value={p.mode} onChange={(e) => s('mode', e.target.value)}>
          <option value="saturation">Harmonic Saturation (Timbre Drive)</option>
          <option value="transient">Transient Punch (Attack Edge)</option>
          <option value="expander">VCA Expander (Dynamic Contrast)</option>
        </select>
      </div>
      <DrawerFader paramKey="depth" label="Modulation Depth" value={p.depth} min={0} max={100} defaultValue={100} unit="%" onChange={(v) => s('depth', v)} />
      <DrawerFader paramKey="floor" label="Base Floor" value={p.floor} min={0} max={100} defaultValue={0} unit="%" onChange={(v) => s('floor', v)} />
      <DrawerFader paramKey="curve" label="Drive / Ratio" value={p.curve} displayValue={`${p.curve}% (${p.curve === 0 ? 'Linear' : p.curve > 0 ? 'Punch' : 'Compressed'})`} min={-100} max={100} defaultValue={0} onChange={(v) => s('curve', v)} />
      <DrawerFader paramKey="smooth" label="Envelope Smoothing" value={p.smooth} min={0} max={500} step={5} defaultValue={0} unit=" ms" onChange={(v) => s('smooth', v)} />
    </>
  );
}

export { ReverbDrawerView } from './drawers/ReverbDrawerView';
export { FilterDrawerView } from './drawers/FilterDrawerView';
export { OverdriveDrawerView } from './drawers/OverdriveDrawerView';
export { EqDrawerView } from './drawers/EqDrawerView';
export { PanDrawerView } from './drawers/PanDrawerView';
export { DensityDrawerView } from './drawers/DensityDrawerView';
export { DelayDrawerView } from './drawers/DelayDrawerView';

