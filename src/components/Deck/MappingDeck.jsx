import React, { useState, useEffect } from 'react';
import { useAppStore, TRACK_PALETTE } from '../../store/useAppStore.js';
import { Tooltip } from '../Common/Tooltip.jsx';
import { SliderRow } from '../Common/SliderRow.jsx';
import CosmicReverbCard from './CosmicReverbCard';
import { MODULE_REGISTRY, EQ_TOPOLOGY_LABELS, OVERDRIVE_DISPLAY } from '../../constants/moduleRegistry.js';
import { getModulePhysicsNarrative } from '../../constants/moduleDspPhysics.js';
import { OVERDRIVE_MODES, DEFAULT_OVERDRIVE_MODE, resolveOverdriveMode } from '../../constants/overdrivePresets.js';

// Drawer control wrapper: tags a SliderRow with the canonical MODULE_BOM parameter key (layout-neutral).
function DrawerFader({ paramKey, ...props }) {
  return (
    <div data-slot="c2-drawer-fader" data-param-key={paramKey} style={{ display: 'contents' }}>
      <SliderRow {...props} />
    </div>
  );
}

// Unified 74px 2-tier tactile faceplate with a modeless popover (shared by Modules 01-04; mirrors Module 05).
function ModuleStrip({ id, title, ariaLabel, physics, utility, enabled, onToggle, badge, readouts, activePopover, setActivePopover, activeColor, children }) {
  const open = activePopover === id;
  const toggleOpen = () => setActivePopover((p) => (p === id ? null : id));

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
        aria-expanded={open}
        onClick={toggleOpen}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggleOpen();
          }
        }}
        style={{
          height: '74px',
          minHeight: '74px',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '8px 12px',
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
              if (!enabled) setActivePopover(id);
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
              if (!enabled) setActivePopover(id); // Asymmetric auto-open: ON opens drawer (closes others)
              onToggle();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                if (!enabled) setActivePopover(id);
                onToggle();
              }
            }}
          />
          </div>
          <span className="param-title eq-strip-title font-bold tracking-wide text-white" style={{ whiteSpace: 'nowrap', fontSize: '1.05rem' }}>{title}</span>
          <Tooltip physics={physics} utility={utility} />
          <span className="cyber-badge font-mono font-bold tracking-wider px-2 py-0.5" style={{ marginLeft: 'auto', fontSize: '0.78rem', color: enabled ? activeColor : 'var(--text-muted)' }}>
            {badge}
          </span>
          <button
            type="button"
            className="cyber-badge font-mono font-bold px-2 py-0.5"
            aria-expanded={open}
            style={{ cursor: 'pointer', fontSize: '0.82rem', color: 'var(--text-main)' }}
          >
            {open ? 'CLOSE ▲' : 'EDIT ▼'}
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
                minWidth: 'max-content',
                alignItems: 'baseline',
                justifyContent: 'center',
                gap: '4px',
                whiteSpace: 'nowrap'
              }}
            >
              <span data-slot="c2-readout-label" data-param-key={paramKey} className="text-[0.78rem] uppercase tracking-wider text-[var(--text-muted)] font-semibold" style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{label}</span>
              <span data-slot="c2-readout-value" data-param-key={paramKey} className="text-[0.90rem] font-mono font-semibold" style={{ fontSize: '0.90rem', fontWeight: 600, color: activeColor }}>{value}</span>
            </div>
          ))}
        </div>
      </div>

      {open && (
        <div
          className="tactile-popover eq-popover"
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            zIndex: 50,
            padding: '12px',
            borderRadius: '6px',
            borderColor: `${activeColor}70`
          }}
        >
          {children}
        </div>
      )}
    </div>
  );
}

