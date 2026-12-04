import React, { useEffect, useRef, useState } from 'react';
import { useAppStore, createSoundShaper } from '../../store/useAppStore.js';
import { SliderRow } from '../Common/SliderRow.jsx';
import { Tooltip } from '../Common/Tooltip.jsx';
import { L2Fader } from '../Primitives/L2Fader.jsx';
import { normalizeModuleMix } from '../../store/useAppStore.js';
import { SHAPER_HEADER_MIX_DEFAULTS } from '../../constants/blueprintManifest.js';
import {
  computeFilterVocalWah, evaluateSoundShaper, stepSecondsFor, getFreeWaveBarLabel, shaperTimeSec,
  computeOverdriveGritPulse, computeDelayDubThrow, computePanSpatialOrbit, computeDensityRatchetPulse, computePitchVocalGlide,
  getFreeWavePhraseLabel,
} from '../../dsp/soundShaperEngine.js';
import { getActiveSynthEngine } from '../../dsp/synth-engine.js';
import { reverbWetGain, resolveReverbShaperTarget, REVERB_SHAPER_TARGETS, REVERB_HIGHDAMP_MIN_HZ, REVERB_HIGHDAMP_MAX_HZ } from '../../dsp/reverbCircuits.js';

// Pre-voiced macro badges + target faders per eligible module (fixed mapping, no dropdowns).
export const SHAPER_MACROS = Object.freeze({
  pitch: { macroName: 'VOCAL GLIDE', targets: ['depth', 'slew'] },
  filter: { macroName: 'VOCAL WAH', targets: ['cutoff', 'resonance'] },
  overdrive: { macroName: 'GRIT PULSE', targets: ['drive'] },
  pan: { macroName: 'SPATIAL ORBIT', targets: ['offset', 'width'] },
  delay: { macroName: 'DUB THROW', targets: ['mix', 'feedback'], ceilings: { feedback: 0.88 } },
  density: { macroName: 'RATCHET PULSE', targets: ['depth', 'gate'] },
  reverb: { macroName: 'SPACE BLOOM', targets: ['size', 'mix'] },
});

// Modules whose left-bay header carries the compact inline DRY/WET mix fader (02 / 05 / 06 / 08 / 09 / 10).
const HEADER_MIX_MODULES = new Set(['pitch', 'filter', 'overdrive', 'pan', 'density', 'delay', 'reverb']);
// DRY/WET gestures for these modules stream live and defer the offline PCM regen; delay / reverb stay live-only (no gesture).
const MIX_GESTURE_MODULES = new Set(['pitch', 'filter', 'overdrive', 'pan', 'density']);

// Macro target -> rendered fader data-param-key (pitch.slew drives Glide; pan.width drives Modulation Depth).
const TARGET_PARAM_KEYS = Object.freeze({ slew: 'glide', width: 'depth' });
const CONTOURS = [['pluck', 'PLUCK'], ['swell', 'SWELL'], ['wave', 'WAVE']];
// 14x10 inline contour sparklines (viewBox 0 0 14 10) rendered beside each contour selector label.
const CONTOUR_GLYPHS = Object.freeze({
  pluck: 'M 1 9 L 3 1 Q 6 8 13 9',
  swell: 'M 1 9 Q 8 8 11 1 L 13 9',
  wave: 'M 1 5 Q 4 0.5 7 5 T 13 5',
});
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
export const GHOST_FADER_KEYS = Object.freeze({
  pitch: ['glide', 'depth'], // evaluator order: needle1 = glide (ms), needle2 = depth
  overdrive: ['driveMin', 'tone'],
  pan: ['panLeft', 'panRight'],
  density: ['depth', 'gate'],
  delay: ['feedback', 'mix'],
  reverb: ['size', 'mix'],
});

// Ghost needles rendered per module. 02 PITCH: needle1 rides the Glide slider, needle2 rides the Modulation Depth slider.
// 06 OVERDRIVE: GRIT PULSE owns DRIVE CORRIDOR only; Mid Focus (tone) is static EQ.
// 08 PAN: the single orbit needle rides the ORBIT CORRIDOR (panLeft..panRight) on the panLeft track.
// 04 REVERB Sound Shaper target -> Left Bay fader data-param-key (WET rides the DRY/WET header fader).
export const REVERB_TARGET_KEY = Object.freeze({ wet: 'mix', size: 'size', diffusion: 'diffusion', highDamp: 'highDamp' });
const REVERB_TARGET_LABEL = Object.freeze({ wet: 'WET', size: 'SIZE', diffusion: 'DIFF', highDamp: 'DAMP' });
export const GHOST_NEEDLE_COUNT = Object.freeze({ pitch: 2, overdrive: 1, pan: 1, delay: 1, reverb: 1 });
// 08 PAN corridor thumbs report a 0-1000 track index; these bounds map it to the -100..+100 UI units.
const PAN_RANGE_MIN = -100;
const PAN_RANGE_MAX = 100;

// DRY/WET header fader geometry (L2Fader compact, horizontal, length 96): the rail sits on the real travel, not a fixed width.
// Cap half-width is CAP_LONG/2 = 12px (compact capLong 24); travel = length = 96px.
const MIX_FADER_TRAVEL_PX = 96;
const MIX_FADER_CAP_HALF = 12;

// Left Bay corridor/fader thumb: the data-param-key sits on the <input> itself (L2CorridorSlider) or on a wrapper.
const faderInput = (bay, key) => bay.querySelector(
  `[data-param-key="${key}"] input[type="range"], input[type="range"][data-param-key="${key}"]`,
);

