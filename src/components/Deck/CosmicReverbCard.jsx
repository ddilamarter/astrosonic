import React, { useState, useEffect, useRef } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { Tooltip } from '../Common/Tooltip.jsx';
import { ZONE_C2_MODULE_TOOLTIPS } from '../../constants/blueprintManifest.js';
import { MODULE_REGISTRY } from '../../constants/moduleRegistry.js';
import { REVERB_PRESET_NAMES } from '../../dsp/reverbCircuits.js';
import { getSharedIREngine, describeIr } from '../../dsp/ir-engine.js';
import { resolveAlgPresetKey } from '../../dsp/reverb-engine.js';
import { resolveConvPresetKey } from '../../dsp/ir-engine.js';
import { ALG_PRESETS, CONV_PRESETS } from '../../constants/reverbPresets.js';

export default function CosmicReverbCard({ activeTrack, activeColor }) {
  const updateTrackModule = useAppStore((state) => state.updateTrackModule);
  const toggleFloatingLab = useAppStore((state) => state.toggleFloatingLab);
  const isOpen = useAppStore((state) => Boolean(state.floatingLabs?.REVERB?.open));
  const onToggle = () => toggleFloatingLab('REVERB');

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
  const [preDelay, setPreDelay] = useState(reverbState.preDelay ?? 12);

  const fileInputRef = useRef(null);
  const canvasRef = useRef(null);
  const isEnabled = reverbState.enabled ?? false;

  // Keep local state in sync when switching tracks
  useEffect(() => {
    if (!activeTrack?.mappingModules?.reverb) return;
    const r = activeTrack.mappingModules.reverb;
    setDecay(r.decay ?? 1.4);
    setPreDelay(r.preDelay ?? 12);
    if (r.irName) setIrFileName(r.irName);
  }, [
    activeTrack?.id,
    activeTrack?.mappingModules?.reverb?.decay,
    activeTrack?.mappingModules?.reverb?.preDelay,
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
    updateTrackModule(activeTrack.id, 'reverb', 'enabled', !isEnabled);
  };

  // Header pill mirrors the PRESET dropdown in ReverbLabView (factory name, else 'Custom').
  const presetLabel = REVERB_PRESET_NAMES.includes(reverbState.preset) ? reverbState.preset : 'Custom';
  const wetPct = Math.round(Math.max(0, Math.min(100, Number(reverbState.mix ?? 30))));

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
        className="tactile-chassis eq-strip cursor-pointer"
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
            tip={ZONE_C2_MODULE_TOOLTIPS.reverb}
            dataSlot="c2-module-help"
            moduleId="reverb"
          />
          <span
            className="cyber-badge font-mono font-bold tracking-wider px-2 py-0.5 truncate max-w-[130px]"
            title={presetLabel}
            style={{ marginLeft: 'auto', fontSize: '0.625rem', color: isEnabled ? activeColor : 'var(--text-muted)' }}
          >
            {presetLabel}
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

        {/* TIER 2: uniform live WET readout */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', overflow: 'visible', opacity: isEnabled ? 1 : 0.8 }}>
          <span data-slot="c2-wet-readout" className="font-mono font-semibold" style={{ fontSize: '0.6875rem', fontWeight: 600, color: activeColor, whiteSpace: 'nowrap' }}>
            {`WET ${wetPct}%`}
          </span>
        </div>
      </div>

    </div>
  );
}

