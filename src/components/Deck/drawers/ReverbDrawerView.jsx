import React from 'react';
import { useAppStore } from '../../../store/useAppStore.js';
import { LabLauncher } from '../../Primitives/LabLauncher.jsx';
import { DrawerFader, useModuleDrawerState } from '../ModuleDrawerViews';

const REVERB_FADERS = [
  { key: 'preDelay', label: 'PRE', min: 0, max: 250, step: 1, reset: 12, def: 12, fmt: (v) => `${Math.round(v)}ms` },
  { key: 'decay', label: 'DECAY', min: 0.5, max: 10, step: 0.1, reset: 1.4, def: 1.4, fmt: (v) => `${Number(v).toFixed(1)}s` },
  { key: 'size', label: 'SIZE', min: 0, max: 100, step: 1, reset: 35, def: 35, fmt: (v) => `${Math.round(v)}%` },
  { key: 'lowCut', label: 'LOCUT', min: 20, max: 1000, step: 5, reset: 150, def: 150, fmt: (v) => `${Math.round(v)}Hz` },
  { key: 'mix', label: 'MIX', min: 0, max: 100, step: 1, reset: 25, def: 25, fmt: (v) => `${Math.round(v)}%` },
];

export function ReverbDrawerView() {
  const { activeTrack, activeColor, mm, set } = useModuleDrawerState();
  const toggleFloatingLab = useAppStore((s) => s.toggleFloatingLab);
  const r = { enabled: false, decay: 1.4, size: 35, lowCut: 150, preDelay: 12, mix: 25, ...(mm.reverb || {}) };
  return (
    <>
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-[var(--border)] min-h-[28px]">
        <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[var(--text-muted)] leading-none">
          REVERB PROCESSOR
        </span>
        <LabLauncher
          dataSlot="c2-reverb-lab-btn"
          icon="flask"
          labId="REVERB"
          label="Reverb Lab"
          tone="emerald"
          onClick={(e) => {
            e.stopPropagation();
            toggleFloatingLab('REVERB');
          }}
        />
      </div>
      <div className="space-y-2">
        {REVERB_FADERS.map(({ key, label, min, max, step, reset, def, fmt }) => (
          <div key={key} className="flex items-center gap-2">
            <span className="text-[0.625rem] uppercase tracking-wider text-[var(--text-muted)] font-medium w-11">{label}</span>
            <input
              type="range"
              data-slot="c2-drawer-fader"
              data-param-key={key}
              min={min}
              max={max}
              step={step}
              value={r[key] ?? def}
              style={{ accentColor: activeColor }}
              onDoubleClick={() => set('reverb', key, reset)}
              onChange={(e) => set('reverb', key, Number(e.target.value))}
              className="w-full h-1.5 bg-[var(--bg-color,#0d0f12)] rounded cursor-pointer"
            />
            <span className="text-[0.7rem] font-mono font-semibold text-[var(--text-main,#e2e8f0)] w-14 text-right">
              {fmt(r[key] ?? def)}
            </span>
          </div>
        ))}
      </div>
    </>
  );
}