// Pure per-module evaluator dispatch. Inputs are raw fader values, outputs are ghost needle norms.
export const GHOST_EVALUATORS = Object.freeze({
  pitch: (glideMs, depth, sh, t, bpm, glideMode, phraseSec) => computePitchVocalGlide(depth / 100, glideMs, sh, t, bpm, glideMode, phraseSec),
  overdrive: (driveMinPct, toneHz, sh, t, bpm) => computeOverdriveGritPulse(driveMinPct / 100, toneHz, sh, t, bpm, 0.85),
  pan: (panLeftPct, panRightPct, sh, t, bpm) => computePanSpatialOrbit(((panLeftPct + panRightPct) / 2) / 100, ((panRightPct - panLeftPct) / 2) / 100, sh, t, bpm),
  density: (depthPct, gatePct, sh, t, bpm) => computeDensityRatchetPulse(depthPct / 100, gatePct / 100, sh, t, bpm),
  delay: (feedbackPct, mixPct, sh, t, bpm) => computeDelayDubThrow(mixPct / 100, feedbackPct / 100, sh, t, bpm),
});

// 06 OVERDRIVE visual ghost contour (UI only; audio stays on computeOverdriveGritPulse). Reuses the 08 PAN pingPong
// [0..1] unit contour; the floor keeps the needle visibly off the anchor when DECAY / RATE is 0%.
const OD_VISUAL_DECAY_FLOOR = 0.06;
export function computeOverdriveVisualNeedle(driveMinPct, driveMaxPct, shaper, timeSec, bpm) {
  const lo = clamp01((Number(driveMinPct) || 0) / 100);
  const hi = Math.max(lo, clamp01((Number(driveMaxPct) || 0) / 100));
  const depth = Number(shaper?.depth) || 0;
  const span = hi - lo;
  const anchorNorm = depth < 0 ? hi : lo;
  const targetNorm = depth < 0 ? hi - Math.abs(depth) * span : lo + Math.abs(depth) * span;
  if (!shaper?.enabled || depth === 0) return { anchorNorm, targetNorm, needleNorm: anchorNorm };
  const unit = clamp01(0.5 + 0.5 * evaluateSoundShaper({ ...shaper, depth: 1 }, timeSec, bpm, { pingPong: true }).mod);
  const env = Math.max(OD_VISUAL_DECAY_FLOOR, Math.abs(unit * 2 - 1));
  const needleNorm = Math.min(hi, Math.max(lo, anchorNorm + (targetNorm - anchorNorm) * env));
  return { anchorNorm, targetNorm, needleNorm };
}

// 05 FILTER corridor ghost (UI only; audio stays on computeFilterVocalWah). Same normalized [0..1] unipolar contour
// and 0.06 decay floor as 06 OVERDRIVE: needle travels strictly between the LOW/HIGH anchor and the TALK DEPTH target.
export function computeFilterVisualNeedle(lowNorm, highNorm, shaper, timeSec, bpm) {
  return computeOverdriveVisualNeedle(clamp01(lowNorm) * 100, clamp01(highNorm) * 100, shaper, timeSec, bpm);
}

// 10 DELAY telemetry (UI only; audio stays on computeDelayDubThrow). The Feedback slider runs 0..88 %, so track norm = pct / 88.
// Anchor = resting Feedback (base user setting, INV on or off). Target = audio feedback excursion (mod * 0.45 = 45 % at |TALK DEPTH| 1),
// signed by [ INV ] so a negative depth ducks below the base and a positive depth lifts above it. Clamped to [0, 88] %.
// Target is null when the Sound Shaper is OFF or depth is 0 (no hairline).
export const DELAY_FB_UI_MAX = 88;
const DELAY_FB_EXCURSION_PCT = 45;
export function delayTelemetryNorms(feedbackPct, shaper) {
  const fb = Math.min(DELAY_FB_UI_MAX, Math.max(0, Number(feedbackPct) || 0));
  const depth = Number(shaper?.depth) || 0;
  const mag = Math.min(1, Math.abs(depth));
  const engaged = Boolean(shaper?.enabled) && depth !== 0;
  const anchorNorm = clamp01(fb / DELAY_FB_UI_MAX);
  if (!engaged) return { anchorNorm, targetNorm: null };
  const swing = mag * DELAY_FB_EXCURSION_PCT;
  const targetPct = Math.min(DELAY_FB_UI_MAX, Math.max(0, depth < 0 ? fb - swing : fb + swing));
  return { anchorNorm, targetNorm: clamp01(targetPct / DELAY_FB_UI_MAX) };
}
export function computeDelayVisualNeedle(feedbackPct, shaper, timeSec, bpm) {
  const { anchorNorm, targetNorm } = delayTelemetryNorms(feedbackPct, shaper);
  if (targetNorm === null) return { anchorNorm, targetNorm, needleNorm: anchorNorm };
  const unit = clamp01(0.5 + 0.5 * evaluateSoundShaper({ ...shaper, depth: 1 }, timeSec, bpm, { pingPong: true }).mod);
  const env = Math.max(OD_VISUAL_DECAY_FLOOR, Math.abs(unit * 2 - 1));
  const needleNorm = clamp01(anchorNorm + (targetNorm - anchorNorm) * env);
  return { anchorNorm, targetNorm, needleNorm };
}

