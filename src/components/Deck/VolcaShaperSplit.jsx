import React, { useEffect, useRef } from 'react';
import { useAppStore, createSoundShaper } from '../../store/useAppStore.js';
import { SliderRow } from '../Common/SliderRow.jsx';
import { Tooltip } from '../Common/Tooltip.jsx';
import { L2Fader } from '../Primitives/L2Fader.jsx';
import { normalizeModuleMix } from '../../store/useAppStore.js';
import { VOLCA_HEADER_MIX_DEFAULTS } from '../../constants/blueprintManifest.js';
import {
  computeFilterVocalWah, evaluateSoundShaper, stepSecondsFor, getFreeWaveBarLabel,
  computeOverdriveGritPulse, computeDelayDubThrow, computePanSpatialOrbit, computeDensityRatchetPulse, computePitchVocalGlide,
} from '../../dsp/soundShaperEngine.js';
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

// Modules whose left-bay header carries the compact inline DRY/WET mix fader (02 / 05 / 06 / 08 / 09 / 10).
const HEADER_MIX_MODULES = new Set(['pitch', 'filter', 'overdrive', 'pan', 'density', 'delay']);

// Macro target -> rendered fader data-param-key (pitch.slew drives Glide; pan.width drives Modulation Depth).
const TARGET_PARAM_KEYS = Object.freeze({ slew: 'glide', width: 'depth' });
const CONTOURS = [['pluck', 'PLUCK'], ['swell', 'SWELL'], ['wave', 'WAVE']];
const STEP_DIVS = [['1/2', '1/2'], ['1/4', '1/4'], ['1/8', '1/8']];
const PRESETS = [['4/4', '4/4'], ['offbeat', 'OFFBEAT'], ['synco', 'SYNCO'], ['free', 'FREE WAVE']];
const STEP_COUNT = 8;
// FREE WAVE SWEEP RATE: 6 bar-division detents (0 -> 4 BARS ... 1 -> 1/8 BAR), matching getFreeWaveBarLabel.
const FREE_WAVE_DETENTS = Object.freeze([0, 0.2, 0.4, 0.6, 0.8, 1]);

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

// Bar-start micro-badges on the 8-step strip: 1/4 -> B1 @ step 1, B2 @ step 5; 1/2 -> B1..B4 @ steps 1,3,5,7.
const BAR_BADGE_STEPS = Object.freeze({ '1/4': Object.freeze({ 0: 'B1', 4: 'B2' }), '1/2': Object.freeze({ 0: 'B1', 2: 'B2', 4: 'B3', 6: 'B4' }) });

// Ghost-needle source per module: the two Left Bay drawer faders (data-param-key) read by the rAF loop.
// Units: fader values are UI units; the dispatch below converts them to the evaluator's normalized base units.
const GHOST_FADER_KEYS = Object.freeze({
  pitch: ['glide', 'depth'], // evaluator order: needle1 = glide (ms), needle2 = depth
  overdrive: ['drive', 'tone'],
  pan: ['depth', 'offset'],
  density: ['depth', 'gate'],
  delay: ['feedback', 'mix'],
});

// Pure per-module evaluator dispatch. Inputs are raw fader values, outputs are ghost needle norms.
const GHOST_EVALUATORS = Object.freeze({
  pitch: (glideMs, depth, sh, t, bpm, glideMode) => computePitchVocalGlide(depth / 100, glideMs, sh, t, bpm, glideMode),
  overdrive: (drivePct, toneHz, sh, t, bpm) => computeOverdriveGritPulse(drivePct / 100, toneHz, sh, t, bpm),
  pan: (depthPct, offsetPct, sh, t, bpm) => computePanSpatialOrbit(offsetPct / 100, depthPct / 100, sh, t, bpm),
  density: (depthPct, gatePct, sh, t, bpm) => computeDensityRatchetPulse(depthPct / 100, gatePct / 100, sh, t, bpm),
  delay: (feedbackPct, mixPct, sh, t, bpm) => computeDelayDubThrow(mixPct / 100, feedbackPct / 100, sh, t, bpm),
});

