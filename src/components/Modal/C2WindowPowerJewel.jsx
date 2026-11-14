import React from 'react';
import { useAppStore } from '../../store/useAppStore.js';

// Floating lab key -> C2 module key. Sculpt is a global store slice (no per-track enabled flag).
const C2_WINDOW_MODULES = Object.freeze({
  MOD_SCULPT: 'sculpt',
  MOD_PITCH: 'pitch',
  MOD_VELOCITY: 'velocity',
  REVERB: 'reverb',
  MOD_FILTER: 'filter',
  MOD_OVERDRIVE: 'overdrive',
  MOD_EQ: 'eq',
  MOD_PAN: 'pan',
  MOD_DENSITY: 'density',
  MOD_DELAY: 'delay',
});

// Mirrors the faceplate defaults in MappingDeck / CosmicReverbCard for modules without a stored enabled flag.
const MODULE_DEFAULT_ENABLED = Object.freeze({
  pitch: true,
  velocity: true,
  filter: true,
  overdrive: false,
  eq: false,
  pan: true,
  density: true,
  delay: false,
  reverb: false,
});

// Miniature jewel power light for C2 module windows. Toggles only the module's enabled state (never open/close).
export function C2WindowPowerJewel({ labType }) {
  const moduleKey = C2_WINDOW_MODULES[labType];
  const track = useAppStore((s) => (s.tracks || []).find((t) => t.id === s.selectedTrackId) || (s.tracks || [])[0]);
  const sculpt = useAppStore((s) => s.sculpt);
  const updateSculpt = useAppStore((s) => s.updateSculpt);
  const updateTrackModule = useAppStore((s) => s.updateTrackModule);
  if (!moduleKey) return null;

  const stored = track?.mappingModules?.[moduleKey];
  const enabled = moduleKey === 'sculpt'
    ? Boolean(sculpt?.slewEnabled || sculpt?.invert)
    : Boolean(stored && stored.enabled !== undefined ? stored.enabled : MODULE_DEFAULT_ENABLED[moduleKey]);

  const toggle = () => {
    if (moduleKey === 'sculpt') {
      updateSculpt(enabled ? { slewEnabled: false, invert: false } : { slewEnabled: true });
      return;
    }
    updateTrackModule(track?.id, moduleKey, 'enabled', !enabled);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      toggle();
    }
  };

  return (
    <div
      role="switch"
      tabIndex={0}
      aria-checked={enabled}
      aria-label={`Toggle ${moduleKey} module power`}
      title={enabled ? 'Module ON (click to bypass)' : 'Module OFF (click to enable)'}
      data-slot="c2-window-power"
      onClick={(e) => {
        e.stopPropagation();
        toggle();
      }}
      onKeyDown={onKeyDown}
      className={`w-3 h-3 rounded-full border transition-all cursor-pointer shrink-0 ${enabled ? 'bg-emerald-400 border-emerald-200 shadow-[0_0_8px_rgba(52,211,153,0.85)]' : 'bg-slate-900 border-slate-600/80 hover:border-slate-400'}`}
    />
  );
}
