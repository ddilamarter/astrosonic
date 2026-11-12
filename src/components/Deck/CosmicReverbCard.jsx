import React, { useState, useEffect, useRef } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { Tooltip } from '../Common/Tooltip.jsx';
import { LabLauncher } from '../Primitives/LabLauncher.jsx';
import { getModulePhysicsNarrative } from '../../constants/moduleDspPhysics.js';
import { MODULE_REGISTRY } from '../../constants/moduleRegistry.js';
import { getSharedIREngine, describeIr } from '../../dsp/ir-engine.js';
import { resolveAlgPresetKey } from '../../dsp/reverb-engine.js';
import { resolveConvPresetKey } from '../../dsp/ir-engine.js';
import { ALG_PRESETS, CONV_PRESETS } from '../../constants/reverbPresets.js';

export default function CosmicReverbCard({ activeTrack, activeColor, isOpen = false, onToggle, onOpen }) {
  const updateTrackModule = useAppStore((state) => state.updateTrackModule);
  const openFloatingLab = useAppStore((state) => state.openFloatingLab);
  const toggleFloatingLab = useAppStore((state) => state.toggleFloatingLab);
  const customDatasets = useAppStore((state) => state.customDatasets || []);
  const activeDatasetId = activeTrack?.dataType || 'vela-pulsar';
  const reverbNarrative = getModulePhysicsNarrative('reverb', activeDatasetId, customDatasets);

  const reverbState = activeTrack?.mappingModules?.reverb || {
    enabled: false,
    mode: 'conv',
    irId: 'observatory',
    preset: 'station',
    decay: 1.4,
    size: 35,
    lowCut: 150,
    preDelay: 12,
    mix: 25,
    irName: 'Deep Space Void (4.8s)',
  };

  // Canonical modes: 'alg' | 'conv' (legacy 'freeverb' / 'ir' values are treated as aliases)
  const mode = reverbState.mode === 'conv' || reverbState.mode === 'ir' ? 'conv' : 'alg';
  const spaceInfo = describeIr(reverbState.irId || 'deep_space', reverbState.irName);
  const [algPreset, setAlgPreset] = useState(resolveAlgPresetKey(reverbState.preset));
  const [convPreset, setConvPreset] = useState(CONV_PRESETS[0].id);
  const [irFileName, setIrFileName] = useState(reverbState.irName || CONV_PRESETS[0].name);
  const [decay, setDecay] = useState(reverbState.decay ?? 1.4);
  const [size, setSize] = useState(reverbState.size ?? 35);
  const [lowCut, setLowCut] = useState(reverbState.lowCut ?? 150);
  const [preDelay, setPreDelay] = useState(reverbState.preDelay ?? 12);
  const [mix, setMix] = useState(reverbState.mix ?? 25);

  const fileInputRef = useRef(null);
  const canvasRef = useRef(null);
  const isEnabled = reverbState.enabled ?? false;

  // Keep local state in sync when switching tracks
  useEffect(() => {
    if (!activeTrack?.mappingModules?.reverb) return;
    const r = activeTrack.mappingModules.reverb;
    setDecay(r.decay ?? 1.4);
    setSize(r.size ?? 35);
    setLowCut(r.lowCut ?? 150);
    setPreDelay(r.preDelay ?? 12);
    setMix(r.mix ?? 25);
    if (r.irName) setIrFileName(r.irName);
  }, [
    activeTrack?.id,
    activeTrack?.mappingModules?.reverb?.decay,
    activeTrack?.mappingModules?.reverb?.size,
    activeTrack?.mappingModules?.reverb?.lowCut,
    activeTrack?.mappingModules?.reverb?.preDelay,
    activeTrack?.mappingModules?.reverb?.mix,
  ]);

  // Render impulse waveform canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;

    ctx.clearRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, height / 2);
    ctx.lineTo(width, height / 2);
    ctx.stroke();

    ctx.strokeStyle = activeColor || '#00e5ff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();

    // Convolution: draw the real decoded IR from the shared engine
    if (mode === 'conv') {
      const ir = getSharedIREngine();
      if (ir.activeIRBuffer) {
        ir.drawIRWaveform(canvas, activeColor || '#00e5ff');
        return;
      }
    }

    const points = width;
    const tau = mode === 'alg' ? Math.max(0.3, decay / 2.5) : 1.8;
    const preDelayPixels = Math.floor((preDelay / 200) * (width * 0.25));

    for (let x = 0; x < points; x++) {
      if (x < preDelayPixels) {
        ctx.lineTo(x, height / 2);
        continue;
      }
      const t = (x - preDelayPixels) / (points - preDelayPixels);
      const envelope = Math.exp(-t * (4.5 / tau));
      const noise = (Math.random() * 2 - 1) * envelope;
      const y = height / 2 + noise * (height * 0.44);

      if (x === preDelayPixels) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
  }, [activeColor, decay, preDelay, mode, convPreset, irFileName, isOpen, reverbState.irRev]);

  const togglePower = () => {
    // Asymmetric auto-open: LED ON opens the drawer; LED OFF leaves it open for A/B bypass
    if (!isEnabled) {
      onOpen?.();
    }
    updateTrackModule(activeTrack.id, 'reverb', 'enabled', !isEnabled);
  };

  const readouts = [
    ['PRE', `${Math.round(preDelay)}ms`, 'preDelay'],
    ['DECAY', `${Number(decay).toFixed(1)}s`, 'decay'],
    ['SIZE', `${Math.round(size)}%`, 'size'],
    ['LOCUT', `${Math.round(lowCut)}Hz`, 'lowCut'],
    ['MIX', `${Math.round(mix)}%`, 'mix'],
  ];

  const drawerFaders = [
    { key: 'preDelay', label: 'PRE', min: 0, max: 250, step: 1, value: preDelay, reset: 12, set: setPreDelay, fmt: (v) => `${Math.round(v)}ms` },
    { key: 'decay', label: 'DECAY', min: 0.5, max: 10, step: 0.1, value: decay, reset: 1.4, set: setDecay, fmt: (v) => `${Number(v).toFixed(1)}s` },
    { key: 'size', label: 'SIZE', min: 0, max: 100, step: 1, value: size, reset: 35, set: setSize, fmt: (v) => `${Math.round(v)}%` },
    { key: 'lowCut', label: 'LOCUT', min: 20, max: 1000, step: 5, value: lowCut, reset: 150, set: setLowCut, fmt: (v) => `${Math.round(v)}Hz` },
    { key: 'mix', label: 'MIX', min: 0, max: 100, step: 1, value: mix, reset: 25, set: setMix, fmt: (v) => `${Math.round(v)}%` },
  ];

  const handleFileUpload = (file) => {
    if (!file) return;
    const cleanName = file.name.replace(/\.[^/.]+$/, '');
    setIrFileName(cleanName);
    setConvPreset('custom');
    if (updateTrackModule) {
      updateTrackModule(activeTrack.id, 'reverb', 'irName', cleanName);
    }
  };

  const handleAlgPresetChange = (key) => {
    const id = resolveAlgPresetKey(key);
    setAlgPreset(id);
    if (updateTrackModule) {
      updateTrackModule(activeTrack.id, 'reverb', 'preset', id);
    }
  };

  // Bumps a revision stamp on the track so the render pipeline regenerates with the new IR
  const bumpIrRev = () => updateTrackModule?.(activeTrack.id, 'reverb', 'irRev', Date.now());

  const handleConvPresetChange = async (key) => {
    setConvPreset(key);
    if (key === 'custom') {
      fileInputRef.current?.click();
    } else {
      const id = resolveConvPresetKey(key);
      const p = CONV_PRESETS.find((preset) => preset.id === id);
      if (p && updateTrackModule) {
        await getSharedIREngine().loadBuiltinPreset(id);
        setIrFileName(p.name);
        updateTrackModule(activeTrack.id, 'reverb', 'irName', p.name);
        bumpIrRev();
      }
    }
  };

  return (
    <div
      data-popover-root="reverb"
      data-slot="c2-module-strip"
      data-module-id="reverb"
      className="eq-module-wrapper"
      style={{ position: 'relative', flexShrink: 0, alignSelf: 'start' }}
    >
      <div
        className="tactile-chassis eq-strip"
        role="button"
        tabIndex={0}
        aria-expanded={isOpen}
        onClick={() => onToggle?.()}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggle?.();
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
          overflow: 'hidden',
        }}
      >
        {/* TIER 1: header row */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
          <div
            className={`jewel-led ${isEnabled ? 'on' : 'off'}`}
            data-slot="c2-module-power"
            role="switch"
            aria-checked={isEnabled}
            aria-label="Toggle Cosmic Reverb"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              togglePower();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                togglePower();
              }
            }}
          />
          <span className="param-title eq-strip-title font-bold tracking-wide text-white" style={{ whiteSpace: 'nowrap', fontSize: '0.75rem' }}>{MODULE_REGISTRY.reverb.title}</span>
          <Tooltip
            physics={`[${reverbNarrative.targetName}] ${reverbNarrative.physics}`}
            utility={reverbNarrative.utility}
          />
          <span className="cyber-badge font-mono font-bold tracking-wider px-2 py-0.5" style={{ marginLeft: 'auto', fontSize: '0.625rem', color: isEnabled ? activeColor : 'var(--text-muted)' }}>
            {mode === 'conv' ? 'CONV' : 'ALG'}
          </span>
          <span
            className="cyber-badge post-fx-badge select-none pointer-events-none cursor-default py-0 px-1.5 leading-none text-[10px]"
            title="Post-insert aux send: sits after Pan at the end of the chain"
            style={{ fontWeight: 700, letterSpacing: '0.08em', color: isEnabled ? activeColor : 'var(--text-muted)', whiteSpace: 'nowrap', opacity: 0.8 }}
          >
            [ POST-FX ]
          </span>
          <button
            type="button"
            className="cyber-badge font-mono font-bold px-2 py-0.5"
            aria-expanded={isOpen}
            style={{ cursor: 'pointer', fontSize: '0.7rem', color: 'var(--text-main)' }}
          >
            {isOpen ? 'CLOSE \u25B2' : 'EDIT \u25BC'}
          </button>
        </div>

        {/* TIER 2: real-time readouts */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', overflow: 'visible', opacity: isEnabled ? 1 : 0.8 }}>
          {readouts.map(([label, value, paramKey]) => (
            <div key={label} style={{ display: 'flex', flex: 1, minWidth: 'max-content', alignItems: 'baseline', justifyContent: 'center', gap: '4px', whiteSpace: 'nowrap' }}>
              <span data-slot="c2-readout-label" data-param-key={paramKey} className="text-[0.625rem] uppercase tracking-wider text-[var(--text-muted)] font-semibold" style={{ fontSize: '0.625rem', color: 'var(--text-muted)' }}>{label}</span>
              <span data-slot="c2-readout-value" data-param-key={paramKey} className="text-[0.6875rem] font-mono font-semibold" style={{ fontSize: '0.6875rem', fontWeight: 600, color: activeColor }}>{value}</span>
            </div>
          ))}
        </div>
      </div>

      {isOpen && (
      <div
        className="tactile-popover eq-popover reverb-popover"
        style={{
          position: 'absolute',
          top: 'calc(100% + 4px)',
          // Single-column popover in both modes (convolution editing lives in the floating Reverb Lab)
          left: 0,
          right: 0,
          width: '100%',
          maxWidth: '100%',
          boxSizing: 'border-box',
          zIndex: 50,
          padding: '12px',
          borderRadius: '6px',
          borderColor: `${activeColor}70`,
        }}
      >
      {/* Top row: Reverb Lab launcher (unified layout for both engine modes) */}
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
            onToggle?.();
          }}
        />
      </div>

      {/* Control Body (dimmed when bypassed) */}
      <div className={`flex-1 flex flex-col justify-between transition-opacity ${isEnabled ? '' : 'opacity-50 pointer-events-none'}`}>
      <div className="space-y-2">
        {drawerFaders.map(({ key, label, min, max, step, value, reset, set, fmt }) => (
          <div key={key} className="flex items-center gap-2">
            <span className="text-[0.625rem] uppercase tracking-wider text-[var(--text-muted)] font-medium w-11">{label}</span>
            <input
              type="range"
              data-slot="c2-drawer-fader"
              data-param-key={key}
              min={min}
              max={max}
              step={step}
              value={value}
              style={{ accentColor: activeColor }}
              onDoubleClick={() => {
                set(reset);
                updateTrackModule(activeTrack.id, 'reverb', key, reset);
              }}
              onChange={(e) => {
                const val = Number(e.target.value);
                set(val);
                updateTrackModule(activeTrack.id, 'reverb', key, val);
              }}
              className="w-full h-1.5 bg-[var(--bg-color,#0d0f12)] rounded cursor-pointer"
            />
            <span className="text-[0.7rem] font-mono font-semibold text-[var(--text-main,#e2e8f0)] w-14 text-right">
              {fmt(value)}
            </span>
          </div>
        ))}
      </div>
      </div>
      </div>
      )}
    </div>
  );
}

