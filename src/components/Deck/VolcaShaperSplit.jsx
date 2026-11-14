import React, { useEffect, useRef } from 'react';
import { useAppStore, createSoundShaper } from '../../store/useAppStore.js';
import { SliderRow } from '../Common/SliderRow.jsx';
import { computeFilterVocalWah, stepSecondsFor } from '../../dsp/soundShaperEngine.js';

// Pre-voiced macro badges + target faders per eligible module (fixed mapping, no dropdowns).
export const SHAPER_MACROS = Object.freeze({
  pitch: { macroName: 'VOCAL GLIDE', targets: ['depth', 'slew'] },
  filter: { macroName: 'VOCAL WAH', targets: ['cutoff', 'resonance'] },
  overdrive: { macroName: 'GRIT PULSE', targets: ['drive', 'tone'] },
  pan: { macroName: 'SPATIAL ORBIT', targets: ['offset', 'width'] },
  delay: { macroName: 'DUB THROW', targets: ['mix', 'feedback'], ceilings: { feedback: 0.88 } },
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

export function VolcaShaperSplit({ moduleName, children }) {
  const macro = SHAPER_MACROS[moduleName];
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
    filterBase: { cutoff: Number(filterCfg.cutoff ?? 2500) || 2500, resonance: Number(filterCfg.resonance ?? 1.5) || 1.5 },
  };

  // rAF render loop: runs only while enabled. Reads store state via getState() and never calls setters.
  useEffect(() => {
    if (!enabled) return undefined;
    let raf = 0;
    const tick = () => {
      const cfg = cfgRef.current;
      const bpm = Math.max(40, Number(useAppStore.getState().bpm) || 120);
      const stepSec = stepSecondsFor(cfg.stepDiv, bpm);
      const timeSec = performance.now() / 1000;
      const pos = (timeSec / stepSec) % STEP_COUNT;
      const activeIdx = Math.floor(pos);
      stepRefs.current.forEach((el, k) => {
        if (!el) return;
        const on = k === activeIdx;
        el.dataset.active = on ? 'true' : 'false';
        el.style.transform = on ? 'scale(1.1)' : 'scale(1)';
        el.style.boxShadow = on ? '0 0 10px var(--accent)' : 'none';
      });
      const left = leftRef.current;
      if (left) {
        const lr = left.getBoundingClientRect();
        cfg.targets.forEach((tname, i) => {
          const el = needleRefs.current[i];
          const input = left.querySelector(`[data-param-key="${TARGET_PARAM_KEYS[tname] || tname}"] input[type="range"]`);
          if (!el || !input) return;
          const ir = input.getBoundingClientRect();
          const min = Number(input.min);
          const max = Number(input.max);
          const anchor = max > min ? (Number(input.value) - min) / (max - min) : 0;
          const shaperState = { enabled: true, preset: cfg.preset, stepDiv: cfg.stepDiv, steps: cfg.steps, contour: cfg.contour, rate: cfg.rate, depth: cfg.depth };
          let env;
          let norm;
          if (macro.macroName === 'VOCAL WAH') {
            const wah = computeFilterVocalWah(cfg.filterBase.cutoff, cfg.filterBase.resonance, shaperState, timeSec, bpm);
            env = Math.abs(wah.mod);
            norm = tname === 'cutoff' ? wah.cutoffNorm : wah.resonanceNorm;
          } else {
            const p = (pos + i * 0.5) % STEP_COUNT;
            const idx = Math.floor(p);
            const gate = cfg.steps[idx] ? 1 : 0;
            env = gate * shaperEnvelope(cfg.contour, cfg.rate, p - idx);
            const rawCeiling = cfg.ceilings[tname] !== undefined ? cfg.ceilings[tname] * 100 : max;
            const ceiling = max > min ? Math.min(1, Math.max(0, (rawCeiling - min) / (max - min))) : 1;
            norm = Math.min(ceiling, Math.max(0, anchor + cfg.depth * env));
          }
          el.style.left = `${ir.left - lr.left + ir.width * norm}px`;
          el.style.top = `${ir.top - lr.top - 6}px`;
          el.style.height = `${ir.height + 12}px`;
          el.style.opacity = String(0.25 + 0.6 * env);
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      stepRefs.current.forEach((el) => {
        if (!el) return;
        el.dataset.active = 'false';
        el.style.transform = 'scale(1)';
        el.style.boxShadow = 'none';
      });
    };
  }, [enabled, moduleName]);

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
            className="pointer-events-none absolute w-[2px] rounded-full"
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
          <span className="mode-dropdown-label">SOUND SHAPER // {macro.macroName}</span>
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
        <div className="flex gap-1.5" role="group" aria-label="Rhythm steps">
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
        <div className="flex gap-1" role="radiogroup" aria-label="Clock division" data-slot="c2-shaper-div" style={{ opacity: preset === 'free' ? 0.4 : 1 }}>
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
        <div className="flex" role="radiogroup" aria-label="Envelope contour" data-slot="c2-shaper-contour">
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
          label="DECAY / RATE"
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

