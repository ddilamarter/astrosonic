import React from 'react';
import { useAppStore, TRACK_PALETTE } from '../../store/useAppStore.js';
import { Tooltip } from '../Common/Tooltip.jsx';
import { SectionHeader } from '../Primitives/SectionHeader.jsx';
import CosmicReverbCard from './CosmicReverbCard';
import { MODULE_REGISTRY, OVERDRIVE_DISPLAY } from '../../constants/moduleRegistry.js';
import { ZONE_C2_MODULE_TOOLTIPS } from '../../constants/blueprintManifest.js';
import { DEFAULT_OVERDRIVE_MODE, resolveOverdriveMode } from '../../constants/overdrivePresets.js';

// Unified 56px 2-tier tactile faceplate. Open state is owned by the floating lab store (MOD_* windows).
// Tier 2 is a single uniform live `WET <N>%` readout (no multi-parameter readouts on the faceplate).
function ModuleStrip({ id, labKey, title, ariaLabel, enabled, onToggle, badge, wet, activeColor }) {
  const isOpen = useAppStore((s) => Boolean(s.floatingLabs?.[labKey]?.open));
  const toggleFloatingLab = useAppStore((s) => s.toggleFloatingLab);
  const toggleOpen = () => toggleFloatingLab(labKey);
  const tip = ZONE_C2_MODULE_TOOLTIPS[id];

  return (
    <div
      data-popover-root={id}
      data-slot="c2-module-strip"
      data-module-id={id}
      className="eq-module-wrapper"
      style={{ position: 'relative', flexShrink: 0, alignSelf: 'start' }}
    >
      <div
        className="tactile-chassis eq-strip cursor-pointer"
        role="button"
        tabIndex={0}
        aria-expanded={isOpen}
        onClick={toggleOpen}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggleOpen();
          }
        }}
        style={{
          height: '56px',
          minHeight: '56px',
          maxHeight: '56px',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '6px 10px',
          borderRadius: '6px',
          borderColor: `${activeColor}35`,
          borderLeftWidth: '3px',
          borderLeftColor: activeColor,
          cursor: 'pointer',
          overflow: 'hidden'
        }}
      >
        {/* TIER 1: header row */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
          <div
            className="p-2 -m-2 inline-flex items-center justify-center cursor-pointer select-none"
            onClick={(e) => {
              e.stopPropagation();
              onToggle();
            }}
          >
          <div
            className={`jewel-led ${enabled ? 'on' : 'off'}`}
            data-slot="c2-module-power"
            role="switch"
            aria-checked={enabled}
            aria-label={ariaLabel}
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              onToggle();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                onToggle();
              }
            }}
          />
          </div>
          <span className="param-title eq-strip-title font-bold tracking-wide text-white" style={{ whiteSpace: 'nowrap', fontSize: '0.75rem' }}>{title}</span>
          <Tooltip tip={tip} dataSlot="c2-module-help" moduleId={id} />
          <span className="cyber-badge font-mono font-bold tracking-wider px-2 py-0.5" style={{ marginLeft: 'auto', fontSize: '0.625rem', color: enabled ? activeColor : 'var(--text-muted)' }}>
            {badge}
          </span>
          <button
            type="button"
            className="cyber-badge font-mono font-bold px-2 py-0.5"
            aria-expanded={isOpen}
            style={{ cursor: 'pointer', fontSize: '0.7rem', color: 'var(--text-main)' }}
          >
            {isOpen ? 'CLOSE ▲' : 'EDIT ▼'}
          </button>
        </div>

        {/* TIER 2: uniform live WET readout */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '6px',
            overflow: 'visible',
            opacity: enabled ? 1 : 0.8
          }}
        >
          <span
            data-slot="c2-wet-readout"
            className="font-mono font-semibold"
            style={{ fontSize: '0.6875rem', fontWeight: 600, color: activeColor, whiteSpace: 'nowrap' }}
          >
            {`WET ${wet}%`}
          </span>
        </div>
      </div>

    </div>
  );
}

