import React, { useEffect, useRef } from 'react';
import { useAppStore, createSoundShaper, normalizeModuleMix } from '../../store/useAppStore.js';
import { VolcaShaperSplit, reverbTelemetryNorms } from '../Deck/VolcaShaperSplit.jsx';
import { DrawerFader } from '../Deck/ModuleDrawerViews.jsx';
import { REVERB_DECAY_MIN_S, REVERB_DECAY_MAX_S, REVERB_PRESET_NAMES, REVERB_HIGHDAMP_MIN_HZ, REVERB_HIGHDAMP_MAX_HZ, resolveReverbMode, resolveReverbShaperTarget, buildReverbCircuitIR, decayFromNorm, normFromDecay } from '../../dsp/reverbCircuits.js';
import { VOLCA_HEADER_MIX_DEFAULTS } from '../../constants/blueprintManifest.js';
import { getActiveSynthEngine } from '../../dsp/synth-engine.js';

// Compact 2-bay 04 REVERB (SPACE BLOOM). Pure presentation over mappingModules.reverb (the single canonical source).
const PREVIEW_H = 28;
const PREVIEW_COLS = 320;

/** Live 44px decay envelope: pre-delay gap, then the circuit's impulse envelope (same network as the audio). */
function drawPreview(canvas, buf, preMs, color) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const total = buf.length || 1;
  const preX = Math.min(w, (preMs / 1000) * buf.sampleRate / total * w);
  if (preX > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(0, 0, preX, h);
  }
  const d = buf.getChannelData(0);
  const step = Math.max(1, Math.floor(total / PREVIEW_COLS));
  ctx.strokeStyle = color;
  ctx.beginPath();
  for (let x = 0; x < PREVIEW_COLS; x++) {
    let m = 0;
    const o = Math.floor(x * total / PREVIEW_COLS);
    for (let j = 0; j < step; j++) m = Math.max(m, Math.abs(d[o + j] || 0));
    const px = (x / PREVIEW_COLS) * w;
    ctx.moveTo(px, h / 2 - m * h * 0.9);
    ctx.lineTo(px, h / 2 + m * h * 0.9);
  }
  ctx.stroke();
}


