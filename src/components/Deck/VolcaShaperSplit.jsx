import React, { useEffect, useRef } from 'react';
import { useAppStore, createSoundShaper } from '../../store/useAppStore.js';
import { SliderRow } from '../Common/SliderRow.jsx';
import { computeFilterVocalWah, evaluateSoundShaper, stepSecondsFor } from '../../dsp/soundShaperEngine.js';
import { getActiveSynthEngine } from '../../dsp/synth-engine.js';

// Pre-voiced macro badges + target faders per eligible module (fixed mapping, no dropdowns).
export const SHAPER_MACROS = Object.freeze({
  pitch: { macroName: 'VOCAL GLIDE', targets: ['depth', 'slew'] },
  filter: { macroName: 'VOCAL WAH', targets: ['cutoff', 'resonance'] },
  overdrive: { macroName: 'GRIT PULSE', targets: ['drive', 'tone'] },
  pan: { macroName: 'SPATIAL ORBIT', targets: ['offset', 'width'] },
  delay: { macroName: 'DUB THROW', targets: ['mix', 'feedback'], ceilings: { feedback: 0.88 } },
  density: { macroName: 'RATCHET PULSE', targets: ['depth', 'gate'] },
});

// Macro target -> rendered fader data-param-key (pitch.slew drives Glide; pan.width drives Modulation Depth).
const TARGET_PARAM_KEYS = Object.freeze({ slew: 'glide', width: 'depth' });
const CONTOURS = [['pluck', 'PLUCK'], ['swell', 'SWELL'], ['wave', 'WAVE']];
const STEP_DIVS = [['1/2', '1/2'], ['1/4', '1/4'], ['1/8', '1/8']];
const PRESETS = [['4/4', '4/4'], ['offbeat', 'OFFBEAT'], ['synco', 'SYNCO'], ['free', 'FREE WAVE']];
const STEP_COUNT = 8;

// Deterministic envelope over one step phase p in [0,1). Pure function, no side effects.
export function shaperEnvelope(contour, rate, p) {
  const r = Math.min(1, Math.max(0, Number(rate) || 0));
  if (contour === 'swell') return Math.pow(Math.sin(Math.PI * p), 0.5 + r);
  if (contour === 'wave') return 0.5 + 0.5 * Math.sin(2 * Math.PI * p * (1 + r * 3));
  return Math.exp(-p * (2 + r * 10));
}

const Q_SLIDER_MIN = 0.1;
const Q_SLIDER_SPAN = 9.9; // Resonance (Q) drawer slider spans 0.1 - 10
const clamp01 = (x) => Math.min(1, Math.max(0, x));

// Pins one ghost needle over an anchor element's X extent (px relative to the left bay). Pure DOM geometry.
// marker=true draws a static dot centred on the anchor (shaper armed while stopped); otherwise a full bar glow.
function pinNeedle(el, bay, anchor, norm, marker) {
  if (!el || !bay || !anchor) return;
  const b = bay.getBoundingClientRect();
  const a = anchor.getBoundingClientRect();
  el.style.left = `${(a.left - b.left + clamp01(norm) * a.width).toFixed(2)}px`;
  el.style.top = marker
    ? `${(a.top - b.top + a.height / 2 - 3).toFixed(2)}px`
    : `${(a.top - b.top - 4).toFixed(2)}px`;
  el.style.height = marker ? '6px' : `${(a.height + 8).toFixed(2)}px`;
  el.style.width = marker ? '6px' : '2px';
}