// Pins one ghost needle as a full-height bar glow over an anchor element's X extent (px relative to the left bay).
function pinNeedle(el, bay, anchor, norm) {
  if (!el || !bay || !anchor) return;
  const b = bay.getBoundingClientRect();
  const a = anchor.getBoundingClientRect();
  el.style.left = `${(a.left - b.left + clamp01(norm) * a.width).toFixed(2)}px`;
  el.style.top = `${(a.top - b.top - 4).toFixed(2)}px`;
  el.style.height = `${(a.height + 8).toFixed(2)}px`;
  el.style.width = '2px';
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
  // Ghost needles animate only while transport plays, the shaper is armed, RAW is off and depth is non-zero.
  const isPlaying = useAppStore((s) => s.isPlaying);
  const rackBypassed = useAppStore((s) => s.rackBypassed);
  const ghostActive = Boolean(isPlaying && enabled && !rackBypassed && Number(depth) !== 0);
  // DRY/WET header mix (02 PITCH / 05 FILTER / 08 PAN / 09 RHYTHM): dims when the module or the rack is bypassed.
  const mixDefault = VOLCA_HEADER_MIX_DEFAULTS[moduleName] ?? 100;
  const mixValue = normalizeModuleMix(track?.mappingModules?.[moduleName]?.mix, mixDefault);
  const mixModuleOn = track?.mappingModules?.[moduleName]?.enabled !== false;
  const mixDimmed = !mixModuleOn || rackBypassed;
  const updateTrackModule = useAppStore((s) => s.updateTrackModule);
  const handleMixChange = (v) => updateTrackModule(trackId, moduleName, 'mix', normalizeModuleMix(v, mixDefault));
  const resetMix = () => handleMixChange(mixDefault);

  const leftRef = useRef(null);
  const needleRefs = useRef([]);
  const stepRefs = useRef([]);
  const cfgRef = useRef(null);
  const filterCfg = track?.mappingModules?.filter || {};
  cfgRef.current = {
    targets: macro.targets, ceilings: macro.ceilings || {}, steps, contour, rate, depth, preset, stepDiv,
    glideMode: track?.mappingModules?.pitch?.glideMode === 'step' ? 'step' : 'glide',
    filterBase: {
      cutoff: Number(filterCfg.cutoff ?? 2500) || 2500,
      cutoffHigh: Number(filterCfg.cutoffHigh ?? 3400) || 3400,
      resonance: Number(filterCfg.resonance ?? 1.5) || 1.5,
      pipSnap: Boolean(filterCfg.pipSnap),
    },
  };

  // rAF render loop: runs only while ghostActive. Reads store state via getState() and never calls setters.
  // Inactive (stopped, RAW, shaper off or depth 0): ghost needles are hidden and step pads are parked.
  useEffect(() => {
    let raf = 0;
    const parkSteps = () => {
      stepRefs.current.forEach((el) => {
        if (!el) return;
        el.dataset.active = 'false';
        el.style.transform = 'scale(1)';
        el.style.boxShadow = 'none';
      });
    };
    const hideNeedles = () => {
      needleRefs.current.forEach((el) => {
        if (el) el.style.opacity = '0';
      });
    };
    if (!ghostActive) {
      parkSteps();
      hideNeedles();
      return undefined;
    }
    // VOCAL WAH ghost needles: needle 0 rides the Sweep Corridor at needleNorm, needle 1 rides the Resonance (Q)
    // slider at effectiveQNorm.
    const renderVocalWah = (cfg, timeSec, bpm) => {
      const shaperState = { enabled: true, preset: cfg.preset, stepDiv: cfg.stepDiv, steps: cfg.steps, contour: cfg.contour, rate: cfg.rate, depth: cfg.depth };
      const wah = computeFilterVocalWah(cfg.filterBase.cutoff, cfg.filterBase.cutoffHigh, cfg.filterBase.resonance, shaperState, timeSec, bpm, { pipSnap: Boolean(cfg.filterBase.pipSnap) });
      const effectiveQNorm = clamp01((wah.effectiveQ - Q_SLIDER_MIN) / Q_SLIDER_SPAN);
      const bay = leftRef.current;
      const corridor = bay ? bay.querySelector('[data-slot="c2-sweep-track"]') : null;
      const qSlider = bay ? bay.querySelector('[data-param-key="resonance"] input[type="range"]') : null;
      const glow = wah.active ? 0.35 + 0.6 * Math.min(1, wah.harmonicDrive + wah.formantGainDb / 14) : 0.55;
      const [cutoffEl, qEl] = needleRefs.current;
      pinNeedle(cutoffEl, bay, corridor, wah.needleNorm);
      pinNeedle(qEl, bay, qSlider, effectiveQNorm);
      if (cutoffEl) cutoffEl.style.opacity = String(glow);
      if (qEl) qEl.style.opacity = String(glow);
    };
    // Generic 2-fader ghost renderer for pitch / overdrive / pan / density / delay. Reads the Left Bay faders by
    // data-param-key, evaluates the pure module evaluator and pins needle1 / needle2 to each fader's track.
    const renderFaderGhosts = (cfg, timeSec, bpm) => {
      const keys = GHOST_FADER_KEYS[moduleName];
      const evaluate = GHOST_EVALUATORS[moduleName];
      if (!keys || !evaluate) return;
      const bay = leftRef.current;
      if (!bay) return;
      const readFader = (key) => {
        const input = bay.querySelector(`[data-param-key="${key}"] input[type="range"]`);
        return input ? Number(input.value) : 0;
      };
      const shaperState = { enabled: true, preset: cfg.preset, stepDiv: cfg.stepDiv, steps: cfg.steps, contour: cfg.contour, rate: cfg.rate, depth: cfg.depth };
      const a = readFader(keys[0]);
      const b = readFader(keys[1]);
      const { needle1Norm, needle2Norm } = evaluate(a, b, shaperState, timeSec, bpm, cfg.glideMode);
      const [elA, elB] = needleRefs.current;
      const trackA = bay.querySelector(`[data-param-key="${keys[0]}"] input[type="range"]`);
      const trackB = bay.querySelector(`[data-param-key="${keys[1]}"] input[type="range"]`);
      pinNeedle(elA, bay, trackA, needle1Norm);
      pinNeedle(elB, bay, trackB, needle2Norm);
      const glow = 0.4 + 0.5 * Math.min(1, Math.abs(needle1Norm - 0.5) + Math.abs(needle2Norm - 0.5));
      if (elA) elA.style.opacity = String(glow);
      if (elB) elB.style.opacity = String(glow);
    };
    const tick = () => {
      const cfg = cfgRef.current;
      const engine = getActiveSynthEngine();
      const clock = engine && typeof engine.getShaperClockSec === 'function'
        ? engine.getShaperClockSec()
        : { isPlaying: false, timeSec: 0 };
      if (!clock.isPlaying) {
        // Transport stopped: keep polling for the next play edge, but hide ghosts and park step pads.
        parkSteps();
        hideNeedles();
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
      if (isVocalWah) renderVocalWah(cfg, timeSec, bpm);
      else renderFaderGhosts(cfg, timeSec, bpm);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      parkSteps();
      hideNeedles();
    };
  }, [ghostActive, moduleName, isVocalWah]);

  return (
    <div className="grid grid-cols-[1fr_1.15fr] gap-4 h-full" data-slot="c2-shaper-split" data-module={moduleName}>
      <div ref={leftRef} className="relative min-w-0 flex flex-col gap-2" data-slot="c2-shaper-left-bay">
        {HEADER_MIX_MODULES.has(moduleName) ? (
          <div
            className="flex flex-nowrap items-center gap-2 min-w-0 h-7 overflow-hidden"
            data-slot="c2-module-mix-row"
          >
            <span className="mode-dropdown-label whitespace-nowrap shrink-0">DRY/WET</span>
            <div
              className={`min-w-0 shrink-0 transition-opacity ${mixDimmed ? 'opacity-40 transition-opacity' : ''}`}
              data-slot="c2-module-mix"
              data-module-id={moduleName}
              data-param={`${moduleName}.mix`}
              data-param-key="mix"
              onDoubleClick={resetMix}
            >
              <L2Fader
                orientation="horizontal"
                size="compact"
                length={150}
                min={0}
                max={100}
                step={1}
                value={mixValue}
                onChange={handleMixChange}
                dataSlot="c2-module-mix-fader"
                hideReadout
              />
            </div>
            <span className="font-mono text-[10px] font-bold tabular-nums whitespace-nowrap shrink-0 text-cyan-300">
              {`${Math.round(mixValue)}%`}
            </span>
          </div>
        ) : (
          <span className="mode-dropdown-label">STATIC DSP // ANCHOR</span>
        )}
        {children}
        {enabled && [0, 1].map((i) => (
          <div
            key={`ghost-${i}`}
            ref={(el) => { needleRefs.current[i] = el; }}
            data-slot="c2-shaper-ghost-needle"
            className="pointer-events-none absolute z-40 w-[2px] rounded-full"
            style={{ left: 0, top: 0, height: 0, opacity: 0, transform: 'translateX(-50%)', background: 'var(--accent)', boxShadow: '0 0 8px var(--accent)' }}
          />
        ))}
      </div>
      <div
        className="min-w-0 flex flex-col gap-2"
        data-slot="c2-shaper-right-bay"
        style={{ borderLeft: '1px solid var(--border)', paddingLeft: 12 }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 min-w-0">
            <span className="whitespace-nowrap truncate text-[10px] font-mono font-bold tracking-wider uppercase text-cyan-300">SOUND SHAPER // {macro.macroName}</span>
            <Tooltip tip="Solid handle = your static anchor value. Glowing ghost needle = live modulated value driven by Sound Shaper. Positive TALK DEPTH pushes above the anchor (or tightens gate length on Rhythm); negative TALK DEPTH sweeps below it. PLUCK/SWELL jump and decay back to the handle, while WAVE oscillates symmetrically." />
          </div>
          <button
            type="button"
            data-slot="c2-shaper-toggle"
            aria-pressed={enabled}
            className={`whitespace-nowrap shrink-0 inline-flex items-center justify-center h-6 px-3 rounded-[2px] border border-[#2c3a57] border-t-[#6f82a6] text-[10px] font-mono font-bold uppercase tracking-wider cursor-pointer opacity-100 transition-all bg-[linear-gradient(180deg,#2a3448_0%,#1a2233_45%,#232d42_100%)] shadow-[0_2px_3px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.18)] ${enabled ? 'text-[#00e5ff] border-[#00e5ff] border-t-[#00e5ff] bg-[linear-gradient(180deg,#0b1f2b,#0f2c3a)] shadow-[inset_0_1px_3px_rgba(0,0,0,0.7),0_0_12px_rgba(0,229,255,0.55)]' : 'text-[#c5d0e6] hover:text-[#00e5ff] hover:shadow-[0_2px_3px_rgba(0,0,0,0.7),0_0_10px_rgba(0,229,255,0.45)]'}`}
            onClick={() => updateTrackSoundShaper(trackId, moduleName, { enabled: !enabled })}
          >
            {enabled ? '[ SHAPER ON ]' : '[ SHAPER OFF ]'}
          </button>
        </div>
        <div
          className={`flex flex-col gap-2 transition-opacity ${enabled ? '' : 'opacity-35 pointer-events-none select-none'}`}
          data-slot="c2-shaper-controls"
          aria-disabled={!enabled}
        >
        <div className={`flex gap-1.5 ${preset === 'free' ? 'opacity-35 pointer-events-none' : ''}`} role="group" aria-label="Rhythm steps">
          {Array.from({ length: STEP_COUNT }, (_, k) => (
            <div key={k} className="relative flex-1 flex flex-col items-stretch">
              <button
                type="button"
                ref={(el) => { stepRefs.current[k] = el; }}
                data-slot="c2-shaper-step"
                data-step={k}
                data-active="false"
                aria-pressed={!!steps[k]}
                onClick={() => toggleTrackSoundShaperStep(trackId, moduleName, k)}
                className="w-full h-9 rounded-md font-mono font-bold text-[12px] cursor-pointer"
                style={{
                  border: `1px solid ${steps[k] ? 'var(--accent)' : 'var(--border)'}`,
                  background: steps[k] ? 'var(--accent-soft)' : 'transparent',
                  color: steps[k] ? 'var(--text-main)' : 'var(--text-muted)',
                }}
              >
                {k + 1}
              </button>
              {BAR_BADGE_STEPS[stepDiv]?.[k] && (
                <span
                  data-slot="c2-shaper-bar-badge"
                  className="absolute -bottom-3 left-1/2 -translate-x-1/2 text-[8px] font-mono font-bold tracking-wider text-slate-400 whitespace-nowrap pointer-events-none"
                >
                  {BAR_BADGE_STEPS[stepDiv][k]}
                </span>
              )}
            </div>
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
        {preset === 'free' && (
          <div className="flex items-center gap-2">
            <span data-slot="c2-shaper-cycle-badge" className="text-[9px] font-mono font-bold tracking-wider px-1.5 py-0.5 rounded border border-cyan-500/60 text-cyan-300 whitespace-nowrap">
              {getFreeWaveBarLabel(rate)}
            </span>
          </div>
        )}
        {preset === 'free' ? (
          <SliderRow
            dataSlot="c2-shaper-rate"
            label="SWEEP RATE"
            value={Math.round(rate * 5) / 5}
            displayValue={getFreeWaveBarLabel(rate)}
            min={0}
            max={1}
            step={0.2}
            defaultValue={0.4}
            detents={FREE_WAVE_DETENTS}
            onChange={(v) => updateTrackSoundShaper(trackId, moduleName, { rate: Number(v) })}
          />
        ) : (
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
        )}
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
    </div>
  );
}

