import React from 'react';
import { useAppStore, TRACK_PALETTE, createSoundShaper } from '../../store/useAppStore.js';
import { SliderRow } from '../Common/SliderRow.jsx';
import { LabLauncher } from '../Primitives/LabLauncher.jsx';
import { OVERDRIVE_MODES, DEFAULT_OVERDRIVE_MODE, resolveOverdriveMode } from '../../constants/overdrivePresets.js';
import { EQ_TOPOLOGY_LABELS, OVERDRIVE_DISPLAY } from '../../constants/moduleRegistry.js';
import { ShaperSplit, pitchTelemetryNorms } from './ShaperSplit.jsx';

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
  const updateTrackModule = useAppStore((s) => s.updateTrackModule);
  const mm = activeTrack?.mappingModules || {};
  const set = (mod, param, v) => updateTrackModule(activeTrack?.id, mod, param, v);
  return { activeTrack, activeColor, mm, set };
}

function PitchControls() {
  const { mm, set } = useModuleDrawerState();
  const p = { enabled: true, coarse: 0, fine: 0, snap: 0, register: 0, depth: 50, glide: 0, glideMode: 'glide', ...(mm.pitch || {}) };
  const s = (k, v) => set('pitch', k, v);
  const telemetry = pitchTelemetryNorms(p.depth, { ...createSoundShaper(), ...(p.soundShaper || {}) });
  return (
    <>
      <DrawerFader paramKey="depth" gestureKey="pitch" label="Modulation Depth" value={p.depth} min={0} max={100} defaultValue={50} unit="%" anchorNorm={telemetry.anchorNorm} targetNorm={telemetry.targetNorm} onChange={(v) => s('depth', v)} />
      <DrawerFader paramKey="register" gestureKey="pitch" label="Octave" value={p.register} displayValue={`${p.register > 0 ? '+' : ''}${p.register} (${p.register === 0 ? 'Normal' : p.register > 0 ? 'High' : 'Sub'})`} min={-2} max={2} defaultValue={0} onChange={(v) => s('register', v)} />
      <DrawerFader paramKey="snap" gestureKey="pitch" label="Tune to Scale" value={p.snap} displayValue={`${p.snap}% (${p.snap === 0 ? 'Raw Drift' : p.snap === 100 ? 'Quantized' : 'Blended'})`} min={0} max={100} defaultValue={0} onChange={(v) => s('snap', v)} />
      <DrawerFader paramKey="glide" gestureKey="pitch" label="Glide / Portamento" value={p.glide} min={0} max={200} step={5} defaultValue={0} unit=" ms" onChange={(v) => s('glide', v)} />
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
              className={`btn-hw btn-hw-sm whitespace-nowrap${p.glideMode === id ? ' is-active' : ''}`}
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
  return <ShaperSplit moduleName="pitch"><PitchControls /></ShaperSplit>;
}


export { FilterDrawerView } from './drawers/FilterDrawerView';
export { OverdriveDrawerView } from './drawers/OverdriveDrawerView';
export { StereoFieldView } from './drawers/StereoFieldView';
export { DensityDrawerView } from './drawers/DensityDrawerView';
export { DelayDrawerView } from './drawers/DelayDrawerView';
export { ArpeggiatorDrawerView } from './drawers/ArpeggiatorDrawerView';

