import React from 'react';
import { useAppStore, TRACK_PALETTE } from '../../store/useAppStore.js';
import { Tooltip } from '../Common/Tooltip.jsx';
import CosmicReverbCard from './CosmicReverbCard';
import { MODULE_REGISTRY, EQ_TOPOLOGY_LABELS, OVERDRIVE_DISPLAY } from '../../constants/moduleRegistry.js';
import { getModulePhysicsNarrative } from '../../constants/moduleDspPhysics.js';
import { DEFAULT_OVERDRIVE_MODE, resolveOverdriveMode } from '../../constants/overdrivePresets.js';

// Unified 46px 2-tier tactile faceplate. Open state is owned by the floating lab store (MOD_* windows).
function ModuleStrip({ id, labKey, title, ariaLabel, physics, utility, enabled, onToggle, badge, readouts, activeColor }) {
  const isOpen = useAppStore((s) => Boolean(s.floatingLabs?.[labKey]?.open));
  const toggleFloatingLab = useAppStore((s) => s.toggleFloatingLab);
  const openFloatingLab = useAppStore((s) => s.openFloatingLab);
  const toggleOpen = () => toggleFloatingLab(labKey);

  return (
    <div
      data-popover-root={id}
      data-slot="c2-module-strip"
      data-module-id={id}
      className="eq-module-wrapper"
      style={{ position: 'relative', flexShrink: 0, alignSelf: 'start' }}
    >
      <div
        className="tactile-chassis eq-strip"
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
          height: '46px',
          minHeight: '46px',
          maxHeight: '46px',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '3px 10px',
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
              if (!enabled) openFloatingLab(labKey);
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
              if (!enabled) openFloatingLab(labKey); // Asymmetric auto-open: ON opens the floating window
              onToggle();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                if (!enabled) openFloatingLab(labKey);
                onToggle();
              }
            }}
          />
          </div>
          <span className="param-title eq-strip-title font-bold tracking-wide text-white" style={{ whiteSpace: 'nowrap', fontSize: '0.75rem' }}>{title}</span>
          <Tooltip physics={physics} utility={utility} />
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

        {/* TIER 2: real-time readouts */}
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
          {readouts.map(([label, value, paramKey]) => (
            <div
              key={label}
              style={{
                display: 'flex',
                flex: 1,
                minWidth: 0,
                alignItems: 'baseline',
                justifyContent: 'center',
                gap: '4px',
                whiteSpace: 'nowrap'
              }}
            >
              <span data-slot="c2-readout-label" data-param-key={paramKey} className="text-[0.625rem] uppercase tracking-wider text-[var(--text-muted)] font-semibold" style={{ fontSize: '0.625rem', color: 'var(--text-muted)' }}>{label}</span>
              <span data-slot="c2-readout-value" data-param-key={paramKey} className="text-[0.6875rem] font-mono font-semibold" style={{ fontSize: '0.6875rem', fontWeight: 600, color: activeColor }}>{value}</span>
            </div>
          ))}
        </div>
      </div>

    </div>
  );
}