export function VolcaShaperSplit({ moduleName, children }) {
  const macro = SHAPER_MACROS[moduleName];
  const isVocalWah = macro?.macroName === 'VOCAL WAH';
  const track = useAppStore((s) => (s.tracks || []).find((t) => t.id === s.selectedTrackId) || (s.tracks || [])[0]);
  const updateTrackSoundShaper = useAppStore((s) => s.updateTrackSoundShaper);
  const toggleTrackSoundShaperStep = useAppStore((s) => s.toggleTrackSoundShaperStep);
  const applyTrackSoundShaperPreset = useAppStore((s) => s.applyTrackSoundShaperPreset);
  const trackId = track?.id;
  const shaper = { ...createSoundShaper(), ...(track?.mappingModules?.[moduleName]?.soundShaper || {}) };
  const { enabled, preset, steps, contour, rate, depth, stepDiv } = shaper;
  const rateValue = Math.round(rate * 100);
  const depthValue = Math.round(depth * 100);

  const leftRef = useRef(null);
  const needleRefs = useRef([]);
  const stepRefs = useRef([]);
  const cfgRef = useRef(null);
  const filterCfg = track?.mappingModules?.filter || {};
  cfgRef.current = {
    targets: macro.targets, ceilings: macro.ceilings || {}, steps, contour, rate, depth, preset, stepDiv,
    filterBase: {
      cutoff: Number(filterCfg.cutoff ?? 2500) || 2500,
      cutoffHigh: Number(filterCfg.cutoffHigh ?? 3400) || 3400,
      resonance: Number(filterCfg.resonance ?? 1.5) || 1.5,
      pipSnap: Boolean(filterCfg.pipSnap),
    },
  };

  // rAF render loop: runs only while enabled. Reads store state via getState() and never calls setters.
  useEffect(() => {
    if (!enabled) return undefined;
    let raf = 0;
    const parkStopped = () => {
      stepRefs.current.forEach((el) => {
        if (!el) return;
        el.dataset.active = 'false';
        el.style.transform = 'scale(1)';
        el.style.boxShadow = 'none';
      });
      if (isVocalWah) return; // VOCAL WAH needles stay pinned to their anchors (static marker when stopped)
      needleRefs.current.forEach((el) => {
        if (!el) return;
        el.style.left = '0%';
        el.style.opacity = '0';
      });
    };
    // VOCAL WAH ghost needles: needle 0 rides the Sweep Corridor at needleNorm, needle 1 rides the Resonance (Q)
    // slider at effectiveQNorm. live=false renders the stopped static marker at the phase-0 position.
    const renderVocalWah = (cfg, timeSec, bpm, live) => {
      const shaperState = { enabled: true, preset: cfg.preset, stepDiv: cfg.stepDiv, steps: cfg.steps, contour: cfg.contour, rate: cfg.rate, depth: cfg.depth };
      const wah = computeFilterVocalWah(cfg.filterBase.cutoff, cfg.filterBase.cutoffHigh, cfg.filterBase.resonance, shaperState, timeSec, bpm, { pipSnap: Boolean(cfg.filterBase.pipSnap) });
      const effectiveQNorm = clamp01((wah.effectiveQ - Q_SLIDER_MIN) / Q_SLIDER_SPAN);
      const bay = leftRef.current;
      const corridor = bay ? bay.querySelector('[data-slot="c2-sweep-track"]') : null;
      const qSlider = bay ? bay.querySelector('[data-param-key="resonance"] input[type="range"]') : null;
      const glow = wah.active ? 0.35 + 0.6 * Math.min(1, wah.harmonicDrive + wah.formantGainDb / 14) : 0.55;
      const [cutoffEl, qEl] = needleRefs.current;
      pinNeedle(cutoffEl, bay, corridor, wah.needleNorm, !live);
      pinNeedle(qEl, bay, qSlider, effectiveQNorm, !live);
      if (cutoffEl) cutoffEl.style.opacity = String(glow);
      if (qEl) qEl.style.opacity = String(glow);
    };
    const tick = () => {
      const cfg = cfgRef.current;
      const engine = getActiveSynthEngine();
      const clock = engine && typeof engine.getShaperClockSec === 'function'
        ? engine.getShaperClockSec()
        : { isPlaying: false, timeSec: 0 };
      if (!clock.isPlaying) {
        parkStopped();
        if (isVocalWah) renderVocalWah(cfg, 0, Math.max(40, Number(useAppStore.getState().bpm) || 120), false);
        raf = requestAnimationFrame(tick);
        return;
      }
      const bpm = Math.max(40, Number(useAppStore.getState().bpm) || 120);
      const stepSec = stepSecondsFor(cfg.stepDiv, bpm);
      const timeSec = clock.timeSec;
      const pos = (timeSec / stepSec) % STEP_COUNT;
      const activeIdx = Math.floor(pos);
      stepRefs.current.forEach((el, k) => {
        if (!el) return;
        const on = k === activeIdx && cfg.preset !== 'free';
        el.dataset.active = on ? 'true' : 'false';
        el.style.transform = on ? 'scale(1.1)' : 'scale(1)';
        el.style.boxShadow = on ? '0 0 10px var(--accent)' : 'none';
      });
      if (isVocalWah) {
        renderVocalWah(cfg, timeSec, bpm, true);
        raf = requestAnimationFrame(tick);
        return;
      }
      const shaperState = { enabled: true, preset: cfg.preset, stepDiv: cfg.stepDiv, steps: cfg.steps, contour: cfg.contour, rate: cfg.rate, depth: cfg.depth };
      cfg.targets.forEach((tname, i) => {
        const el = needleRefs.current[i];
        if (!el) return;
        const { mod } = evaluateSoundShaper(shaperState, timeSec, bpm);
        const norm = Math.min(1, Math.max(0, 0.5 + cfg.depth * mod * 0.5));
        el.style.left = `${(norm * 100).toFixed(2)}%`;
        el.style.opacity = String(0.25 + 0.6 * Math.abs(mod));
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      parkStopped();
    };
  }, [enabled, moduleName, isVocalWah]);

  return (
    <div className="grid grid-cols-[1fr_1.15fr] gap-4 h-full" data-slot="c2-shaper-split" data-module={moduleName}>
      <div ref={leftRef} className="relative min-w-0 flex flex-col gap-2" data-slot="c2-shaper-left-bay">
        <span className="mode-dropdown-label">STATIC DSP // ANCHOR</span>
        {children}
        {enabled && macro.targets.map((tname, i) => (
          <div
            key={tname}
            ref={(el) => { needleRefs.current[i] = el; }}
            data-slot="c2-shaper-ghost-needle"
            className="pointer-events-none absolute z-40 w-[2px] rounded-full"
            style={{ left: 0, top: 0, height: 0, opacity: 0, transform: 'translateX(-50%)', background: 'var(--accent)', boxShadow: '0 0 8px var(--accent)' }}
          />
        ))}
      </div>
      <div
        className={`min-w-0 flex flex-col gap-2 transition-opacity ${enabled ? 'opacity-100' : 'opacity-45'}`}
        data-slot="c2-shaper-right-bay"
        style={{ borderLeft: '1px solid var(--border)', paddingLeft: 12 }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="whitespace-nowrap truncate text-[10px] font-mono font-bold tracking-wider uppercase text-cyan-300">SOUND SHAPER // {macro.macroName}</span>
          <button
            type="button"
            data-slot="c2-shaper-toggle"
            aria-pressed={enabled}
            className={`whitespace-nowrap shrink-0 px-2.5 py-1 rounded text-[10px] font-mono font-bold uppercase tracking-wider border transition-all cursor-pointer ${enabled ? 'bg-cyan-950/60 border-cyan-400 text-cyan-200 shadow-[0_0_10px_rgba(34,211,238,0.35)]' : 'bg-[#141824] border-slate-700/80 text-slate-400 hover:border-slate-500 hover:text-slate-200'}`}
            onClick={() => updateTrackSoundShaper(trackId, moduleName, { enabled: !enabled })}
          >
            {enabled ? '[ SHAPER ON ]' : '[ SHAPER OFF ]'}
          </button>
        </div>
        <div className={`flex gap-1.5 ${preset === 'free' ? 'opacity-35 pointer-events-none' : ''}`} role="group" aria-label="Rhythm steps">
          {Array.from({ length: STEP_COUNT }, (_, k) => (
            <button
              key={k}
              type="button"
              ref={(el) => { stepRefs.current[k] = el; }}
              data-slot="c2-shaper-step"
              data-step={k}
              data-active="false"
              aria-pressed={!!steps[k]}
              onClick={() => toggleTrackSoundShaperStep(trackId, moduleName, k)}
              className="flex-1 h-9 rounded-md font-mono font-bold text-[12px] cursor-pointer"
              style={{
                border: `1px solid ${steps[k] ? 'var(--accent)' : 'var(--border)'}`,
                background: steps[k] ? 'var(--accent-soft)' : 'transparent',
                color: steps[k] ? 'var(--text-main)' : 'var(--text-muted)',
              }}
            >
              {k + 1}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1">
          {PRESETS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              data-slot="c2-shaper-preset"
              data-preset={id}
              aria-pressed={preset === id}
              onClick={() => applyTrackSoundShaperPreset(trackId, moduleName, id)}
              className="px-2 h-6 rounded text-[10px] font-mono font-bold cursor-pointer"
              style={{ border: `1px solid ${preset === id ? 'var(--accent)' : 'var(--border)'}`, color: preset === id ? 'var(--accent)' : 'var(--text-muted)' }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className={`flex gap-1 ${preset === 'free' ? 'opacity-35 pointer-events-none' : ''}`} role="radiogroup" aria-label="Clock division" data-slot="c2-shaper-div">
          {STEP_DIVS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={stepDiv === id}
              disabled={preset === 'free'}
              data-div={id}
              onClick={() => updateTrackSoundShaper(trackId, moduleName, { stepDiv: id })}
              className="px-2 h-6 rounded text-[10px] font-mono font-bold cursor-pointer disabled:cursor-not-allowed"
              style={{ border: `1px solid ${stepDiv === id ? 'var(--accent)' : 'var(--border)'}`, color: stepDiv === id ? 'var(--accent)' : 'var(--text-muted)' }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className={`flex ${preset === 'free' ? 'opacity-35 pointer-events-none' : ''}`} role="radiogroup" aria-label="Envelope contour" data-slot="c2-shaper-contour">
          {CONTOURS.map(([id, label], idx) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={contour === id}
              onClick={() => updateTrackSoundShaper(trackId, moduleName, { contour: id })}
              className="flex-1 h-6 text-[10px] font-mono font-bold cursor-pointer"
              style={{
                border: `1px solid ${contour === id ? 'var(--accent)' : 'var(--border)'}`,
                borderLeft: idx === 0 ? undefined : 'none',
                color: contour === id ? 'var(--accent)' : 'var(--text-muted)',
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <SliderRow
          dataSlot="c2-shaper-rate"
          label={preset === 'free' ? 'SWEEP RATE' : 'DECAY / RATE'}
          value={rateValue}
          min={0}
          max={100}
          step={1}
          defaultValue={35}
          unit="%"
          onChange={(v) => updateTrackSoundShaper(trackId, moduleName, { rate: v / 100 })}
        />
        <SliderRow
          dataSlot="c2-shaper-depth"
          label="TALK DEPTH"
          value={depthValue}
          displayValue={`${depthValue > 0 ? '+' : ''}${depthValue}%`}
          min={-100}
          max={100}
          step={1}
          defaultValue={65}
          unit="%"
          onChange={(v) => updateTrackSoundShaper(trackId, moduleName, { depth: (Math.abs(v) <= 4 ? 0 : v) / 100 })}
        />
      </div>
    </div>
  );
}