export function MappingDeck() {
  const [activePopover, setActivePopover] = useState(null); // 'pitch' | 'velocity' | 'filter' | 'overdrive' | 'eq' | null

  useEffect(() => {
    if (!activePopover) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setActivePopover(null);
    };
    const onPointerDown = (e) => {
      if (!e.target.closest?.(`[data-popover-root="${activePopover}"]`)) setActivePopover(null);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onPointerDown);
    };
  }, [activePopover]);
  const sculpt = useAppStore((s) => s.sculpt);
  const updateSculpt = useAppStore((s) => s.updateSculpt);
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
      className="cards-scroll-container flex-1 flex flex-col overflow-y-auto"
      style={{
        '--track-accent': activeColor,
        '--track-module-bg': `${activeColor}1a`,
        '--track-module-border': `${activeColor}45`,
      }}
    >
      {/* 1. MAPPING ENGINE */}
      <div className="cyber-panel col-inspector section-box">
        <div className="sticky top-0 z-20 grid grid-cols-2 gap-[15px] items-center pt-2 pb-3 mb-2 border-b border-[var(--border)] bg-[var(--panel-bg)] min-h-[90px]">
          <div className="flex flex-col items-start gap-1.5 pl-3">
            <h2>Rule The Cosmos</h2>
            <button
              type="button"
              role="switch"
              aria-checked={!rackBypassed}
              data-slot="c2-master-bypass"
              aria-label="Toggle Master FX Bypass"
              onClick={toggleRackBypass}
              className={`rack-bypass-btn cyber-badge text-[0.75rem] font-mono font-bold tracking-wider px-2.5 py-1 ${rackBypassed ? 'border-amber-400 text-amber-400 bg-amber-400/10 is-bypassed' : ''}`}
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
                height: '74px',
                minHeight: '74px',
                boxSizing: 'border-box',
                padding: '8px 12px',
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
                  <span className="param-title eq-strip-title font-bold tracking-wide text-white text-[0.95rem] font-mono whitespace-nowrap min-w-0">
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
            activePopover={activePopover}
            setActivePopover={setActivePopover}
            activeColor={activeColor}
          >
            <div className="mode-dropdown-bar">
              <span className="mode-dropdown-label">Slew Limiting</span>
              <button
                type="button"
                className="cyber-badge"
                role="switch"
                aria-checked={sculpt.slewEnabled}
                onClick={() => updateSculpt({ slewEnabled: !sculpt.slewEnabled })}
                style={{ cursor: 'pointer', color: sculpt.slewEnabled ? activeColor : 'var(--text-muted)' }}
              >
                {sculpt.slewEnabled ? 'ON' : 'OFF'}
              </button>
            </div>
            <DrawerFader paramKey="slewAttack"
              label="Attack Smoothing"
              value={sculpt.slewAttack}
              min={0}
              max={2000}
              step={10}
              defaultValue={100}
              unit=" ms"
              onChange={(slewAttack) => updateSculpt({ slewAttack })}
            />
            <SliderRow
              label="Decay Smoothing"
              value={sculpt.slewDecay}
              min={0}
              max={4000}
              step={10}
              defaultValue={500}
              unit=" ms"
              onChange={(slewDecay) => updateSculpt({ slewDecay })}
            />
            <div className="mode-dropdown-bar" style={{ marginTop: '12px' }}>
              <span className="mode-dropdown-label">Invert Curve</span>
              <button
                type="button"
                className="cyber-badge"
                role="switch"
                data-slot="c2-drawer-fader"
                data-param-key="invert"
                aria-checked={sculpt.invert}
                onClick={() => updateSculpt({ invert: !sculpt.invert })}
                style={{ cursor: 'pointer', color: sculpt.invert ? activeColor : 'var(--text-muted)' }}
              >
                {sculpt.invert ? 'INVERTED' : 'NORMAL'}
              </button>
            </div>
            <span className="param-desc">Flip data upside-down to create rhythmic ducking effects.</span>
          </ModuleStrip>

          {/* PITCH STRIP (Module 02 in rack order) */}
          <ModuleStrip
            id="pitch"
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
            activePopover={activePopover}
            setActivePopover={setActivePopover}
            activeColor={activeColor}
          >
            <DrawerFader paramKey="depth"
              label="Modulation Depth"
              value={pitchState.depth}
              min={0}
              max={100}
              defaultValue={50}
              unit="%"
              onChange={(depth) => updateTrackModule(activeTrack?.id, 'pitch', 'depth', depth)}
            />
            <DrawerFader paramKey="register"
              label="Octave"
              value={pitchState.register}
              displayValue={`${pitchState.register > 0 ? '+' : ''}${pitchState.register} (${pitchState.register === 0 ? 'Normal' : pitchState.register > 0 ? 'High' : 'Sub'})`}
              min={-2}
              max={2}
              defaultValue={0}
              onChange={(register) => updateTrackModule(activeTrack?.id, 'pitch', 'register', register)}
            />
            <DrawerFader paramKey="snap"
              label="Tune to Scale"
              value={pitchState.snap}
              displayValue={`${pitchState.snap}% (${pitchState.snap === 0 ? 'Raw Drift' : pitchState.snap === 100 ? 'Quantized' : 'Blended'})`}
              min={0}
              max={100}
              defaultValue={0}
              onChange={(snap) => updateTrackModule(activeTrack?.id, 'pitch', 'snap', snap)}
            />
            <DrawerFader paramKey="glide"
              label="Glide / Portamento"
              value={pitchState.glide}
              min={0}
              max={200}
              step={5}
              defaultValue={0}
              unit=" ms"
              onChange={(glide) => updateTrackModule(activeTrack?.id, 'pitch', 'glide', glide)}
            />
          </ModuleStrip>

          {/* VELOCITY STRIP (Module 02) */}
          <ModuleStrip
            id="velocity"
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
            activePopover={activePopover}
            setActivePopover={setActivePopover}
            activeColor={activeColor}
          >
            <div className="mode-dropdown-bar">
              <span className="mode-dropdown-label">Mode</span>
              <select
                value={velState.mode}
                onChange={(e) => updateTrackModule(activeTrack?.id, 'velocity', 'mode', e.target.value)}
              >
                <option value="saturation">Harmonic Saturation (Timbre Drive)</option>
                <option value="transient">Transient Punch (Attack Edge)</option>
                <option value="expander">VCA Expander (Dynamic Contrast)</option>
              </select>
            </div>
            <DrawerFader paramKey="depth"
              label="Modulation Depth"
              value={velState.depth}
              min={0}
              max={100}
              defaultValue={100}
              unit="%"
              onChange={(depth) => updateTrackModule(activeTrack?.id, 'velocity', 'depth', depth)}
            />
            <DrawerFader paramKey="floor"
              label="Base Floor"
              value={velState.floor}
              min={0}
              max={100}
              defaultValue={0}
              unit="%"
              onChange={(floor) => updateTrackModule(activeTrack?.id, 'velocity', 'floor', floor)}
            />
            <DrawerFader paramKey="curve"
              label="Drive / Ratio"
              value={velState.curve}
              displayValue={`${velState.curve}% (${velState.curve === 0 ? 'Linear' : velState.curve > 0 ? 'Punch' : 'Compressed'})`}
              min={-100}
              max={100}
              defaultValue={0}
              onChange={(curve) => updateTrackModule(activeTrack?.id, 'velocity', 'curve', curve)}
            />
            <DrawerFader paramKey="smooth"
              label="Envelope Smoothing"
              value={velState.smooth}
              min={0}
              max={500}
              step={5}
              defaultValue={0}
              unit=" ms"
              onChange={(smooth) => updateTrackModule(activeTrack?.id, 'velocity', 'smooth', smooth)}
            />
          </ModuleStrip>

          {/* REVERB STRIP (Module 03 - POST-FX aux, physically relocated above the fold) */}
          <CosmicReverbCard
            key="reverb"
            activeColor={activeColor}
            activeTrack={activeTrack}
            isOpen={activePopover === 'reverb'}
            onToggle={() => setActivePopover(activePopover === 'reverb' ? null : 'reverb')}
            onOpen={() => setActivePopover('reverb')}
          />

          {/* FILTER STRIP (Module 04) */}
          <ModuleStrip
            id="filter"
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
            activePopover={activePopover}
            setActivePopover={setActivePopover}
            activeColor={activeColor}
          >
            <div className="mode-dropdown-bar" data-slot="c2-drawer-mode" data-param-key="mode">
              <span className="mode-dropdown-label">Mode</span>
              <select
                value={filterState.mode || 'lowpass'}
                onChange={(e) => updateTrackModule(activeTrack?.id, 'filter', 'mode', e.target.value)}
              >
                <option value="lowpass">Lowpass</option>
                <option value="bandpass">Bandpass</option>
                <option value="highpass">Highpass</option>
              </select>
            </div>
            <DrawerFader paramKey="cutoff"
              label="Base Cutoff (Floor)"
              value={filterState.cutoff}
              min={20}
              max={5000}
              step={10}
              defaultValue={2500}
              unit=" Hz"
              onChange={(cutoff) => updateTrackModule(activeTrack?.id, 'filter', 'cutoff', cutoff)}
            />
            <DrawerFader paramKey="resonance"
              label="Resonance (Q)"
              value={filterState.resonance}
              displayValue={Number(filterState.resonance).toFixed(1)}
              min={0.1}
              max={10}
              step={0.1}
              defaultValue={1.5}
              onChange={(resonance) => updateTrackModule(activeTrack?.id, 'filter', 'resonance', resonance)}
            />
          </ModuleStrip>

          {/* ANALOG OVERDRIVE STRIP (Module 04) */}
          <ModuleStrip
            id="overdrive"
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
            activePopover={activePopover}
            setActivePopover={setActivePopover}
            activeColor={activeColor}
          >
            <div className="mode-dropdown-bar">
              <span className="mode-dropdown-label">Mode</span>
              <select
                value={driveMode.id}
                onChange={(e) => updateTrackModule(activeTrack?.id, 'overdrive', 'mode', e.target.value)}
              >
                {OVERDRIVE_MODES.map((m) => (
                  <option key={m.id} value={m.id}>{OVERDRIVE_DISPLAY[m.id]?.name || m.name}</option>
                ))}
              </select>
            </div>
            <DrawerFader paramKey="drive"
              label="Drive Amount"
              value={driveState.drive}
              min={0}
              max={100}
              defaultValue={50}
              unit="%"
              onChange={(drive) => updateTrackModule(activeTrack?.id, 'overdrive', 'drive', drive)}
            />
            <DrawerFader paramKey="tone"
              label="Mid Focus Sweep"
              value={driveState.tone}
              min={300}
              max={2500}
              step={50}
              defaultValue={800}
              unit=" Hz"
              onChange={(tone) => updateTrackModule(activeTrack?.id, 'overdrive', 'tone', tone)}
            />
            <DrawerFader paramKey="warmth"
              label="Harmonic Warmth (Even Order)"
              value={driveState.warmth}
              min={0}
              max={20}
              defaultValue={5}
              unit="%"
              onChange={(warmth) => updateTrackModule(activeTrack?.id, 'overdrive', 'warmth', warmth)}
            />
            <DrawerFader paramKey="mix"
              label="Dry / Wet Mix"
              value={driveState.mix}
              min={0}
              max={100}
              defaultValue={50}
              unit="%"
              onChange={(mix) => updateTrackModule(activeTrack?.id, 'overdrive', 'mix', mix)}
            />
          </ModuleStrip>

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
              aria-expanded={activePopover === 'eq'}
              onClick={() => setActivePopover((p) => (p === 'eq' ? null : 'eq'))}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return;
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setActivePopover((p) => (p === 'eq' ? null : 'eq'));
                }
              }}
              style={{
                height: '74px',
                minHeight: '74px',
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                padding: '8px 12px',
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
                  if (!eqState.enabled) setActivePopover('eq');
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
                  if (!eqState.enabled) setActivePopover('eq');
                  updateTrackModule(activeTrack?.id, 'eq', 'enabled', !eqState.enabled);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    if (!eqState.enabled) setActivePopover('eq');
                    updateTrackModule(activeTrack?.id, 'eq', 'enabled', !eqState.enabled);
                  }
                }}
              />
              </div>
              <span className="param-title eq-strip-title font-bold tracking-wide text-white" style={{ whiteSpace: 'nowrap', fontSize: '1.05rem' }}>{MODULE_REGISTRY.eq.title}</span>
              <Tooltip
                {...narrativeFor('eq')}
              />
              <span className="cyber-badge font-mono font-bold tracking-wider px-2 py-0.5" style={{ marginLeft: 'auto', fontSize: '0.78rem', color: eqState.enabled ? activeColor : 'var(--text-muted)' }}>
                {EQ_TOPOLOGY_LABELS[eqState.topology]?.badge || String(eqState.topology).toUpperCase()}
              </span>
              <button
                type="button"
                className="cyber-badge font-mono font-bold px-2 py-0.5"
                aria-expanded={activePopover === 'eq'}
                style={{ cursor: 'pointer', fontSize: '0.82rem', color: 'var(--text-main)' }}
              >
                {activePopover === 'eq' ? 'CLOSE ▲' : 'EDIT ▼'}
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
                      minWidth: 'max-content',
                      alignItems: 'baseline',
                      justifyContent: 'center',
                      gap: '4px',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    <span data-slot="c2-readout-label" data-param-key={bandKey} className="font-mono text-[0.78rem] font-semibold text-[var(--text-muted)]" style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{freq}</span>
                    <span data-slot="c2-readout-value" data-param-key={bandKey} className="text-[0.90rem] font-mono font-semibold" style={{ fontSize: '0.90rem', fontWeight: 600, color: activeColor }}>
                      {eqState[bandKey] > 0 ? '+' : ''}{Number(eqState[bandKey]).toFixed(1)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {activePopover === 'eq' && (
              <div
                className="tactile-popover eq-popover"
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 4px)',
                  left: 0,
                  right: 0,
                  zIndex: 50,
                  padding: '12px',
                  borderRadius: '6px',
                  borderColor: `${activeColor}70`
                }}
              >
                <div className="mode-dropdown-bar">
                  <span className="mode-dropdown-label">Mode</span>
                  <select
                    value={eqState.topology}
                    onChange={(e) => updateTrackModule(activeTrack?.id, 'eq', 'topology', e.target.value)}
                  >
                    <option value="api">{EQ_TOPOLOGY_LABELS.api.name}</option>
                    <option value="baxandall">{EQ_TOPOLOGY_LABELS.baxandall.name}</option>
                    <option value="pultec">{EQ_TOPOLOGY_LABELS.pultec.name}</option>
                  </select>
                </div>

                <div
                  className="eq-container"
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: '6px',
                    marginTop: '12px',
                    padding: '10px',
                    background: 'rgba(0,0,0,0.2)',
                    borderRadius: '6px',

                    opacity: eqState.enabled ? 1 : 0.5
                  }}
                >
                  {[['60', 'low'], ['250', 'lowMid'], ['1K', 'mid'], ['4K', 'highMid'], ['12K', 'high']].map(([freq, bandKey]) => (
                    <div
                      key={freq}
                      className="eq-band"
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        flex: 1,
                        minWidth: 0
                      }}
                    >
                      <div className="recessed-fader-track" style={{ height: '100px', padding: '0 4px' }}>
                        <div className="fader-zero-detent" />
                        <input
                          type="range"
                          data-slot="c2-drawer-fader"
                          data-param-key={bandKey}
                          className="eq-fader"
                          min="-12"
                          max="12"
                          step="0.1"
                          value={eqState[bandKey]}
                          onChange={(e) => updateTrackModule(activeTrack?.id, 'eq', bandKey, Number(e.target.value))}
                          onDoubleClick={() => updateTrackModule(activeTrack?.id, 'eq', bandKey, 0)}
                          style={{
                            writingMode: 'vertical-lr',
                            direction: 'rtl',
                            height: '100px',
                            margin: 0,
                            cursor: 'pointer'
                          }}
                        />
                      </div>
                      <span className="font-mono text-[0.78rem] text-[var(--text-dim)]" style={{ fontSize: '0.78rem', color: 'var(--text-dim, var(--text-muted))', marginTop: '8px' }}>
                        {freq}
                      </span>
                      <span className="cyber-badge font-mono text-[0.78rem] font-semibold" style={{ fontSize: '0.78rem', color: 'var(--accent)', fontWeight: 600, textAlign: 'center', maxWidth: '100%' }}>
                        {eqState[bandKey] > 0 ? '+' : ''}{Number(eqState[bandKey]).toFixed(1)} dB
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>



          {/* DELAY STRIP (Module 08: metric-synced, rendered into the track PCM) */}
          <ModuleStrip
            id="delay"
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
            activePopover={activePopover}
            setActivePopover={setActivePopover}
            activeColor={activeColor}
          >
            <div className="mode-dropdown-bar">
              <span className="mode-dropdown-label">Time</span>
              <select
                value={delayState.time}
                onChange={(e) => updateTrackModule(activeTrack?.id, 'delay', 'time', e.target.value)}
              >
                <option value="1/16">1/16 (Sixteenth)</option>
                <option value="1/8">1/8 (Eighth)</option>
                <option value="1/8D">1/8D (Dotted Eighth)</option>
                <option value="1/4">1/4 (Quarter)</option>
                <option value="1/2">1/2 (Half)</option>
              </select>
            </div>
            <DrawerFader paramKey="feedback"
              label="Feedback"
              value={delayState.feedback}
              min={0}
              max={85}
              defaultValue={30}
              unit="%"
              onChange={(feedback) => updateTrackModule(activeTrack?.id, 'delay', 'feedback', feedback)}
            />
            <DrawerFader paramKey="mix"
              label="Mix"
              value={delayState.mix}
              min={0}
              max={100}
              defaultValue={0}
              unit="%"
              onChange={(mix) => updateTrackModule(activeTrack?.id, 'delay', 'mix', mix)}
            />
          </ModuleStrip>

          {/* PAN STRIP (Module 06) */}
          <ModuleStrip
            id="pan"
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
            activePopover={activePopover}
            setActivePopover={setActivePopover}
            activeColor={activeColor}
          >
            <div className="mode-dropdown-bar">
              <span className="mode-dropdown-label">Mode</span>
              <select
                value={panState.mode}
                onChange={(e) => updateTrackModule(activeTrack?.id, 'pan', 'mode', e.target.value)}
              >
                <option value="transit">Transit Sweep (Left ➔ Right)</option>
                <option value="orbit">Cosmic Orbit (L ↔ R Pendulum)</option>
                <option value="data">Dynamic Flux (Modulated by Data)</option>
              </select>
            </div>
            <DrawerFader paramKey="depth"
              label="Modulation Depth"
              value={panState.depth}
              min={0}
              max={100}
              defaultValue={100}
              unit="%"
              onChange={(depth) => updateTrackModule(activeTrack?.id, 'pan', 'depth', depth)}
            />
            <DrawerFader paramKey="offset"
              label="Center Offset"
              value={panState.offset}
              displayValue={`${panState.offset}% (${panState.offset === 0 ? 'Center' : panState.offset < 0 ? 'Left' : 'Right'})`}
              min={-100}
              max={100}
              defaultValue={0}
              onChange={(offset) => updateTrackModule(activeTrack?.id, 'pan', 'offset', offset)}
            />
          </ModuleStrip>

          {/* DENSITY STRIP (Module 07) */}
          <ModuleStrip
            id="density"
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
            activePopover={activePopover}
            setActivePopover={setActivePopover}
            activeColor={activeColor}
          >
            <div className="mode-dropdown-bar">
              <span className="mode-dropdown-label">Mode</span>
              <select
                value={densityState.grid}
                onChange={(e) => updateTrackModule(activeTrack?.id, 'density', 'grid', Number(e.target.value))}
              >
                <option value={4}>1/4 Note (Beat Pulse)</option>
                <option value={8}>1/8 Note (Groove)</option>
                <option value={16}>1/16 Note (Fast Step)</option>
                <option value={32}>1/32 Note (Roll)</option>
              </select>
            </div>
            <DrawerFader paramKey="depth"
              label="Modulation Depth (Ratchet)"
              value={densityState.depth}
              min={0}
              max={100}
              defaultValue={75}
              unit="%"
              onChange={(depth) => updateTrackModule(activeTrack?.id, 'density', 'depth', depth)}
            />
            <DrawerFader paramKey="gate"
              label="Gate Length"
              value={densityState.gate}
              min={10}
              max={95}
              defaultValue={50}
              unit="%"
              onChange={(gate) => updateTrackModule(activeTrack?.id, 'density', 'gate', gate)}
            />
            <DrawerFader paramKey="thresh"
              label="Activity Threshold"
              value={densityState.thresh}
              min={0}
              max={90}
              defaultValue={20}
              unit="%"
              onChange={(thresh) => updateTrackModule(activeTrack?.id, 'density', 'thresh', thresh)}
            />
          </ModuleStrip>

        </div>
      </div>
    </div>
  );
}