export function MappingDeck() {
  const sculpt = useAppStore((s) => s.sculpt);
  const updateSculpt = useAppStore((s) => s.updateSculpt);
  const bpm = useAppStore((s) => s.bpm);
  const rackBypassed = useAppStore((s) => s.rackBypassed);
  const toggleRackBypass = useAppStore((s) => s.toggleRackBypass);
  const toggleFloatingLab = useAppStore((s) => s.toggleFloatingLab);
  const openFloatingLab = useAppStore((s) => s.openFloatingLab);
  const amalgamationEnabled = useAppStore((s) => s.amalgamationEnabled);
  const toggleAmalgamationEnabled = useAppStore((s) => s.toggleAmalgamationEnabled);
  const isLabOpen = useAppStore((s) => Boolean(s.floatingLabs?.MODULATION?.open));
  const eqIsOpen = useAppStore((s) => Boolean(s.floatingLabs?.MOD_EQ?.open));

  const drawersOpen = useAppStore((s) => s.drawersOpen);
  const toggleDrawer = useAppStore((s) => s.toggleDrawer);

  const activeTrack = useAppStore((s) =>
    (s.tracks || []).find((t) => t.id === s.selectedTrackId) || (s.tracks || [])[0]
  );
  const activeColor = activeTrack?.color || TRACK_PALETTE[0];
  const customDatasets = useAppStore((s) => s.customDatasets || []);
  const activeDatasetId = activeTrack?.dataType || 'vela-pulsar';
  const narrativeFor = (moduleId) => {
    const narrative = getModulePhysicsNarrative(moduleId, activeDatasetId, customDatasets);
    return { physics: `[${narrative.targetName}] ${narrative.physics}`, utility: narrative.utility };
  };
  const updateTrackModule = useAppStore((s) => s.updateTrackModule);
  const toggleTrackModulePower = useAppStore((s) => s.toggleTrackModulePower);

  // Per-track module bindings. createTrack() only seeds a few keys per module, so stored values are
  // merged over safe fallbacks to keep every control fully controlled (no undefined -> NaN).
  const pitchState = { enabled: true, coarse: 0, fine: 0, snap: 0, register: 0, depth: 50, glide: 0, ...(activeTrack?.mappingModules?.pitch || {}) };
  const velState = { enabled: true, sensitivity: 80, mode: 'expander', depth: 100, floor: 0, curve: 0, smooth: 0, ...(activeTrack?.mappingModules?.velocity || {}) };
  const filterState = { enabled: true, cutoff: 2500, resonance: 1.5, depth: 50, mode: 'lowpass', ...(activeTrack?.mappingModules?.filter || {}) };
  const driveState = { enabled: false, mode: DEFAULT_OVERDRIVE_MODE, drive: 15, tone: 800, warmth: 5, mix: 50, ...(activeTrack?.mappingModules?.overdrive || {}) };
  const driveMode = resolveOverdriveMode(driveState.mode);
  const driveBadge = OVERDRIVE_DISPLAY[driveMode.id]?.badge || driveMode.badge;
  const eqState = { enabled: false, low: 0, lowMid: 0, mid: 0, highMid: 0, high: 0, topology: 'api', ...(activeTrack?.mappingModules?.eq || {}) };
  const panState = { enabled: true, spread: 50, orbit: false, depth: 100, offset: 0, mode: 'data', ...(activeTrack?.mappingModules?.pan || {}) };
  const densityState = { enabled: true, rate: 4, subdivision: '1/16', depth: 75, grid: 8, gate: 50, thresh: 20, ...(activeTrack?.mappingModules?.density || {}) };
  const delayState = { enabled: false, time: '1/8', feedback: 30, mix: 0, ...(activeTrack?.mappingModules?.delay || {}) };
  const sculptActive = Boolean(sculpt.slewEnabled || sculpt.invert);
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
        <div className="sticky top-0 z-20 grid grid-cols-2 gap-2 items-center pt-1 pb-1.5 mb-1 border-b border-[var(--border)] bg-[var(--panel-bg)] min-h-[56px]">
          <div className="flex flex-col items-start gap-1.5 pl-3">
            <h2>Rule The Cosmos</h2>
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
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className="cyber-badge font-mono text-[10px] font-bold uppercase"
                    style={{ color: amalgamationEnabled ? activeColor : 'var(--text-muted)' }}
                  >
                    {amalgamationEnabled ? '[ ACTIVE ]' : '[ BYPASS ]'}
                  </span>
                  <button
                    type="button"
                    aria-label="Toggle Amalgamation Lab Window"
                    className="cyber-badge font-mono font-bold px-2 py-0.5 text-xs text-zinc-300 hover:text-white"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFloatingLab('MODULATION');
                    }}
                  >
                    {isLabOpen ? 'CLOSE ↗' : 'EDIT ↗'}
                  </button>
                </div>
              </div>

              {/* Tier 2: Utility Sub-bar */}
              <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-muted,#94a3b8)] uppercase tracking-wider">
                <span>Kinetic Telemetry CV</span>
                <span className="text-zinc-500 font-mono">Matrix Bus</span>
              </div>
            </div>
          </div>
        </div>
        <p className="section-desc">
          Harness the mathematical truth of the cosmos. Route raw astrophysical data into core musical parameters.
        </p>
        <div className={`mapping-grid${rackBypassed ? ' opacity-50 pointer-events-none' : ''}`} aria-disabled={rackBypassed}>
          {/* SCULPTING STRIP (Module 01: Slew Limiting + Invert Curve, consolidated) */}
          <ModuleStrip
            id="sculpt"
            labKey="MOD_SCULPT"
            title={MODULE_REGISTRY.sculpt.title}
            ariaLabel="Toggle Sculpting"
            {...narrativeFor('sculpt')}
            enabled={sculptActive}
            onToggle={() => (sculptActive
              ? updateSculpt({ slewEnabled: false, invert: false })
              : updateSculpt({ slewEnabled: true }))}
            badge={sculpt.invert ? 'INV' : (sculpt.slewEnabled ? 'SLEW' : 'OFF')}
            readouts={[
              ['SMOOTH', `${sculpt.slewAttack}/${sculpt.slewDecay}ms`, 'slewAttack'],
              ['INVERT', sculpt.invert ? 'INV' : 'NORM', 'invert']
            ]}
            activeColor={activeColor}
          />

          {/* PITCH STRIP (Module 02 in rack order) */}
          <ModuleStrip
            id="pitch"
            labKey="MOD_PITCH"
            title={MODULE_REGISTRY.pitch.title}
            ariaLabel="Toggle Pitch"
            {...narrativeFor('pitch')}
            enabled={pitchState.enabled}
            onToggle={() => updateTrackModule(activeTrack?.id, 'pitch', 'enabled', !pitchState.enabled)}
            badge={`${pitchState.register > 0 ? '+' : ''}${pitchState.register} OCT`}
            readouts={[
              ['OCTAVE', `${pitchState.register > 0 ? '+' : ''}${pitchState.register}`, 'register'],
              ['SLEW', `${pitchState.glide}ms`, 'glide'],
              ['DEPTH', `${pitchState.depth}%`, 'depth'],
              ['SNAP', `${pitchState.snap}%`, 'snap']
            ]}
            activeColor={activeColor}
          />

          {/* VELOCITY STRIP (Module 02) */}
          <ModuleStrip
            id="velocity"
            labKey="MOD_VELOCITY"
            title={MODULE_REGISTRY.velocity.title}
            ariaLabel="Toggle Velocity"
            {...narrativeFor('velocity')}
            enabled={velState.enabled}
            onToggle={() => updateTrackModule(activeTrack?.id, 'velocity', 'enabled', !velState.enabled)}
            badge={String(velState.mode).toUpperCase()}
            readouts={[
              ['FLOOR', `${velState.floor}%`, 'floor'],
              ['DEPTH', `${velState.depth}%`, 'depth'],
              ['DRIVE', `${velState.curve}%`, 'curve'],
              ['SMOOTH', `${velState.smooth}ms`, 'smooth']
            ]}
            activeColor={activeColor}
          />

          {/* REVERB STRIP (Module 03 - POST-FX aux, physically relocated above the fold) */}
          <CosmicReverbCard
            key="reverb"
            activeColor={activeColor}
            activeTrack={activeTrack}
          />

          {/* FILTER STRIP (Module 04) */}
          <ModuleStrip
            id="filter"
            labKey="MOD_FILTER"
            title={MODULE_REGISTRY.filter.title}
            ariaLabel="Toggle Filter"
            {...narrativeFor('filter')}
            enabled={filterState.enabled}
            onToggle={() => updateTrackModule(activeTrack?.id, 'filter', 'enabled', !filterState.enabled)}
            badge={String(filterState.mode).toUpperCase()}
            readouts={[
              ['CUTOFF', `${filterState.cutoff}Hz`, 'cutoff'],
              ['RES', Number(filterState.resonance).toFixed(1), 'resonance']
            ]}
            activeColor={activeColor}
          />

          {/* ANALOG OVERDRIVE STRIP (Module 04) */}
          <ModuleStrip
            id="overdrive"
            labKey="MOD_OVERDRIVE"
            title={MODULE_REGISTRY.overdrive.title}
            ariaLabel="Toggle Analog Overdrive"
            {...narrativeFor('overdrive')}
            enabled={driveState.enabled}
            onToggle={() => updateTrackModule(activeTrack?.id, 'overdrive', 'enabled', !driveState.enabled)}
            badge={driveBadge}
            readouts={[
              ['DRIVE', `${driveState.drive}%`, 'drive'],
              ['TONE', `${driveState.tone}Hz`, 'tone'],
              ['WARM', `${driveState.warmth}%`, 'warmth'],
              ['MIX', `${driveState.mix}%`, 'mix']
            ]}
            activeColor={activeColor}
          />

          {/* 5-BAND GRAPHIC EQ SLIM STRIP (Module 05) */}
          <div
            data-topology={eqState.topology || 'api'}
            data-popover-root="eq"
            data-slot="c2-module-strip"
            data-module-id="eq"
            className="eq-module-wrapper"
            style={{ position: 'relative', flexShrink: 0, alignSelf: 'start' }}
          >
            <div
              className="tactile-chassis eq-strip"
              role="button"
              tabIndex={0}
              aria-expanded={eqIsOpen}
              onClick={() => toggleFloatingLab('MOD_EQ')}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return;
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  toggleFloatingLab('MOD_EQ');
                }
              }}
              style={{
                height: '46px',
                minHeight: '46px',
                maxHeight: '46px',
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                padding: '3px 10px',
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
                  if (!eqState.enabled) openFloatingLab('MOD_EQ');
                  updateTrackModule(activeTrack?.id, 'eq', 'enabled', !eqState.enabled);
                }}
              >
              <div
                className={`jewel-led ${eqState.enabled ? 'on' : 'off'}`}
                data-slot="c2-module-power"
                role="switch"
                aria-checked={eqState.enabled}
                aria-label="Toggle 5-Band Graphic EQ"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!eqState.enabled) openFloatingLab('MOD_EQ');
                  updateTrackModule(activeTrack?.id, 'eq', 'enabled', !eqState.enabled);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    if (!eqState.enabled) openFloatingLab('MOD_EQ');
                    updateTrackModule(activeTrack?.id, 'eq', 'enabled', !eqState.enabled);
                  }
                }}
              />
              </div>
              <span className="param-title eq-strip-title font-bold tracking-wide text-white" style={{ whiteSpace: 'nowrap', fontSize: '0.75rem' }}>{MODULE_REGISTRY.eq.title}</span>
              <Tooltip
                {...narrativeFor('eq')}
              />
              <span className="cyber-badge font-mono font-bold tracking-wider px-2 py-0.5" style={{ marginLeft: 'auto', fontSize: '0.625rem', color: eqState.enabled ? activeColor : 'var(--text-muted)' }}>
                {EQ_TOPOLOGY_LABELS[eqState.topology]?.badge || String(eqState.topology).toUpperCase()}
              </span>
              <button
                type="button"
                className="cyber-badge font-mono font-bold px-2 py-0.5"
                aria-expanded={eqIsOpen}
                style={{ cursor: 'pointer', fontSize: '0.7rem', color: 'var(--text-main)' }}
              >
                {eqIsOpen ? 'CLOSE ▲' : 'EDIT ▼'}
              </button>
              </div>

              {/* TIER 2: real-time band readouts */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '6px',
                  overflow: 'visible',
                  opacity: eqState.enabled ? 1 : 0.8
                }}
              >
                {[['60', 'low'], ['250', 'lowMid'], ['1K', 'mid'], ['4K', 'highMid'], ['12K', 'high']].map(([freq, bandKey]) => (
                  <div
                    key={bandKey}
                    style={{
                      display: 'flex',
                      flex: 1,
                      minWidth: 0,
                      alignItems: 'baseline',
                      justifyContent: 'center',
                      gap: '4px',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    <span data-slot="c2-readout-label" data-param-key={bandKey} className="font-mono text-[0.625rem] font-semibold text-[var(--text-muted)]" style={{ fontSize: '0.625rem', color: 'var(--text-muted)' }}>{freq}</span>
                    <span data-slot="c2-readout-value" data-param-key={bandKey} className="text-[0.6875rem] font-mono font-semibold" style={{ fontSize: '0.6875rem', fontWeight: 600, color: activeColor }}>
                      {eqState[bandKey] > 0 ? '+' : ''}{Number(eqState[bandKey]).toFixed(1)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

          </div>



          {/* DELAY STRIP (Module 08: metric-synced, rendered into the track PCM) */}
          <ModuleStrip
            id="delay"
            labKey="MOD_DELAY"
            title={MODULE_REGISTRY.delay.title}
            ariaLabel="Toggle Delay"
            {...narrativeFor('delay')}
            enabled={delayState.enabled}
            onToggle={() => updateTrackModule(activeTrack?.id, 'delay', 'enabled', !delayState.enabled)}
            badge={delayState.time}
            readouts={[
              ['FEEDBACK', `${delayState.feedback}%`, 'feedback'],
              ['MIX', `${delayState.mix}%`, 'mix']
            ]}
            activeColor={activeColor}
          />

          {/* PAN STRIP (Module 06) */}
          <ModuleStrip
            id="pan"
            labKey="MOD_PAN"
            title={MODULE_REGISTRY.pan.title}
            ariaLabel="Toggle Stereo Panner"
            {...narrativeFor('pan')}
            enabled={panState.enabled}
            onToggle={() => updateTrackModule(activeTrack?.id, 'pan', 'enabled', !panState.enabled)}
            badge={String(panState.mode || 'DATA').toUpperCase()}
            readouts={[
              ['WIDTH', `${panState.depth}%`, 'depth'],
              ['OFFSET', `${panState.offset}%`, 'offset']
            ]}
            activeColor={activeColor}
          />

          {/* DENSITY STRIP (Module 07) */}
          <ModuleStrip
            id="density"
            labKey="MOD_DENSITY"
            title={MODULE_REGISTRY.density.title}
            ariaLabel="Toggle Arpeggiator / Density"
            {...narrativeFor('density')}
            enabled={densityState.enabled}
            onToggle={() => updateTrackModule(activeTrack?.id, 'density', 'enabled', !densityState.enabled)}
            badge={`1/${densityState.grid || 16}`}
            readouts={[
              ['DEPTH', `${densityState.depth}%`, 'depth'],
              ['GATE', `${densityState.gate}%`, 'gate'],
              ['THRESH', `${densityState.thresh}%`, 'thresh']
            ]}
            activeColor={activeColor}
          />

        </div>
      </div>
    </div>
  );
}