// 04 REVERB Sound Shaper telemetry (UI only; audio stays on reverbWetGain / reverbShapedParam). All bases run 0..100 %.
// target 'wet': anchor = resting DRY/WET (the open level), target hairline = gate floor wet * (1 - |TALK DEPTH|).
// target 'size' / 'diffusion' / 'highDamp': anchor = resting value, target = peak excursion toward the extreme scaled by |TALK DEPTH|.
// Null target when shaper OFF.
export function reverbTelemetryNorms(basePct, shaper, target = 'size') {
  const s = clamp01((Number(basePct) || 0) / 100);
  const depth = Number(shaper?.depth) || 0;
  const mag = Math.min(1, Math.abs(depth));
  const engaged = Boolean(shaper?.enabled) && depth !== 0;
  if (target === 'wet') {
    if (!engaged) return { anchorNorm: s, targetNorm: null };
    return { anchorNorm: s, targetNorm: clamp01(s * (1 - mag)) };
  }
  const anchorNorm = depth < 0 ? 1 : s;
  if (!engaged) return { anchorNorm, targetNorm: null };
  const targetNorm = depth < 0 ? 1 - mag * (1 - s) : s + mag * (1 - s);
  return { anchorNorm, targetNorm: clamp01(targetNorm) };
}
export function computeReverbVisualNeedle(basePct, shaper, timeSec, bpm, target = 'size') {
  const { anchorNorm, targetNorm } = reverbTelemetryNorms(basePct, shaper, target);
  if (targetNorm === null) return { anchorNorm, targetNorm, needleNorm: anchorNorm };
  if (target === 'wet') {
    return { anchorNorm, targetNorm, needleNorm: clamp01(anchorNorm * reverbWetGain(shaper, timeSec, bpm)) };
  }
  const unit = clamp01(0.5 + 0.5 * evaluateSoundShaper({ ...shaper, depth: 1 }, timeSec, bpm, { pingPong: true }).mod);
  const env = Math.max(OD_VISUAL_DECAY_FLOOR, Math.abs(unit * 2 - 1));
  const needleNorm = clamp01(anchorNorm + (targetNorm - anchorNorm) * env);
  return { anchorNorm, targetNorm, needleNorm };
}

// 02 PITCH telemetry (UI only; audio stays on computePitchVocalGlide). Modulation Depth runs 0..100 %, so track norm = pct / 100.
// Anchor = resting Depth (INV off) or the 100 % bound (INV on). Target = peak excursion scaled by |TALK DEPTH|, clamped to [0, 1].
// Target is null when the Sound Shaper is OFF or depth is 0 (no hairline).
export function pitchTelemetryNorms(depthPct, shaper) {
  const d = clamp01((Number(depthPct) || 0) / 100);
  const depth = Number(shaper?.depth) || 0;
  const mag = Math.min(1, Math.abs(depth));
  const engaged = Boolean(shaper?.enabled) && depth !== 0;
  const anchorNorm = depth < 0 ? 1 : d;
  if (!engaged) return { anchorNorm, targetNorm: null };
  const targetNorm = depth < 0 ? 1 - mag * (1 - d) : d + mag * (1 - d);
  return { anchorNorm, targetNorm: clamp01(targetNorm) };
}
export function computePitchVisualNeedle(depthPct, shaper, timeSec, bpm, phraseSec = 0) {
  const { anchorNorm, targetNorm } = pitchTelemetryNorms(depthPct, shaper);
  if (targetNorm === null) return { anchorNorm, targetNorm, needleNorm: anchorNorm };
  const unit = clamp01(0.5 + 0.5 * evaluateSoundShaper({ ...shaper, depth: 1 }, timeSec, bpm, { pingPong: true, phraseSec }).mod);
  const env = Math.max(OD_VISUAL_DECAY_FLOOR, Math.abs(unit * 2 - 1));
  const needleNorm = clamp01(anchorNorm + (targetNorm - anchorNorm) * env);
  return { anchorNorm, targetNorm, needleNorm };
}


// Ghost bar geometry is fixed (22px tall, vertically centred on the anchor). The anchor's own height is ignored:
// SliderRow anchors are 4px <input> elements, so inheriting their box produced a ~12px sliver at the thumb.
const GHOST_BAR_H = 22;
const ghostBarTop = (a, b) => (a.top + a.height / 2 - b.top - GHOST_BAR_H / 2).toFixed(2);

// Pins one ghost needle as a full-height bar glow over an anchor element's X extent (px relative to the left bay).
function pinNeedle(el, bay, anchor, norm) {
  if (!el || !bay || !anchor) return;
  const b = bay.getBoundingClientRect();
  const a = anchor.getBoundingClientRect();
  el.style.left = `${(a.left - b.left + clamp01(norm) * a.width).toFixed(2)}px`;
  el.style.top = `${ghostBarTop(a, b)}px`;
  el.style.height = `${GHOST_BAR_H}px`;
  el.style.width = '3px';
}