export function ReverbLabView() {
  const tracks = useAppStore((s) => s.tracks);
  const selectedTrackId = useAppStore((s) => s.selectedTrackId);
  const updateTrackModule = useAppStore((s) => s.updateTrackModule);
  const rackBypassed = useAppStore((s) => s.rackBypassed);
  const target = (tracks || []).find((t) => t.id === selectedTrackId) || (tracks || [])[0];
  const rev = target?.mappingModules?.reverb || {};
  const color = target?.color || '#00e5ff';
  const mixDefault = VOLCA_HEADER_MIX_DEFAULTS.reverb ?? 30;
  const mix = normalizeModuleMix(rev.mix, mixDefault);
  const mixDimmed = rev.enabled === false || rackBypassed;
  const mode = resolveReverbMode(rev.mode);
  const decay = Math.max(REVERB_DECAY_MIN_S, Math.min(REVERB_DECAY_MAX_S, Number(rev.decay) || 0.35));
  const preDelay = Math.max(0, Math.min(250, Number(rev.preDelay ?? 6)));
  const size = Math.max(0, Math.min(100, Number(rev.size ?? 12)));
  const diffusion = Math.max(0, Math.min(100, Number(rev.diffusion ?? 25)));
  const modulation = Math.max(0, Math.min(100, Number(rev.modulation ?? 0)));
  const lowCut = Math.max(20, Math.min(400, Number(rev.lowCut ?? 110)));
  const highDamp = Math.max(REVERB_HIGHDAMP_MIN_HZ, Math.min(REVERB_HIGHDAMP_MAX_HZ, Number(rev.highDamp ?? rev.damping ?? 9500)));
  const presetName = rev.preset === 'Custom' || REVERB_PRESET_NAMES.includes(rev.preset) ? rev.preset : 'Custom';
  const applyReverbPreset = useAppStore((s) => s.applyReverbPreset);
  const shaper = { ...createSoundShaper(), ...(rev.soundShaper || {}) };
  const canvasRef = useRef(null);

  const setParam = (key, val) => {
    if (target) updateTrackModule(target.id, 'reverb', key, val);
  };
  const handleMixChange = (v) => setParam('mix', normalizeModuleMix(v, mixDefault));

  // Live 44px preview: the same circuit IR the convolver plays, redrawn when any shaping control changes.
  useEffect(() => {
    const ir = buildReverbCircuitIR({ mode, decaySec: decay, highDampHz: highDamp, preDelayMs: preDelay, lowCutHz: lowCut, size, diffusion, modulation, sampleRate: 44100 });
    drawPreview(canvasRef.current, ir, preDelay, color);
  }, [mode, decay, highDamp, preDelay, lowCut, size, diffusion, modulation, color]);

  // Always-live in-situ audition (SynthEngine.createLabAudition): while the transport plays, the track-sum bus is
  // streamed through the same circuit IR (wet tail only). Live knobs push through handle.update() without a rebuild.
  const auditionRef = useRef(null);
  const auditionParamsRef = useRef({});
  auditionParamsRef.current = { preDelay, damp: highDamp, lowCut, mix, enabled: rev.enabled !== false && !rackBypassed };
  const isPlaying = useAppStore((s) => s.isPlaying);
  useEffect(() => {
    const stop = () => {
      const a = auditionRef.current;
      if (a) { try { a.handle.stop(); } catch (e) { /* noop */ } auditionRef.current = null; }
    };
    if (!isPlaying) { stop(); return undefined; }
    let cancelled = false;
    (async () => {
      const synth = getActiveSynthEngine();
      if (!synth) return;
      synth.initAudioContext();
      if (synth.audioCtx.state === 'suspended') await synth.audioCtx.resume();
      if (cancelled) return;
      stop();
      const ir = buildReverbCircuitIR({ mode, decaySec: decay, highDampHz: highDamp, preDelayMs: preDelay, lowCutHz: lowCut, size, diffusion, modulation, sampleRate: 44100 });
      const handle = synth.createLabAudition({ buffer: ir, ...auditionParamsRef.current });
      if (handle) auditionRef.current = { handle };
    })();
    return () => { cancelled = true; stop(); };
  }, [isPlaying]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const a = auditionRef.current;
    if (a?.handle) a.handle.update(auditionParamsRef.current);
  }, [preDelay, highDamp, lowCut, mix, rev.enabled, rackBypassed]);

  const shaperTarget = resolveReverbShaperTarget(useAppStore((s) => s.reverbShaperTarget));
  const diffTel = reverbTelemetryNorms(diffusion, shaper, 'diffusion');
  // DAMP telemetry runs on the 0..100 % track of the HIGH DAMP range (500 Hz..18 kHz), so the Hz value is normalised before the pip math.
  const highDampPct = Math.round(((highDamp - REVERB_HIGHDAMP_MIN_HZ) / (REVERB_HIGHDAMP_MAX_HZ - REVERB_HIGHDAMP_MIN_HZ)) * 100);
  const sizeTel = reverbTelemetryNorms(size, shaper, 'size');
  const dampTel = reverbTelemetryNorms(highDampPct, shaper, 'highDamp');
  const faders = [
    { key: 'preDelay', label: 'PRE-DELAY', min: 0, max: 250, step: 1, value: preDelay, unit: ' ms', defaultValue: 6 },
    { key: 'decay', label: 'DECAY', min: 0, max: 100, step: 1, value: Math.round(normFromDecay(mode, decay) * 100), displayValue: `${decay.toFixed(2)} s`, unit: '', defaultValue: Math.round(normFromDecay(mode, 0.35) * 100) },
    { key: 'size', label: 'SIZE', min: 0, max: 100, step: 1, value: size, unit: '%', defaultValue: 12 },
    { key: 'diffusion', label: 'DIFFUSION', min: 0, max: 100, step: 1, value: diffusion, unit: '%', defaultValue: 25 },
    { key: 'modulation', label: 'MODULATION', min: 0, max: 100, step: 1, value: modulation, unit: '%', defaultValue: 0 },
    { key: 'lowCut', label: 'LOW CUT', min: 20, max: 400, step: 1, value: lowCut, unit: ' Hz', defaultValue: 110 },
    { key: 'highDamp', label: 'HIGH DAMP', min: REVERB_HIGHDAMP_MIN_HZ, max: REVERB_HIGHDAMP_MAX_HZ, step: 100, value: highDamp, displayValue: `${(highDamp / 1000).toFixed(1)} kHz`, unit: '', defaultValue: 9500 },
  ];
  // Corridor telemetry only for the active TARGET (SIZE / DIFFUSION / HIGH DAMP; WET rides DRY/WET). Finite-guarded via reverbTelemetryNorms.
  const telemetryFor = (key) => (key === 'size' ? sizeTel : key === 'diffusion' ? diffTel : key === 'highDamp' ? dampTel : null);
  const telemetryOn = (key) => Boolean(shaper.enabled && telemetryFor(key) && shaperTarget === key);
  const renderFader = (f) => (
    <DrawerFader
      key={f.key}
      paramKey={f.key}
      label={f.label}
      value={f.value}
      displayValue={f.displayValue}
      min={f.min}
      max={f.max}
      step={f.step}
      unit={f.unit}
      defaultValue={f.defaultValue}
      onChange={(v) => setFader(f.key, v)}
      anchorNorm={telemetryOn(f.key) ? telemetryFor(f.key).anchorNorm : null}
      targetNorm={telemetryOn(f.key) ? telemetryFor(f.key).targetNorm : null}
    />
  );
  const setFader = (key, v) => {
    if (key === 'decay') setParam('decay', decayFromNorm(mode, Number(v) / 100));
    else if (key === 'highDamp') setParam('highDamp', Number(v));
    else setParam(key, Number(v));
  };


  return (
    <div className="contents" data-slot="reverb-lab-root">
      <VolcaShaperSplit moduleName="reverb">
        <div className="flex flex-col gap-1.5 min-w-0 pb-3" data-slot="reverb-left-controls">
          <div className="mode-dropdown-bar">
            <span className="mode-dropdown-label">PRESET</span>
            <select
              data-slot="reverb-preset"
              aria-label="Reverb preset"
              value={presetName}
              onChange={(e) => (e.target.value === 'Custom' ? null : applyReverbPreset(target?.id, e.target.value))}
              className="pr-7"
            >
              {REVERB_PRESET_NAMES.map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
              <option value="Custom" disabled>Custom</option>
            </select>
          </div>
          <canvas
            ref={canvasRef}
            data-slot="reverb-decay-preview"
            width={PREVIEW_COLS}
            height={PREVIEW_H}
            style={{ height: `${PREVIEW_H}px` }}
            className="w-full rounded border border-[var(--border)] bg-[var(--bg-color,#0d0f12)]"
          />
          {renderFader(faders[0])}
          {renderFader(faders[1])}
          {renderFader(faders[2])}
          <div className="grid grid-cols-2 gap-3" data-slot="reverb-diff-mod-row">
            {renderFader(faders[3])}
            {renderFader(faders[4])}
          </div>
          <div className="grid grid-cols-2 gap-3" data-slot="reverb-filter-row">
            {renderFader(faders[5])}
            {renderFader(faders[6])}
          </div>
        </div>
      </VolcaShaperSplit>
    </div>
  );
}

export default ReverbLabView;


