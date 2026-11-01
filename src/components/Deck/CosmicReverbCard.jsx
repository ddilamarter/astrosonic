import React, { useState, useEffect, useRef } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { Tooltip } from '../Common/Tooltip.jsx';
import { MODULE_REGISTRY } from '../../constants/moduleRegistry.js';
import ConvolutionLoader from './Reverb/ConvolutionLoader.jsx';
import { getSharedIREngine } from '../../dsp/ir-engine.js';
import { resolveAlgPresetKey } from '../../dsp/reverb-engine.js';
import { resolveConvPresetKey } from '../../dsp/ir-engine.js';
import { ALG_PRESETS, CONV_PRESETS } from '../../constants/reverbPresets.js';

export default function CosmicReverbCard({ activeTrack, activeColor, isOpen = false, onToggle, onOpen }) {
  const updateTrackModule = useAppStore((state) => state.updateTrackModule);

  const reverbState = activeTrack?.mappingModules?.reverb || {
    enabled: false,
    mode: 'freeverb',
    preset: 'station',
    decay: 2.0,
    damping: 6000,
    preDelay: 0,
    mix: 30,
    irName: 'Deep Space Void (4.8s)',
  };

  // Canonical modes: 'alg' | 'conv' (legacy 'freeverb' / 'ir' values are treated as aliases)
  const mode = reverbState.mode === 'conv' || reverbState.mode === 'ir' ? 'conv' : 'alg';
  const [algPreset, setAlgPreset] = useState(resolveAlgPresetKey(reverbState.preset));
  const [convPreset, setConvPreset] = useState(CONV_PRESETS[0].id);
  const [irFileName, setIrFileName] = useState(reverbState.irName || CONV_PRESETS[0].name);
  const [decay, setDecay] = useState(reverbState.decay ?? 2.0);
  const [damping, setDamping] = useState(reverbState.damping ?? 6000);
  const [preDelay, setPreDelay] = useState(reverbState.preDelay ?? 0);
  const [mix, setMix] = useState(reverbState.mix ?? 30);

  const fileInputRef = useRef(null);
  const canvasRef = useRef(null);
  const isEnabled = reverbState.enabled ?? false;

  // Keep local state in sync when switching tracks
  useEffect(() => {
    if (!activeTrack?.mappingModules?.reverb) return;
    const r = activeTrack.mappingModules.reverb;
    setDecay(r.decay ?? 2.0);
    setDamping(r.damping ?? 6000);
    setPreDelay(r.preDelay ?? 0);
    setMix(r.mix ?? 30);
    if (r.irName) setIrFileName(r.irName);
  }, [activeTrack?.id]);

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
    ['Mode', mode === 'alg' ? 'ALG' : 'CONV'],
    ['Decay', mode === 'alg' ? `${Number(decay).toFixed(1)}s` : `${preDelay}ms`],
    ['Mix', `${mix}%`],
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
          overflow: 'hidden',
        }}
      >
        {/* TIER 1: header row */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
          <div
            className={`jewel-led ${isEnabled ? 'on' : 'off'}`}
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
          <span className="param-title eq-strip-title" style={{ whiteSpace: 'nowrap', fontSize: '0.95rem' }}>{MODULE_REGISTRY.reverb.title}</span>
          <Tooltip
            physics="Algorithmic Freeverb tank or convolution against a sampled impulse response."
            utility="Places the track inside a simulated orbital, lunar, or cavernous space."
          />
          <span className="cyber-badge" style={{ marginLeft: 'auto', fontSize: '0.8rem', color: isEnabled ? activeColor : 'var(--text-muted)' }}>
            {mode === 'conv' ? 'CONV' : 'ALG'}
          </span>
          <span
            className="cyber-badge post-fx-badge"
            title="Post-insert aux send: sits after Pan at the end of the chain"
            style={{ fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.08em', color: isEnabled ? activeColor : 'var(--text-muted)', whiteSpace: 'nowrap' }}
          >
            [ POST-FX ]
          </span>
          <button
            type="button"
            className="cyber-badge"
            aria-expanded={isOpen}
            style={{ cursor: 'pointer', fontSize: '0.8rem', color: 'var(--text-main)' }}
          >
            {isOpen ? 'CLOSE â–²' : 'EDIT â–¼'}
          </button>
        </div>

        {/* TIER 2: real-time readouts */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', opacity: isEnabled ? 1 : 0.5 }}>
          {readouts.map(([label, value]) => (
            <div key={label} style={{ display: 'flex', flex: 1, minWidth: 0, alignItems: 'baseline', justifyContent: 'center', gap: '4px', whiteSpace: 'nowrap' }}>
              <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>{label}</span>
              <span style={{ fontSize: '0.75rem', fontWeight: 600, color: activeColor }}>{value}</span>
            </div>
          ))}
        </div>
      </div>

      {isOpen && (
      <div
        className={`tactile-popover eq-popover reverb-popover${mode === 'conv' ? ' reverb-popover-wide' : ''}`}
        style={{
          position: 'absolute',
          top: 'calc(100% + 4px)',
          // Reverb sits in Column 2 (right cell of .mapping-grid): CONV anchors right and grows LEFT
          left: mode === 'conv' ? 'auto' : 0,
          right: 0,
          width: mode === 'conv' ? 'calc(200% + 15px)' : '100%',
          maxWidth: 'calc(200% + 15px)',
          boxSizing: 'border-box',
          zIndex: 50,
          padding: '12px',
          borderRadius: '6px',
          borderColor: `${activeColor}70`,
        }}
      >
      {/* Bay Z3.1 - canonical Mode Dropdown Bar */}
      <div className="engine-toggle-group" role="group" aria-label="Reverb engine">
        {[['alg', 'ALGORITHMIC'], ['conv', 'CONVOLUTION']].map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={mode === key}
            className={`engine-toggle-btn${mode === key ? ' active' : ''}`}
            onClick={() => updateTrackModule(activeTrack.id, 'reverb', 'mode', key)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Control Body (dimmed when bypassed) */}
      <div className={`flex-1 flex flex-col justify-between transition-opacity ${isEnabled ? '' : 'opacity-50 pointer-events-none'}`}>
      {/* Parameter Controls */}
      <div className="my-3 space-y-3">
        {mode === 'alg' ? (
          <div className="space-y-2">
            <div className="mode-dropdown-bar">
              <span className="mode-dropdown-label">Preset</span>
              <select value={algPreset} onChange={(e) => handleAlgPresetChange(e.target.value)}>
                {ALG_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[9px] font-mono text-[var(--text-muted,#94a3b8)] w-11">DECAY</span>
              <input
                type="range"
                min="0.5"
                max="10.0"
                step="0.1"
                value={decay}
                style={{ accentColor: activeColor }}
                onDoubleClick={() => {
                  setDecay(2.5);
                  updateTrackModule(activeTrack.id, 'reverb', 'decay', 2.5);
                }}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setDecay(val);
                  updateTrackModule(activeTrack.id, 'reverb', 'decay', val);
                }}
                className="w-full h-1.5 bg-[var(--bg-color,#0d0f12)] rounded cursor-pointer"
              />
              <span className="text-[9px] font-mono text-[var(--text-muted,#94a3b8)] w-8 text-right">
                {decay.toFixed(1)}s
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[9px] font-mono text-[var(--text-muted,#94a3b8)] w-11">DAMP</span>
              <input
                type="range"
                min="1000"
                max="16000"
                step="250"
                value={damping}
                style={{ accentColor: activeColor }}
                onDoubleClick={() => {
                  setDamping(6000);
                  updateTrackModule(activeTrack.id, 'reverb', 'damping', 6000);
                }}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setDamping(val);
                  updateTrackModule(activeTrack.id, 'reverb', 'damping', val);
                }}
                className="w-full h-1.5 bg-[var(--bg-color,#0d0f12)] rounded cursor-pointer"
              />
              <span className="text-[9px] font-mono text-[var(--text-muted,#94a3b8)] w-8 text-right">
                {Math.round(damping / 100) / 10}k
              </span>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 pt-1">
            {/* Left column: preset + IR loader */}
            <div className="space-y-2 min-w-0">
              <div className="mode-dropdown-bar">
                <span className="mode-dropdown-label">Preset</span>
                <select value={convPreset} onChange={(e) => handleConvPresetChange(e.target.value)}>
                {CONV_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
                <option value="custom">Custom WAV Upload...</option>
                </select>
              </div>

              <ConvolutionLoader
                activeColor={activeColor}
                irFileName={irFileName}
                fileInputRef={fileInputRef}
                onLoaded={(cleanName) => {
                  setIrFileName(cleanName);
                  setConvPreset('custom');
                  updateTrackModule?.(activeTrack.id, 'reverb', 'irName', cleanName);
                  bumpIrRev();
                }}
              />
            </div>

            {/* Right column: IR waveform, pre-delay, mix */}
            <div className="space-y-2 min-w-0">
              <canvas
                ref={canvasRef}
                width={220}
                height={64}
                className="w-full h-14 rounded border border-[var(--border,#2d3748)]/50 bg-[var(--bg-color,#0d0f12)]/80"
              />

            <div className="flex items-center gap-2">
              <span className="text-[9px] font-mono text-[var(--text-muted,#94a3b8)] w-11">PRE-DEL</span>
              <input
                type="range"
                min="0"
                max="200"
                step="5"
                value={preDelay}
                style={{ accentColor: activeColor }}
                onDoubleClick={() => {
                  setPreDelay(0);
                  updateTrackModule(activeTrack.id, 'reverb', 'preDelay', 0);
                }}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setPreDelay(val);
                  updateTrackModule(activeTrack.id, 'reverb', 'preDelay', val);
                }}
                className="w-full h-1.5 bg-[var(--bg-color,#0d0f12)] rounded cursor-pointer"
              />
              <span className="text-[9px] font-mono text-[var(--text-muted,#94a3b8)] w-8 text-right">
                {preDelay}ms
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[9px] font-mono font-bold text-[var(--text-muted,#94a3b8)] w-11">MIX</span>
              <input
                type="range"
                min="0"
                max="100"
                value={mix}
                style={{ accentColor: activeColor }}
                onDoubleClick={() => {
                  setMix(30);
                  updateTrackModule(activeTrack.id, 'reverb', 'mix', 30);
                }}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setMix(val);
                  updateTrackModule(activeTrack.id, 'reverb', 'mix', val);
                }}
                className="w-full h-1.5 bg-[var(--bg-color,#0d0f12)] rounded cursor-pointer"
              />
              <span className="text-[9px] font-mono font-bold text-[var(--text-main,#e2e8f0)] w-8 text-right">
                {mix}%
              </span>
            </div>
            </div>
          </div>
        )}
      </div>

      {mode === 'alg' && (<>
      {/* Waveform Display */}
      <div className="my-1">
        <canvas
          ref={canvasRef}
          width={220}
          height={64}
          className="w-full h-16 rounded border border-[var(--border,#2d3748)]/50 bg-[var(--bg-color,#0d0f12)]/80"
        />
      </div>

      {/* Mix Slider */}
      <div className="flex items-center gap-2 pt-2 border-t border-[var(--border,#2d3748)]/40">
        <span className="text-[9px] font-mono font-bold text-[var(--text-muted,#94a3b8)] w-11">MIX</span>
        <input
          type="range"
          min="0"
          max="100"
          value={mix}
          style={{ accentColor: activeColor }}
          onDoubleClick={() => {
            setMix(30);
            updateTrackModule(activeTrack.id, 'reverb', 'mix', 30);
          }}
          onChange={(e) => {
            const val = Number(e.target.value);
            setMix(val);
            updateTrackModule(activeTrack.id, 'reverb', 'mix', val);
          }}
          className="w-full h-1.5 bg-[var(--bg-color,#0d0f12)] rounded cursor-pointer"
        />
        <span className="text-[9px] font-mono font-bold text-[var(--text-main,#e2e8f0)] w-8 text-right">
          {mix}%
        </span>
      </div>
      </>)}
      </div>
      </div>
      )}
    </div>
  );
}