// CRT phosphor wake: spans the bar between the smoothed follower (fromNorm) and the live needle (toNorm).
// Gradient points toward the direction of travel; opacity scales with the frame-to-frame distance, capped at 0.55.
function pinTrail(el, bay, anchor, fromNorm, toNorm) {
  if (!el || !bay || !anchor) return;
  const b = bay.getBoundingClientRect();
  const a = anchor.getBoundingClientRect();
  const from = clamp01(fromNorm);
  const to = clamp01(toNorm);
  const dir = to >= from ? 'to right' : 'to left';
  el.style.left = `${(a.left - b.left + Math.min(from, to) * a.width).toFixed(2)}px`;
  el.style.width = `${(Math.abs(to - from) * a.width).toFixed(2)}px`;
  el.style.top = `${ghostBarTop(a, b)}px`;
  el.style.height = `${GHOST_BAR_H}px`;
  el.style.background = `linear-gradient(${dir}, rgba(103, 232, 249, 0), rgba(103, 232, 249, 0.9))`;
  el.style.opacity = String(Math.min(0.55, Math.abs(to - from) * 4));
}

export function ShaperSplit({ moduleName, children }) {
  const macro = SHAPER_MACROS[moduleName];
  const isVocalWah = macro?.macroName === 'VOCAL WAH';
  const track = useAppStore((s) => (s.tracks || []).find((t) => t.id === s.selectedTrackId) || (s.tracks || [])[0]);
  const updateTrackSoundShaper = useAppStore((s) => s.updateTrackSoundShaper);
  const toggleTrackSoundShaperStep = useAppStore((s) => s.toggleTrackSoundShaperStep);
  const applyTrackSoundShaperPreset = useAppStore((s) => s.applyTrackSoundShaperPreset);
  const trackId = track?.id;
  const shaper = { ...createSoundShaper(), ...(track?.mappingModules?.[moduleName]?.soundShaper || {}) };
  const { enabled, preset, steps, contour, rate, depth, stepDiv } = shaper;
  // FREE WAVE phrase sync (02 PITCH only): OFF = unbounded elapsed sweep (default); ON = sweep locked to the phrase clock.
  const phraseSync = Boolean(shaper.phraseSync);
  const rateValue = Math.round(rate * 100);
  // TALK DEPTH UI is unipolar 0..100 %; polarity lives in [ INV ]. The store keeps signed depth (-1..+1) at the boundary.
  const depthMag = Math.round(Math.abs(Number(depth) || 0) * 100);
  const [invertPref, setInvertPref] = useState(false);
  const depthInverted = Number(depth) !== 0 ? Number(depth) < 0 : invertPref;
  const writeDepth = (mag, inverted) => updateTrackSoundShaper(trackId, moduleName, { depth: mag === 0 ? 0 : (inverted ? -1 : 1) * (mag / 100) });
  // Polarity follows the store whenever depth is non-zero, so a stale local pref never survives a store write.
  useEffect(() => {
    if (Number(depth) !== 0) setInvertPref(Number(depth) < 0);
  }, [depth]);
  const toggleInvert = () => {
    const next = !depthInverted;
    setInvertPref(next);
    if (Number(depth) !== 0) writeDepth(depthMag, next);
  };
  // Ghost needles animate only while transport plays, the shaper is armed, RAW is off and depth is non-zero.
  const isPlaying = useAppStore((s) => s.isPlaying);
  const rackBypassed = useAppStore((s) => s.rackBypassed);
  const reverbTarget = resolveReverbShaperTarget(useAppStore((s) => s.reverbShaperTarget));
  const setReverbShaperTarget = useAppStore((s) => s.setReverbShaperTarget);
  const ghostActive = Boolean(isPlaying && enabled && !rackBypassed && Number(depth) !== 0);
  // Single mutually exclusive mode: FREE WAVE shows SWEEP RATE only; SYNCED shows the 1/2 | 1/4 | 1/8 division row only.
  const isFreeWave = preset === 'free';
  // DRY/WET header mix (02 PITCH / 05 FILTER / 08 PAN / 09 RHYTHM): dims when the module or the rack is bypassed.
  const mixDefault = SHAPER_HEADER_MIX_DEFAULTS[moduleName] ?? 100;
  const mixValue = normalizeModuleMix(track?.mappingModules?.[moduleName]?.mix, mixDefault);
  const mixModuleOn = track?.mappingModules?.[moduleName]?.enabled !== false;
  const mixDimmed = !mixModuleOn || rackBypassed;
  const updateTrackModule = useAppStore((s) => s.updateTrackModule);
  const handleMixChange = (v) => updateTrackModule(trackId, moduleName, 'mix', normalizeModuleMix(v, mixDefault));
  const resetMix = () => handleMixChange(mixDefault);

  const leftRef = useRef(null);
  const needleRefs = useRef([]);
  const trailRefs = useRef([]);
  const trailNormRef = useRef([]);
  const stepRefs = useRef([]);
  const cfgRef = useRef(null);
  const filterCfg = track?.mappingModules?.filter || {};
  cfgRef.current = {
    targets: macro.targets, ceilings: macro.ceilings || {}, steps, contour, rate, depth, preset, stepDiv, phraseSync,
    baseMix: mixValue,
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
      trailRefs.current.forEach((el) => {
        if (el) el.style.opacity = '0';
      });
      trailNormRef.current = [];
    };
    // Pins needle i to the live norm and advances its phosphor follower: trail += (norm - trail) * 0.22 per frame.
    const driveGhost = (i, anchor, norm) => {
      const bay = leftRef.current;
      const prev = trailNormRef.current[i];
      const trail = Number.isFinite(prev) ? prev + (norm - prev) * 0.22 : norm;
      trailNormRef.current[i] = trail;
      pinNeedle(needleRefs.current[i], bay, anchor, norm);
      pinTrail(trailRefs.current[i], bay, anchor, trail, norm);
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
      if (!bay) return;
      const lowInput = faderInput(bay, 'cutoff');
      const highInput = faderInput(bay, 'cutoffHigh');
      const corridor = bay.querySelector('[data-slot="c2-sweep-track"]');
      const qSlider = bay.querySelector('[data-param-key="resonance"] input[type="range"]');
      // Corridor thumbs report a 0..1000 log-track index; /1000 is the normalized [0..1] position the pips use.
      const lowNorm = lowInput ? Number(lowInput.value) / 1000 : 0;
      const highNorm = highInput ? Number(highInput.value) / 1000 : 1;
      const { needleNorm: corridorNorm } = computeFilterVisualNeedle(lowNorm, highNorm, shaperState, timeSec, bpm);
      const glow = wah.active ? 0.35 + 0.6 * Math.min(1, wah.harmonicDrive + wah.formantGainDb / 14) : 0.55;
      const [cutoffEl, qEl] = needleRefs.current;
      driveGhost(0, corridor, corridorNorm);
      driveGhost(1, qSlider, effectiveQNorm);
      if (cutoffEl) cutoffEl.style.opacity = '0.9';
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
        // 10 DELAY mix is the header DRY/WET L2Fader (role="slider" div, no range input): read the live store value.
        if (moduleName === 'delay' && key === GHOST_FADER_KEYS.delay[1]) return Number(cfg.baseMix) || 0;
        const input = faderInput(bay, key);
        if (!input) return 0;
        // L2CorridorSlider thumbs report a 0..1000 track index; 06 OVERDRIVE DRIVE MIN is a 0..100 % corridor.
        return moduleName === 'overdrive' && key === GHOST_FADER_KEYS.overdrive[0] ? Number(input.value) / 10 : Number(input.value);
      };
      const shaperState = { enabled: true, preset: cfg.preset, stepDiv: cfg.stepDiv, steps: cfg.steps, contour: cfg.contour, rate: cfg.rate, depth: cfg.depth };
      const a = readFader(keys[0]);
      const b = readFader(keys[1]);
      const { needle1Norm, needle2Norm } = evaluate(a, b, shaperState, timeSec, bpm, cfg.glideMode);
      const [elA, elB] = needleRefs.current;
      const trackA = faderInput(bay, keys[0]);
      const trackB = faderInput(bay, keys[1]);
      driveGhost(0, trackA, needle1Norm);
      driveGhost(1, trackB, needle2Norm);
      const secondaryNorm = (GHOST_NEEDLE_COUNT[moduleName] ?? 2) > 1 ? needle2Norm : 0.5;
      const glow = 0.4 + 0.5 * Math.min(1, Math.abs(needle1Norm - 0.5) + Math.abs(secondaryNorm - 0.5));
      if (elA) elA.style.opacity = String(glow);
      if (elB) elB.style.opacity = String(glow);
    };
    // 08 PAN ORBIT CORRIDOR: one needle pinned on the panLeft thumb track at needleNorm (-100..+100 -> 0..1).
    const renderPanOrbit = (cfg, timeSec, bpm) => {
      const bay = leftRef.current;
      if (!bay) return;
      const leftInput = faderInput(bay, GHOST_FADER_KEYS.pan[0]);
      const rightInput = faderInput(bay, GHOST_FADER_KEYS.pan[1]);
      const uiFromIndex = (input, fallback) => (input
        ? PAN_RANGE_MIN + (Number(input.value) / 1000) * (PAN_RANGE_MAX - PAN_RANGE_MIN)
        : fallback);
      const panLeftPct = uiFromIndex(leftInput, -50);
      const panRightPct = uiFromIndex(rightInput, 50);
      const shaperState = { enabled: true, preset: cfg.preset, stepDiv: cfg.stepDiv, steps: cfg.steps, contour: cfg.contour, rate: cfg.rate, depth: cfg.depth };
      const { needleNorm } = GHOST_EVALUATORS.pan(panLeftPct, panRightPct, shaperState, timeSec, bpm);
      const [orbitEl] = needleRefs.current;
      driveGhost(0, leftInput, needleNorm);
      if (orbitEl) orbitEl.style.opacity = '0.9';
    };
    // 06 OVERDRIVE GRIT PULSE ghost: visual envelope between the DRIVE MIN anchor and the TALK DEPTH target hairline.
    const renderOverdriveGrit = (cfg, timeSec, bpm) => {
      const bay = leftRef.current;
      if (!bay) return;
      const lowInput = faderInput(bay, 'driveMin');
      const highInput = faderInput(bay, 'driveMax');
      const corridor = bay.querySelector('[data-slot="c2-drive-track"]');
      const driveMinPct = lowInput ? Number(lowInput.value) / 10 : 15;
      const driveMaxPct = highInput ? Number(highInput.value) / 10 : 85;
      const shaperState = { enabled: true, preset: cfg.preset, stepDiv: cfg.stepDiv, steps: cfg.steps, contour: cfg.contour, rate: cfg.rate, depth: cfg.depth };
      const { needleNorm } = computeOverdriveVisualNeedle(driveMinPct, driveMaxPct, shaperState, timeSec, bpm);
      const [grit] = needleRefs.current;
      driveGhost(0, corridor, needleNorm);
      if (grit) grit.style.opacity = '0.9';
    };
    // 10 DELAY DUB ghost: visual envelope between the Feedback anchor (resting value, or 88 % when INV is on) and the TALK DEPTH target hairline.
    const renderDelayDub = (cfg, timeSec, bpm) => {
      const bay = leftRef.current;
      if (!bay) return;
      const fbInput = faderInput(bay, GHOST_FADER_KEYS.delay[0]);
      const feedbackPct = fbInput ? Number(fbInput.value) : 30;
      const shaperState = { enabled: true, preset: cfg.preset, stepDiv: cfg.stepDiv, steps: cfg.steps, contour: cfg.contour, rate: cfg.rate, depth: cfg.depth };
      const { needleNorm } = computeDelayVisualNeedle(feedbackPct, shaperState, timeSec, bpm);
      const [dubEl] = needleRefs.current;
      driveGhost(0, fbInput, needleNorm);
      if (dubEl) dubEl.style.opacity = '0.9';
    };
    // 04 REVERB ghost: one needle rides the fader of the active Sound Shaper target (WET -> DRY/WET header fader, SIZE, DAMPING).
    const renderReverbBloom = (cfg, timeSec, bpm) => {
      const bay = leftRef.current;
      if (!bay) return;
      const target = resolveReverbShaperTarget(useAppStore.getState().reverbShaperTarget);
      const anchor = target === 'wet'
        ? bay.querySelector('[data-slot="c2-module-mix-fader-slit"]') // WET ghost rides the real DRY/WET fader travel (slit spans exactly the cap travel)
        : faderInput(bay, REVERB_TARGET_KEY[target]);
      if (!anchor) return;
      // WET anchors on the DRY/WET mix (%). SIZE / DIFF are already 0..100 %. HIGH DAMP's slider runs in Hz, so map it onto its 0..100 % track.
      const basePct = target === 'wet'
        ? (Number(cfg.baseMix) || 0)
        : target === 'highDamp'
          ? clamp01((Number(anchor.value) - REVERB_HIGHDAMP_MIN_HZ) / (REVERB_HIGHDAMP_MAX_HZ - REVERB_HIGHDAMP_MIN_HZ)) * 100
          : Number(anchor.value);
      const shaperState = { enabled: true, preset: cfg.preset, stepDiv: cfg.stepDiv, steps: cfg.steps, contour: cfg.contour, rate: cfg.rate, depth: cfg.depth };
      const { needleNorm } = computeReverbVisualNeedle(basePct, shaperState, timeSec, bpm, target);
      const [bloomEl] = needleRefs.current;
      driveGhost(0, anchor, needleNorm);
      if (bloomEl) bloomEl.style.opacity = '0.9';
    };
    // 02 PITCH DEPTH ghost: visual envelope between the Modulation Depth anchor (resting value, or 100 % when INV is on) and the TALK DEPTH target hairline.
    // Depth needle is the primary glow (0.9); the Glide needle stays a subtle secondary (0.3).
    const renderPitchDepth = (cfg, timeSec, bpm) => {
      const bay = leftRef.current;
      if (!bay) return;
      const glideInput = faderInput(bay, GHOST_FADER_KEYS.pitch[0]);
      const depthInput = faderInput(bay, GHOST_FADER_KEYS.pitch[1]);
      const glideMs = glideInput ? Number(glideInput.value) : 0;
      const depthPct = depthInput ? Number(depthInput.value) : 50;
      const shaperState = { enabled: true, preset: cfg.preset, stepDiv: cfg.stepDiv, steps: cfg.steps, contour: cfg.contour, rate: cfg.rate, depth: cfg.depth, phraseSync: cfg.phraseSync };
      const { needle1Norm: glideNorm } = GHOST_EVALUATORS.pitch(glideMs, depthPct, shaperState, timeSec, bpm, cfg.glideMode, cfg.phraseSec);
      const { needleNorm: depthNorm } = computePitchVisualNeedle(depthPct, shaperState, timeSec, bpm, cfg.phraseSec);
      const [glideEl, depthEl] = needleRefs.current;
      driveGhost(0, glideInput, glideNorm);
      driveGhost(1, depthInput, depthNorm);
      if (glideEl) glideEl.style.opacity = '0.3';
      if (depthEl) depthEl.style.opacity = '0.9';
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
      const shaperT = shaperTimeSec(cfg, clock);
      const pos = (timeSec / stepSec) % STEP_COUNT;
      const activeIdx = Math.floor(pos);
      stepRefs.current.forEach((el, k) => {
        if (!el) return;
        const on = k === activeIdx && cfg.preset !== 'free';
        el.dataset.active = on ? 'true' : 'false';
        el.style.transform = on ? 'scale(1.1)' : 'scale(1)';
        el.style.boxShadow = on ? '0 0 10px var(--accent)' : 'none';
      });
      if (isVocalWah) renderVocalWah(cfg, shaperT, bpm);
      else if (moduleName === 'pan') renderPanOrbit(cfg, shaperT, bpm);
      else if (moduleName === 'overdrive') renderOverdriveGrit(cfg, shaperT, bpm);
      else if (moduleName === 'delay') renderDelayDub(cfg, shaperT, bpm);
      else if (moduleName === 'pitch') renderPitchDepth({ ...cfg, phraseSec: clock.phraseSec }, shaperT, bpm);
      else if (moduleName === 'reverb') renderReverbBloom(cfg, shaperT, bpm);
      else renderFaderGhosts(cfg, shaperT, bpm);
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
      <div ref={leftRef} className={`relative min-w-0 flex flex-col ${moduleName === 'reverb' ? 'gap-1.5' : 'gap-2'}`} data-slot="c2-shaper-left-bay">
        {HEADER_MIX_MODULES.has(moduleName) ? (
          <div
            className="flex flex-nowrap items-center gap-2 min-w-0 h-7 overflow-hidden"
            data-slot="c2-module-mix-row"
          >
            <span className="mode-dropdown-label whitespace-nowrap shrink-0">DRY/WET</span>
            <div
              className={`relative min-w-0 shrink-0 transition-opacity ${mixDimmed ? 'opacity-40 transition-opacity' : ''}`}
              data-slot="c2-module-mix"
              data-module-id={moduleName}
              data-param={`${moduleName}.mix`}
              data-param-key="mix"
              onDoubleClick={resetMix}
            >
              <L2Fader
                orientation="horizontal"
                size="compact"
                length={96}
                min={0}
                max={100}
                step={1}
                value={mixValue}
                onChange={handleMixChange}
                dataSlot="c2-module-mix-fader"
                gestureKey={MIX_GESTURE_MODULES.has(moduleName) ? moduleName : null}
                hideReadout
              />
              {moduleName === 'reverb' && reverbTarget === 'wet' && enabled && (
                <div
                  data-slot="c2-wet-pip-rail"
                  className="pointer-events-none absolute"
                  style={{ left: MIX_FADER_CAP_HALF, width: MIX_FADER_TRAVEL_PX, top: '50%', height: 0 }}
                >
                  <div
                    data-slot="c2-anchor-dot"
                    data-anchor={clamp01(mixValue / 100).toFixed(3)}
                    className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
                    style={{ left: `${clamp01(mixValue / 100) * 100}%`, top: 0, width: 5, height: 5, background: 'rgb(103, 232, 249)', boxShadow: '0 0 4px rgba(103, 232, 249, 0.8)' }}
                  />
                  {Number(depth) !== 0 && (
                    <div
                      data-slot="c2-target-hairline"
                      data-target="min"
                      className="absolute -translate-y-1/2"
                      style={{ left: `${(reverbTelemetryNorms(mixValue, shaper, 'wet').targetNorm ?? 0) * 100}%`, top: 0, width: 0, height: 12, borderLeft: '1px dashed rgb(103, 232, 249)', opacity: 0.45 }}
                    />
                  )}
                </div>
              )}
            </div>
            <span className="font-mono text-[10px] font-bold whitespace-nowrap min-w-[3.5rem] pr-1 text-right tabular-nums shrink-0 text-cyan-300">
              {`${Math.round(mixValue)}%`}
            </span>
          </div>
        ) : (
          <span className="mode-dropdown-label">STATIC DSP // ANCHOR</span>
        )}
        {children}
        {enabled && Array.from({ length: GHOST_NEEDLE_COUNT[moduleName] ?? 2 }, (_, i) => (
          <React.Fragment key={`ghost-${i}`}>
            <div
              data-slot="c2-ghost-trail"
              ref={(el) => { trailRefs.current[i] = el; }}
              className="pointer-events-none absolute z-30 rounded-full"
              style={{ left: 0, top: 0, height: 0, width: 0, opacity: 0 }}
            />
            <div
              ref={(el) => { needleRefs.current[i] = el; }}
              data-slot="c2-shaper-ghost-needle"
              data-anchor-key={moduleName === 'reverb' ? REVERB_TARGET_KEY[reverbTarget] : ((GHOST_FADER_KEYS[moduleName] ?? [])[i] ?? '')}
              className="pointer-events-none absolute z-30 w-[3px] rounded-full"
              style={{ left: 0, top: 0, height: 0, opacity: 0, transform: 'translateX(-50%)', background: 'var(--accent)', boxShadow: '0 0 8px var(--accent)' }}
            />
          </React.Fragment>
        ))}
      </div>
      <div
        className="min-w-0 flex flex-col gap-2 pr-4"
        data-slot="c2-shaper-right-bay"
        style={{ borderLeft: '1px solid var(--border)', paddingLeft: 12 }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 min-w-0">
            <span className="whitespace-nowrap truncate text-[10px] font-mono font-bold tracking-wider uppercase text-cyan-300">SOUND SHAPER // {macro.macroName}</span>

            <Tooltip tip="Solid handle = your static anchor value. Glowing ghost needle = live modulated value driven by Sound Shaper. Unipolar Sweep (02 PITCH, 05 FILTER, 06 OVERDRIVE, 09 RHYTHM, 10 DELAY): the needle sweeps upward from the resting floor to the TALK DEPTH target hairline, and PLUCK/SWELL jump and decay back to the handle. Bipolar Pendulum (Stereo Field): the needle oscillates symmetrically left and right around the midpoint anchor dot. Negative TALK DEPTH sweeps below the anchor." />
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
        {moduleName === 'reverb' && (
          <div className={`flex items-center gap-3 px-1 py-0.5 transition-opacity ${enabled ? '' : 'opacity-40 pointer-events-none select-none'}`} data-slot="c2-shaper-target-row" aria-disabled={!enabled}>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 shrink-0">TARGET</span>
            <div className="flex shrink-0" role="radiogroup" aria-label="Sound Shaper target" data-slot="c2-shaper-target">
                {REVERB_SHAPER_TARGETS.map((t, idx) => (
                  <button
                    key={t}
                    type="button"
                    role="radio"
                    aria-checked={reverbTarget === t}
                    data-slot="c2-shaper-target-opt"
                    data-target-id={t}
                    onClick={() => setReverbShaperTarget(t)}
                    className="h-5 px-1.5 text-[9px] font-mono font-bold cursor-pointer inline-flex items-center justify-center"
                    style={{
                      border: `1px solid ${reverbTarget === t && enabled ? 'var(--accent)' : 'var(--border)'}`,
                      borderLeft: idx === 0 ? undefined : 'none',
                      color: reverbTarget === t && enabled ? 'var(--accent)' : 'var(--text-muted)',
                    }}
                  >
                    {REVERB_TARGET_LABEL[t]}
                  </button>
                ))}
              </div>
          </div>
        )}
        <div
          className={`flex flex-col gap-2 transition-opacity ${enabled ? '' : 'opacity-35 pointer-events-none select-none'}`}
          data-slot="c2-shaper-controls"
          aria-disabled={!enabled}
        >
        <div className={`flex gap-1.5 pb-3 ${preset === 'free' ? 'opacity-35 pointer-events-none' : ''}`} role="group" aria-label="Rhythm steps">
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
        {!isFreeWave && (
          <div className="flex gap-1" role="radiogroup" aria-label="Clock division" data-slot="c2-shaper-div">
            {STEP_DIVS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={stepDiv === id}
                data-div={id}
                onClick={() => updateTrackSoundShaper(trackId, moduleName, { stepDiv: id })}
                className="px-2 h-6 rounded text-[10px] font-mono font-bold cursor-pointer"
                style={{ border: `1px solid ${stepDiv === id ? 'var(--accent)' : 'var(--border)'}`, color: stepDiv === id ? 'var(--accent)' : 'var(--text-muted)' }}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <div className={`flex ${preset === 'free' ? 'opacity-35 pointer-events-none' : ''}`} role="radiogroup" aria-label="Envelope contour" data-slot="c2-shaper-contour">
          {CONTOURS.map(([id, label], idx) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={contour === id}
              onClick={() => updateTrackSoundShaper(trackId, moduleName, { contour: id })}
              className="flex-1 h-6 text-[10px] font-mono font-bold cursor-pointer inline-flex items-center justify-center gap-1"
              style={{
                border: `1px solid ${contour === id ? 'var(--accent)' : 'var(--border)'}`,
                borderLeft: idx === 0 ? undefined : 'none',
                color: contour === id ? 'var(--accent)' : 'var(--text-muted)',
              }}
            >
              <svg width="14" height="10" viewBox="0 0 14 10" stroke="currentColor" strokeWidth="1.5" fill="none" aria-hidden="true" className="shrink-0">
                <path d={CONTOUR_GLYPHS[id]} />
              </svg>
              {label}
            </button>
          ))}
        </div>
        {isFreeWave && moduleName === 'pitch' && (
          <div className="flex items-center gap-2">
            <button type="button" data-slot="c2-shaper-phrase-sync" aria-pressed={phraseSync} title="SYNC PHRASE: lock the FREE WAVE sweep to the phrase loop (OFF = unbounded elapsed sweep)" onClick={() => updateTrackSoundShaper(trackId, moduleName, { phraseSync: !phraseSync })} className={`btn-hw btn-hw-sm whitespace-nowrap shrink-0${phraseSync ? ' is-active' : ''}`}>
              SYNC PHRASE: {phraseSync ? 'ON' : 'OFF'}
            </button>
          </div>
        )}
        <div className={`mt-auto flex flex-col gap-4 ${moduleName === 'reverb' ? 'pb-1' : 'pb-4'}`} data-slot="c2-shaper-slider-group">
        {isFreeWave ? (
          <div className="cursor-pointer [&_input[type=range]]:cursor-pointer" data-slot="c2-shaper-rate-group">
          <SliderRow
            dataSlot="c2-shaper-rate"
            label="SWEEP RATE"
            gestureKey={moduleName}
            value={Math.round(rate * 5) / 5}
            displayValue={phraseSync && moduleName === 'pitch' ? getFreeWavePhraseLabel(rate) : getFreeWaveBarLabel(rate)}
            min={0}
            max={1}
            step={0.2}
            defaultValue={0.4}
            detents={FREE_WAVE_DETENTS}
            onChange={(v) => updateTrackSoundShaper(trackId, moduleName, { rate: Number(v) })}
          />
          <div className="flex justify-between px-1 text-[8px] font-mono tracking-wider text-cyan-300/60 select-none" data-slot="c2-shaper-rate-cues" aria-hidden="true">
            <span>SLOWER</span>
            <span>FASTER</span>
          </div>
          </div>
        ) : (
          <SliderRow
            dataSlot="c2-shaper-rate"
            label="DECAY / RATE"
            gestureKey={moduleName}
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
          gestureKey={moduleName}
          headerAction={<button type="button" data-slot="c2-shaper-depth-invert" aria-pressed={depthInverted} title="Invert TALK DEPTH: sweep below the anchor" onClick={toggleInvert} className={`btn-hw btn-hw-sm whitespace-nowrap shrink-0${depthInverted ? ' is-active' : ''}`}>[ INV ]</button>}
          value={depthMag}
          displayValue={moduleName === 'pan' ? `${depthInverted && depthMag > 0 ? '-' : ''}${depthMag}%` : `${Math.abs(Math.round((Number(depth) || 0) * 100))}%`}
          min={0}
          max={100}
          step={1}
          defaultValue={65}
          unit="%"
          onChange={(v) => writeDepth(Math.abs(v) <= 4 ? 0 : v, depthInverted)}
        />
        </div>
        </div>
      </div>
    </div>
  );
}