export function MappingDeck() {
  const bpm = useAppStore((s) => s.bpm);
  const rackBypassed = useAppStore((s) => s.rackBypassed);
  const toggleRackBypass = useAppStore((s) => s.toggleRackBypass);
  const toggleFloatingLab = useAppStore((s) => s.toggleFloatingLab);
  const amalgamationEnabled = useAppStore((s) => s.amalgamationEnabled);
  const toggleAmalgamationEnabled = useAppStore((s) => s.toggleAmalgamationEnabled);
  const isLabOpen = useAppStore((s) => Boolean(s.floatingLabs?.MODULATION?.open));

  const drawersOpen = useAppStore((s) => s.drawersOpen);
  const toggleDrawer = useAppStore((s) => s.toggleDrawer);

  const activeTrack = useAppStore((s) =>
    (s.tracks || []).find((t) => t.id === s.selectedTrackId) || (s.tracks || [])[0]
  );
  const activeColor = activeTrack?.color || TRACK_PALETTE[0];
  const updateTrackModule = useAppStore((s) => s.updateTrackModule);
  const toggleTrackModulePower = useAppStore((s) => s.toggleTrackModulePower);

  // Per-track module bindings. createTrack() only seeds a few keys per module, so stored values are
  // merged over safe fallbacks to keep every control fully controlled (no undefined -> NaN).
  const pitchState = { enabled: true, coarse: 0, fine: 0, snap: 0, register: 0, depth: 50, glide: 0, mix: 100, ...(activeTrack?.mappingModules?.pitch || {}) };
  const filterState = { enabled: true, cutoff: 2500, cutoffHigh: 3400, resonance: 1.5, depth: 50, mode: 'lowpass', mix: 100, ...(activeTrack?.mappingModules?.filter || {}) };
  const driveState = { enabled: false, mode: DEFAULT_OVERDRIVE_MODE, driveMin: 15, driveMax: 85, tone: 800, warmth: 5, mix: 50, ...(activeTrack?.mappingModules?.overdrive || {}) };
  const driveMode = resolveOverdriveMode(driveState.mode);
  const driveBadge = OVERDRIVE_DISPLAY[driveMode.id]?.badge || driveMode.badge;
  const panState = { enabled: true, panLeft: -50, panRight: 50, mode: 'data', mix: 100, ...(activeTrack?.mappingModules?.pan || {}) };
  const densityState = { enabled: true, rate: 4, subdivision: '1/16', depth: 75, grid: 8, gate: 50, thresh: 20, mix: 100, ...(activeTrack?.mappingModules?.density || {}) };
  const delayState = { enabled: false, time: '1/8', feedback: 30, mix: 30, ...(activeTrack?.mappingModules?.delay || {}) };
  const reverbModule = {
    decay: 2.5,
    damping: 0.4,
    mix: 30,
    enabled: false,
    ...(activeTrack?.mappingModules?.reverb || {})
  };




  return (
    <div
      className="cards-scroll-container flex-1 min-h-0 flex flex-col overflow-y-auto"
      style={{
        '--track-accent': activeColor,
        '--track-module-bg': `${activeColor}1a`,
        '--track-module-border': `${activeColor}45`,
      }}
    >
      {/* 1. MAPPING ENGINE */}
      <div className="cyber-panel col-inspector section-box">
        <div className="sticky top-0 z-20 flex items-center justify-between gap-2 pt-1 pb-2 mb-1.5 border-b border-[var(--border)] bg-[var(--panel-bg)] px-1">
          <SectionHeader>Rule The Cosmos</SectionHeader>
          <button
            type="button"
            role="switch"
            aria-checked={!rackBypassed}
            data-slot="c2-master-bypass"
            aria-label="Toggle Master FX Bypass"
            onClick={toggleRackBypass}
            className={`rack-bypass-btn cyber-badge text-[0.625rem] font-mono font-bold tracking-wider px-2.5 py-1 ${rackBypassed ? 'border-amber-400 text-amber-400 bg-amber-400/10 is-bypassed' : ''}`}
          >
            {rackBypassed ? '[ RAW ]' : '[ FX ACTIVE ]'}
          </button>
        </div>
        <p className="section-desc">
          Harness the mathematical truth of the cosmos. Route raw astrophysical data into core musical parameters.
        </p>
        <div className={`mapping-grid${rackBypassed ? ' opacity-50 pointer-events-none' : ''}`} aria-disabled={rackBypassed}>
          {/* ROW 1 LEFT: AMALGAMATION LAB (Kinetic CV matrix launcher) */}
          <div className="eq-module-wrapper w-full min-w-0">
            <div
              data-slot="c2-mod-lab-launcher"
              className="tactile-chassis eq-strip flex flex-col justify-between w-full min-w-0 cursor-pointer select-none transition-all duration-150"
              role="button"
              tabIndex={0}
              aria-label="Open Amalgamation Lab"
              aria-expanded={isLabOpen}
              onClick={() => toggleFloatingLab('MODULATION')}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return;
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  toggleFloatingLab('MODULATION');
                }
              }}
              style={{
                height: '56px',
                minHeight: '56px',
                maxHeight: '56px',
                boxSizing: 'border-box',
                padding: '6px 10px',
                borderRadius: '6px',
                borderColor: `${activeColor}35`,
                borderLeftWidth: '3px',
                borderLeftColor: activeColor,
                overflow: 'hidden',
              }}
            >
              {/* Tier 1: Power Jewel, Title, Status Badge, Launch Trigger */}
              <div className="flex items-center justify-between gap-2 w-full">
                <div className="flex items-center gap-2.5">
                  <div
                    className="p-2 -m-2 inline-flex items-center justify-center cursor-pointer select-none"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleAmalgamationEnabled();
                      const synth = typeof window !== 'undefined' ? window.__astroSonicSynth : null;
                      if (synth && synth.setAmalgamationMasterBypass) {
                        synth.setAmalgamationMasterBypass(!amalgamationEnabled);
                      }
                    }}
                  >
                  <div
                    role="switch"
                    aria-checked={amalgamationEnabled}
                    aria-label="Toggle Amalgamation Lab Master"
                    data-slot="amalg-lab-power"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleAmalgamationEnabled();
                      const synth = typeof window !== 'undefined' ? window.__astroSonicSynth : null;
                      if (synth && synth.setAmalgamationMasterBypass) {
                        synth.setAmalgamationMasterBypass(!amalgamationEnabled);
                      }
                    }}
                    className={`jewel-led ${amalgamationEnabled ? 'on' : 'off'}`}
                  />
                  </div>
                  <span className="param-title eq-strip-title font-bold tracking-wide text-white text-[0.75rem] font-mono whitespace-nowrap min-w-0">
                    AMALGAMATION LAB
                  </span>
                  <Tooltip
                    tip={ZONE_C2_MODULE_TOOLTIPS.amalgamation}
                    dataSlot="c2-module-help"
                    moduleId="amalgamation"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Toggle Amalgamation Lab Window"
                    className="cyber-badge font-mono font-bold px-2 py-0.5 text-xs text-zinc-300 hover:text-white"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFloatingLab('MODULATION');
                    }}
                  >
                    {isLabOpen ? 'CLOSE ▲' : 'EDIT ▼'}
                  </button>
                </div>
              </div>

              {/* Tier 2: Utility Sub-bar */}
              <div className="flex items-center justify-end text-[10px] font-mono text-[var(--text-muted,#94a3b8)] uppercase tracking-wider">
                <span className="text-zinc-500 font-mono">Matrix Bus</span>
              </div>
            </div>
          </div>

          {/* ROW 1 RIGHT: RHYTHM (Module 07, arpeggiator / density) */}
          <ModuleStrip
            id="density"
            labKey="MOD_DENSITY"
            title={MODULE_REGISTRY.density.title}
            ariaLabel="Toggle Arpeggiator / Density"
            enabled={densityState.enabled}
            onToggle={() => updateTrackModule(activeTrack?.id, 'density', 'enabled', !densityState.enabled)}
            badge={`1/${densityState.grid || 16}`}
            wet={Math.round(densityState.mix)}
            activeColor={activeColor}
          />

          {/* ROW 2 LEFT: PITCH (Module 02 in rack order) */}
          <ModuleStrip
            id="pitch"
            labKey="MOD_PITCH"
            title={MODULE_REGISTRY.pitch.title}
            ariaLabel="Toggle Pitch"
            enabled={pitchState.enabled}
            onToggle={() => updateTrackModule(activeTrack?.id, 'pitch', 'enabled', !pitchState.enabled)}
            badge={`${pitchState.register > 0 ? '+' : ''}${pitchState.register} OCT`}
            wet={Math.round(pitchState.mix)}
            activeColor={activeColor}
          />

          {/* ROW 2 RIGHT: DELAY (Module 08: metric-synced, rendered into the track PCM) */}
          <ModuleStrip
            id="delay"
            labKey="MOD_DELAY"
            title={MODULE_REGISTRY.delay.title}
            ariaLabel="Toggle Delay"
            enabled={delayState.enabled}
            onToggle={() => updateTrackModule(activeTrack?.id, 'delay', 'enabled', !delayState.enabled)}
            badge={delayState.time}
            wet={Math.round(delayState.mix)}
            activeColor={activeColor}
          />

          {/* ROW 3 LEFT: FILTER (Module 04) */}
          <ModuleStrip
            id="filter"
            labKey="MOD_FILTER"
            title={MODULE_REGISTRY.filter.title}
            ariaLabel="Toggle Filter"
            enabled={filterState.enabled}
            onToggle={() => updateTrackModule(activeTrack?.id, 'filter', 'enabled', !filterState.enabled)}
            badge={String(filterState.mode).toUpperCase()}
            wet={Math.round(filterState.mix)}
            activeColor={activeColor}
          />

          {/* ROW 3 RIGHT: REVERB (Module 03 - POST-FX aux, physically relocated above the fold) */}
          <CosmicReverbCard
            key="reverb"
            activeColor={activeColor}
            activeTrack={activeTrack}
          />

          {/* ROW 4 LEFT: ANALOG OVERDRIVE (Module 04) */}
          <ModuleStrip
            id="overdrive"
            labKey="MOD_OVERDRIVE"
            title={MODULE_REGISTRY.overdrive.title}
            ariaLabel="Toggle Analog Overdrive"
            enabled={driveState.enabled}
            onToggle={() => updateTrackModule(activeTrack?.id, 'overdrive', 'enabled', !driveState.enabled)}
            badge={driveBadge}
            wet={Math.round(driveState.mix)}
            activeColor={activeColor}
          />

          {/* ROW 4 RIGHT: STEREO FIELD (Module 06) */}
          <ModuleStrip
            id="pan"
            labKey="MOD_PAN"
            title={MODULE_REGISTRY.pan.title}
            ariaLabel="Toggle Stereo Field"
            enabled={panState.enabled}
            onToggle={() => updateTrackModule(activeTrack?.id, 'pan', 'enabled', !panState.enabled)}
            badge={String(panState.mode || 'DATA').toUpperCase()}
            wet={Math.round(panState.mix)}
            activeColor={activeColor}
          />

        </div>
      </div>
    </div>
  );
}

