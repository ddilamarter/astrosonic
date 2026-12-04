import React from 'react';
import { DrawerFader, useModuleDrawerState } from '../ModuleDrawerViews';
import { L2Fader } from '../../Primitives/L2Fader.jsx';
import { normalizeModuleMix } from '../../../store/useAppStore.js';
import { SHAPER_HEADER_MIX_DEFAULTS } from '../../../constants/blueprintManifest.js';

// 11 ARPEGGIATOR drawer: two-bay layout (left = sequencing controls, right = cascade / shimmer shaping) + header DRY/WET.
const DIRECTIONS = Object.freeze([['up', 'UP'], ['down', 'DOWN'], ['alt', 'ALT']]);
const DIVISIONS = Object.freeze([['1/2', '1/2'], ['1/4', '1/4'], ['1/8', '1/8'], ['1/16', '1/16'], ['1/32', '1/32']]);

export function ArpeggiatorDrawerView() {
  return <ArpeggiatorControls />;
}

function ArpeggiatorControls() {
  const { activeTrack, mm, set } = useModuleDrawerState();
  const p = { enabled: false, direction: 'up', division: '1/16', steps: 4, cascade: 35, shimmer: 0, timbre: 0, mix: 100, ...(mm.arpeggiator || {}) };
  const s = (k, v) => set('arpeggiator', k, v);
  const mixDefault = SHAPER_HEADER_MIX_DEFAULTS.arpeggiator ?? 100;
  const mixValue = normalizeModuleMix(p.mix, mixDefault);
  const mixPct = Math.min(100, Math.max(0, Math.round(mixValue)));
  const mixDimmed = !p.enabled;
  return (
    <div className="grid grid-cols-[1fr_1.15fr] gap-4 h-full" data-slot="c2-arp-split" data-module="arpeggiator">
      <div className="relative min-w-0 flex flex-col gap-2" data-slot="c2-shaper-left-bay">
        <div className="flex flex-nowrap items-center gap-2 min-w-0 h-7 overflow-hidden" data-slot="c2-module-mix-row">
          <span className="mode-dropdown-label whitespace-nowrap shrink-0">DRY/WET</span>
          <div
            className={`relative min-w-0 shrink-0 transition-opacity ${mixDimmed ? 'opacity-40 transition-opacity' : ''}`}
            data-slot="c2-module-mix"
            data-module-id="arpeggiator"
            data-param={'arpeggiator.mix'}
            data-param-key="mix"
            onDoubleClick={() => s('mix', mixDefault)}
          >
            <L2Fader
              orientation="horizontal"
              size="compact"
              length={96}
              min={0}
              max={100}
              step={1}
              value={mixValue}
              onChange={(v) => s('mix', normalizeModuleMix(v, mixDefault))}
              dataSlot="c2-module-mix-fader"
              gestureKey="arpeggiator"
              hideReadout
            />
          </div>
          <span className="val-badge min-w-[36px] whitespace-nowrap text-right font-mono font-bold shrink-0" style={{ fontSize: '0.6875rem' }}>{mixPct}%</span>
        </div>
        <div className="mode-dropdown-bar">
          <span className="mode-dropdown-label">Direction</span>
          <div role="radiogroup" aria-label="Arpeggiator direction" data-slot="c2-arp-direction" className="flex gap-1">
            {DIRECTIONS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={p.direction === id}
                onClick={() => s('direction', id)}
                className={`btn-hw btn-hw-sm whitespace-nowrap${p.direction === id ? ' is-active' : ''}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="mode-dropdown-bar">
          <span className="mode-dropdown-label">Division</span>
          <select data-slot="c2-arp-division" value={p.division} onChange={(e) => s('division', e.target.value)}>
            {DIVISIONS.map(([id, label]) => (
              <option key={id} value={id}>{label}</option>
            ))}
          </select>
        </div>
        <DrawerFader paramKey="steps" gestureKey="arpeggiator" label="Steps per Cycle" value={p.steps} min={2} max={8} step={1} defaultValue={4} onChange={(v) => s('steps', v)} />
      </div>
      <div className="min-w-0 flex flex-col gap-2 pr-4" data-slot="c2-shaper-right-bay" style={{ borderLeft: '1px solid var(--border)', paddingLeft: 12 }}>
        <span className="whitespace-nowrap truncate text-[10px] font-mono font-bold tracking-wider uppercase text-cyan-300">
          CASCADE / SHIMMER // {activeTrack ? 'C0 SCALE' : 'NO TRACK'}
        </span>
        <DrawerFader paramKey="cascade" gestureKey="arpeggiator" label="Cascade" value={p.cascade} min={0} max={100} defaultValue={35} unit="%" onChange={(v) => s('cascade', v)} />
        <DrawerFader paramKey="shimmer" gestureKey="arpeggiator" label="Shimmer" value={p.shimmer} min={0} max={100} defaultValue={0} unit="%" onChange={(v) => s('shimmer', v)} />
        <DrawerFader paramKey="timbre" gestureKey="arpeggiator" label="Source" value={p.timbre} min={0} max={100} defaultValue={0} unit="%" onChange={(v) => s('timbre', v)} />
      </div>
    </div>
  );
}
