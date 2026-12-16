import { getStockSamples, getRepeatInfo, tileCycleCount, ARCHETYPES, normalizeArchetype, clampPeriodMs, defaultArchetypeForId, defaultPeriodMsForId, resolveExciterDomain } from '../data/telemetryLoader.js';
import { createPhysicalExciterState, renderExciterSample, EXCITER_MODES } from './physicalExciter.js';
import { scalePitchClasses, scaleRootMidi, getNearestScaleFreq } from '../constants/scaleConstants.js';
import {
    computeFilterVocalWah, computeOverdriveGritPulse, computeDelayDubThrow,
    computePanSpatialOrbit, computeDensityRatchetPulse, ratchetClosedGain, computePitchVocalGlide, evaluateSoundShaper, shaperTimeSec,
} from './soundShaperEngine.js';
import { applyReverb } from './reverb-engine.js';
import { buildReverbCircuitIR, reverbWetGain, reverbShaperExcursion, resolveReverbShaperTarget, resolveReverbMode, REVERB_DECAY_MIN_S, REVERB_DECAY_MAX_S } from './reverbCircuits.js';
import { computeAcousticSizeScale, useAppStore, normalizeGrooveSteps, normalizeGrooveSlices } from '../store/useAppStore.js';
import { createEQNodes } from './eq-engine.js';
import { applyOverdrive } from './overdrive-engine.js';
import { OVERDRIVE_INPUT_TRIM, warmthEvenOrder, warmthShelfDb, WARMTH_SHELF_HZ, resolveOverdriveMode, overdriveWaveshape } from '../constants/overdrivePresets.js';
import { getCustomDataset } from '../store/customDatasetDb.js';
import { recipeValueToHz, GATE_LEVEL, tonicFreqForScale, toWavetable, readWavetable } from './conditioning.js';
import { PREVIEW_BUFFER_PEAK } from './scratchpad-synth.js';
import { normalizeLimiterMode, DEFAULT_LIMITER_MODE } from './master-limiter.js';
import { MasterBusEngine, mapConsoleToMasterParams } from './MasterBusEngine.js';
import { computeTiltShelfParams, applyTiltPCM } from './trackTilt.js';
import { midWidenParams, applyMidWidenStereo } from './midWiden.js';
import { renderRawLoopBuffer, renderRawEnvelopeProfile, resolveRawRenderParams } from './raw-renderer.js';

/**
 * Magnitude |H(f)| of the Web Audio BiquadFilterNode (RBJ cookbook) for lowpass / highpass / bandpass.
 * Lowpass / highpass `qParam` is in dB (Web Audio semantics); bandpass `qParam` is linear.
 */
export function biquadMagnitude(type, f, fc, qParam, sampleRate = 44100) {
    const w0 = 2 * Math.PI * Math.min(fc, sampleRate / 2 - 1) / sampleRate;
    const cosW0 = Math.cos(w0);
    const q = type === 'bandpass' ? Math.max(1e-4, qParam) : Math.pow(10, qParam / 20);
    const alpha = Math.sin(w0) / (2 * q);
    let b0, b1, b2;
    if (type === 'highpass') { b0 = (1 + cosW0) / 2; b1 = -(1 + cosW0); b2 = b0; }
    else if (type === 'bandpass') { b0 = alpha; b1 = 0; b2 = -alpha; }
    else { b0 = (1 - cosW0) / 2; b1 = 1 - cosW0; b2 = b0; }
    const a0 = 1 + alpha, a1 = -2 * cosW0, a2 = 1 - alpha;
    const w = 2 * Math.PI * f / sampleRate;
    const c1 = Math.cos(w), s1 = Math.sin(w), c2 = Math.cos(2 * w), s2 = Math.sin(2 * w);
    const nr = b0 + b1 * c1 + b2 * c2, ni = -(b1 * s1 + b2 * s2);
    const dr = a0 + a1 * c1 + a2 * c2, di = -(a1 * s1 + a2 * s2);
    return Math.sqrt((nr * nr + ni * ni) / (dr * dr + di * di));
}

/** Pre-filter drive gain for the VOCAL WAH saturation feed: 1.0 (clean) at h=0 to 2.4 (warm) at h=1. */
const WAH_DRIVE_GAIN = (h) => 1 + 1.4 * h;


/**
 * DRY/WET module mix (compact header fader): clamp(mix ?? 100, 0, 100) / 100 -> wet fraction w (d = 1 - w).
 * Pure helper; callers skip the blend entirely when the result is 100 (zero-regression fast path).
 */
// Modules whose DRY/WET mix is live-wired (taps for filter/overdrive/density/pan, harmonizer for pitch).
const DSP_MIX_LIVE_MODULES = Object.freeze(['pitch', 'filter', 'overdrive', 'pan', 'density', 'delay']);

export function dspMixWet(mix) {
  if (mix == null) return 100;
  const n = Number(mix);
  return Number.isFinite(n) ? Math.round(Math.max(0, Math.min(100, n))) : 100;
}

// Perceptual DRY/WET taper exponent: w = x^1.35 with x = mix / 100 (0 and 1 map exactly).
const DSP_MIX_TAPER_EXP = 1.35;

/** Tapered wet weight w in [0, 1] for a 0..100 DRY/WET fader (exact 0 at 0%, exact 1 at 100%). d = 1 - w. */
export function dspMixTaper(mix) {
  const x = dspMixWet(mix) / 100;
  if (x === 0) return 0;
  if (x === 1) return 1;
  return Math.pow(x, DSP_MIX_TAPER_EXP);
}

/**
 * Click-free live gain glide: anchors the current value (cancelAndHoldAtTime when supported, otherwise
 * cancelScheduledValues + value anchor) and eases toward target with a 15 ms time constant.
 */
function glideTapGain(param, target, t, tau = 0.015) {
  if (!param) return;
  if (typeof param.cancelAndHoldAtTime === 'function') {
    param.cancelAndHoldAtTime(t);
  } else {
    if (typeof param.cancelScheduledValues === 'function') param.cancelScheduledValues(t);
    if (typeof param.setValueAtTime === 'function') param.setValueAtTime(param.value, t);
  }
  param.setTargetAtTime(target, t, tau);
}

/** 09 RHYTHM DRY/WET subtractive-gate taper: w = 1 - (1 - x)^1.65 (0 -> 0, 1% -> ~0.016, 50% -> ~0.681, 100% -> 1). */
export function dspDensityTaper(mix) {
  const x = Math.max(0, Math.min(100, Number(dspMixWet(mix)))) / 100;
  if (x === 0) return 0;
  if (x === 1) return 1;
  return 1 - Math.pow(1 - x, 1.65);
}

// 11 ARPEGGIATOR (offline PCM layer): scale-locked UP / DOWN / ALT stepping at a C0-tempo-synced division.
// Cascade = decaying echo repeats of each note (tail decay); shimmer = per-repeat detune in cents. Additive layer.
export const ARP_DIVISION_BEATS = Object.freeze({ '1/2': 2, '1/4': 1, '1/8': 0.5, '1/16': 0.25, '1/32': 0.125 });
const ARP_ECHO_REPEATS = 3;
const ARP_NOTE_LEVEL = 0.2;
// Flat full-Wet makeup on the whole arp layer (no filter, no harmonic tilt). Soft-limited by Math.tanh in the wet sum.
const ARP_WET_GAIN = 2.5;
// SOURCE (timbre) base-sound blend level at timbre 100, applied once per note step (independent of cascade).
const ARP_SOURCE_LEVEL = 0.6;
const ARP_SHIMMER_CENTS = 35;
const ARP_SHIMMER_PARTIAL = 0.6;
const ARP_SHIMMER_LEVEL = 0.8;
const ARP_SHIMMER_SHEEN = 0.35;

/** Scale-degree index for note k of an N-step cycle (UP: 0..N-1, DOWN: N-1..0, ALT: up-then-down without endpoint repeats). */
export function arpSequenceIndex(direction, steps, k) {
  const n = Math.max(1, Math.round(Number(steps) || 1));
  if (n === 1) return 0;
  if (direction === 'down') return (n - 1) - (k % n);
  if (direction === 'alt') {
    const period = 2 * (n - 1);
    const p = k % period;
    return p < n ? p : period - p;
  }
  return k % n;
}

/** Absolute MIDI-derived frequency of scale-degree index `seq` (octave-stacked from the C0 root). */
function arpDegreeFreq(root, pcs, seq) {
  const oct = Math.floor(seq / pcs.length);
  const midi = root + 12 * oct + pcs[seq % pcs.length];
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * In-place arpeggiator layer over a mono loop: buf = dry * (1 - w) + (dry + arp) * w, w = dspMixTaper(mix).
 * `base` (optional) is the pre-arp snapshot of the loop; with timbre > 0 it blends into each note step.
 * Loop-seamless: note tails wrap modulo `size`. Pure function; never touches C0 globals.
 */
export function applyArpeggiatorPCM(buf, size, opts = {}, base = null) {
  if (!buf || size <= 0) return buf;
  const pcs = scalePitchClasses[opts.scale] || scalePitchClasses.cMajorPent;
  const root = scaleRootMidi[opts.scale] ?? 60;
  const beats = ARP_DIVISION_BEATS[opts.division] ?? ARP_DIVISION_BEATS['1/16'];
  const bpm = Math.max(40, Number(opts.bpm) || 120);
  const divisionSamples = Math.max(1, Math.round((beats * 60 / bpm) * PCM_SR));
  // Short-loop guard: cap note length so one full N-step cycle fits inside the loop (every step 2..8 sounds at 1/2 and 1/4).
  const cycleSteps = Math.max(1, Math.round(Number(opts.steps) || 1));
  const noteSamples = Math.max(1, Math.min(divisionSamples, Math.floor(size / cycleSteps)));
  const echoSpacing = Math.max(1, Math.round(noteSamples / 2));
  const cascade = Math.max(0, Math.min(100, Number(opts.cascade) || 0)) / 100;
  const shimmer = Math.max(0, Math.min(100, Number(opts.shimmer) || 0)) / 100;
  const timbre = Math.max(0, Math.min(100, Number(opts.timbre) || 0)) / 100;
  const noteCount = Math.max(1, Math.floor(size / noteSamples));
  const arp = new Float32Array(size);
  for (let k = 0; k < noteCount; k++) {
    const freq = arpDegreeFreq(root, pcs, arpSequenceIndex(opts.direction, opts.steps, k));
    // Cascade-independent shimmer sheen: a detuned, 2nd-harmonic-enriched voice on every note (skipped at shimmer 0).
    const sheenAmp = shimmer * ARP_SHIMMER_SHEEN * ARP_NOTE_LEVEL;
    if (sheenAmp > 0) {
      const ws = (2 * Math.PI * freq * Math.pow(2, (ARP_SHIMMER_CENTS * shimmer) / 1200)) / PCM_SR;
      const sheenDur = Math.round(noteSamples * 0.9);
      const sheenAttack = Math.max(1, Math.round(0.002 * PCM_SR));
      for (let i = 0; i < sheenDur; i++) {
        const env = Math.min(1, i / sheenAttack) * Math.exp((-3 * i) / noteSamples);
        arp[(k * noteSamples + i) % size] += sheenAmp * env * (Math.sin(ws * i) + ARP_SHIMMER_PARTIAL * Math.sin(2 * ws * i));
      }
    }
    for (let r = 0; r <= ARP_ECHO_REPEATS; r++) {
      const amp = Math.pow(cascade, r) * ARP_NOTE_LEVEL * (r > 0 ? 1 + shimmer * ARP_SHIMMER_LEVEL : 1);
      if (amp < 1e-4) break;
      // Alternating detune sign (+, -, +) so detuned repeats beat against the root note and each other.
      const detuneSign = r % 2 === 1 ? 1 : -1;
      const f = freq * Math.pow(2, (detuneSign * shimmer * ARP_SHIMMER_CENTS * r) / 1200);
      const start = k * noteSamples + r * echoSpacing;
      const dur = Math.round(noteSamples * 0.9);
      const attack = Math.max(1, Math.round(0.002 * PCM_SR));
      const w = (2 * Math.PI * f) / PCM_SR;
      for (let i = 0; i < dur; i++) {
        const env = Math.min(1, i / attack) * Math.exp((-3 * i) / noteSamples);
        const idx = (start + i) % size;
        const partial = r > 0 ? shimmer * ARP_SHIMMER_PARTIAL * Math.sin(2 * w * i) : 0;
        arp[idx] += amp * env * (Math.sin(w * i) + partial);
      }
    }
    // SOURCE blend: pre-arp base sound on this note step, gated by the note envelope (skipped at timbre 0 or without a base).
    const srcAmp = timbre * ARP_SOURCE_LEVEL;
    if (base && srcAmp > 0) {
      const srcDur = Math.round(noteSamples * 0.9);
      const srcAttack = Math.max(1, Math.round(0.002 * PCM_SR));
      for (let i = 0; i < srcDur; i++) {
        const env = Math.min(1, i / srcAttack) * Math.exp((-3 * i) / noteSamples);
        const idx = (k * noteSamples + i) % size;
        arp[idx] += srcAmp * env * base[idx];
      }
    }
  }
  const wMix = dspMixTaper(opts.mix);
  for (let i = 0; i < size; i++) {
    const d = buf[i];
    // Soft-limit the summed wet signal (bed + boosted arp) so loud/dense sources stay inside +/-1 at full wet.
    buf[i] = d * (1 - wMix) + Math.tanh(d + arp[i] * ARP_WET_GAIN) * wMix;
  }
  return buf;
}

/** In-place parallel crossfade: buf[i] = dry[i] * (1 - w) + buf[i] * w, where w = dspMixTaper(mix). */
export function dspMixBlend(buf, dry, size, mix) {
  const w = dspMixTaper(mix);
  const d = 1 - w;
  for (let i = 0; i < size; i++) buf[i] = dry[i] * d + buf[i] * w;
  return buf;
}


/**
 * 05 FILTER VOCAL WAH (offline): per-64-sample-block RBJ biquad retune driven by computeFilterVocalWah.
 * Mirrors the live Web Audio BiquadFilterNode: lowpass/highpass Q in dB, bandpass Q linear.
 */
export function applyVocalWahPCM(buf, size, cutoffLowHz, cutoffHighHz, baseQ, shaper, mode, bpm, sampleRate = 44100, pipSnap = false) {
    const BLOCK = shaper && shaper.enabled ? 32 : 64;
    const type = mode === 'highpass' || mode === 'bandpass' ? mode : 'lowpass';
    const nyquist = sampleRate / 2 - 1;
    const biquadCoeffs = (kind, fc, q) => {
        const w0 = 2 * Math.PI * Math.min(fc, nyquist) / sampleRate;
        const cosW0 = Math.cos(w0);
        const alpha = Math.sin(w0) / (2 * q);
        let b0, b1, b2;
        if (kind === 'highpass') { b0 = (1 + cosW0) / 2; b1 = -(1 + cosW0); b2 = b0; }
        else if (kind === 'bandpass') { b0 = alpha; b1 = 0; b2 = -alpha; }
        else if (kind === 'peaking') {
            const A = Math.pow(10, q / 40);
            const aP = Math.sin(w0) / (2 * 3.2);
            const a0p = 1 + aP / A;
            return { b0: (1 + aP * A) / a0p, b1: (-2 * cosW0) / a0p, b2: (1 - aP * A) / a0p, a1: (-2 * cosW0) / a0p, a2: (1 - aP / A) / a0p };
        }
        else { b0 = (1 - cosW0) / 2; b1 = 1 - cosW0; b2 = b0; }
        const a0 = 1 + alpha;
        return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: (-2 * cosW0) / a0, a2: (1 - alpha) / a0 };
    };
    // Fixed tanh saturator (mirrors the live static WaveShaper curve); input clamped to the curve domain.
    const WAH_SAT_K = 3;
    const satCurve = (v) => Math.tanh(WAH_SAT_K * Math.max(-1, Math.min(1, v))) / Math.tanh(WAH_SAT_K);
    // 14 ms one-pole slew: smooths per-block parameter targets so step retriggers glide without ringing.
    const slewAlpha = (n) => 1 - Math.exp(-n / (0.014 * sampleRate));
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    let f1 = 0, f2 = 0, g1 = 0, g2 = 0;
    let sm = null;
    for (let start = 0; start < size; start += BLOCK) {
        const end = Math.min(size, start + BLOCK);
        const wah = computeFilterVocalWah(cutoffLowHz, cutoffHighHz, baseQ, shaper, start / sampleRate, bpm, { pipSnap: Boolean(pipSnap) });
        if (!sm) sm = { f: wah.targetFreqHz, q: wah.effectiveQ, ff: wah.formantFreqHz, fg: wah.formantGainDb, h: wah.harmonicDrive };
        const a = slewAlpha(end - start);
        sm.f += a * (wah.targetFreqHz - sm.f);
        sm.q += a * (wah.effectiveQ - sm.q);
        sm.ff += a * (wah.formantFreqHz - sm.ff);
        sm.fg += a * (wah.formantGainDb - sm.fg);
        sm.h += a * (wah.harmonicDrive - sm.h);
        const qMain = type === 'bandpass' ? Math.max(1e-4, sm.q) : Math.pow(10, sm.q / 20);
        const c = biquadCoeffs(type, sm.f, qMain);
        // 0 dB peaking is an exact identity, so the formant stage always runs and stays continuous.
        const fCoeffs = biquadCoeffs('peaking', sm.ff, sm.fg);
        const drive = WAH_DRIVE_GAIN(sm.h);
        const wetMix = sm.h;
        const dryMix = 1 - sm.h;
        for (let i = start; i < end; i++) {
            const x0 = buf[i];
            const x = dryMix * x0 + wetMix * (satCurve(x0 * drive) / drive);
            const y = c.b0 * x + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
            x2 = x1; x1 = x; y2 = y1; y1 = Number.isFinite(y) ? y : 0;
            const fy = fCoeffs.b0 * y1 + fCoeffs.b1 * f1 + fCoeffs.b2 * f2 - fCoeffs.a1 * g1 - fCoeffs.a2 * g2;
            f2 = f1; f1 = y1; g2 = g1; g1 = Number.isFinite(fy) ? fy : 0;
            buf[i] = g1;
        }
    }
}

// Pristine per-render DSP state. Every track render deep-clones this so no smoothed parameter
// (20 ms slews, filter / pan / width state) can leak between tracks or between regenerations.
const DSP_STATE_TEMPLATE = Object.freeze({
    pitchDepth: 0.5,
    filtCutoff: 200,
    filtDepth: 1.0,
    panDepth: 1.0,
    panOffset: 0.0,
    stereoWidth: 1.0,
    monoBass: 140,
    slewAttack: 100,
    slewDecay: 500
});

// 10 DELAY is LIVE-ONLY (Option 2, zero-latency fader drags). The live channel strip's DelayNode is the sole
// echo source; the offline PCM does NOT process delay, so WAV export is dry (WYSIWYG intentionally broken).
const OFFLINE_DELAY_BYPASS = true;
// 10 DELAY metric divisions (beats). Live delayTime = beats * 60 / BPM, clamped to the DelayNode maxDelayTime (2 s).
const DELAY_BEAT_MAP = Object.freeze({ '1/16': 0.25, '1/8': 0.5, '1/8D': 0.75, '1/4': 1.0, '1/2': 2.0 });
const DELAY_MAX_SECONDS = 2.0;
const TRACK_FLAG_MODULES = ['pitch', 'velocity', 'filter', 'density', 'overdrive', 'eq', 'delay', 'reverb', 'pan', 'arpeggiator'];

/**
 * Unified Track Module Flag Resolver. Single source of truth for every on/off decision so that
 * Master Bypass (RAW) and manually switching every module off resolve to the same flags (B == C).
 * effective flag = !isBypassed && Boolean(track.mappingModules[mod].enabled)
 */
export function resolveTrackFlags(track, globalConfig) {
    const isBypassed = !!globalConfig && globalConfig.rackBypassed === true;
    const mm = (track && track.mappingModules) || {};
    const flags = { isBypassed };
    for (const mod of TRACK_FLAG_MODULES) {
        flags[mod] = !isBypassed && Boolean(mm[mod] && mm[mod].enabled);
    }

    // mapVelocity is part of the bypass set: identity gain 1.0 when off or bypassed
    flags.mapVelocity = flags.velocity;
    return flags;
}

/**
 * True when every Zone C2 module on the track is idle (pitch counts as live only with enabled and mix > 0).
 * Independent of rackBypassed: used so C1 Tilt holds across the [ RAW ] / [ FX ACTIVE ] toggle.
 */
export function isC2IdleTrack(track) {
    const mm = (track && track.mappingModules) || {};
    const pitchLive = Boolean(mm.pitch && mm.pitch.enabled) && dspMixWet(mm.pitch?.mix) > 0;
    return !pitchLive && !TRACK_FLAG_MODULES.some((k) => k !== 'pitch' && Boolean(mm[k] && mm[k].enabled));
}

/**
 * 04 REVERB live parameters for ONE track. Single mapping shared by the per-voice insert (updateLiveTrackReverb)
 * and the selected-track bus. enabled honours RAW via resolveTrackFlags; the shaper target is the global UI selector.
 */
export function resolveTrackReverbParams(track, globalConfig) {
    const r = (track && track.mappingModules && track.mappingModules.reverb) || {};
    return {
        enabled: resolveTrackFlags(track, globalConfig).reverb,
        mix: Number(r.mix ?? 30),
        decay: Number(r.decay ?? 2.0),
        damping: Number(r.damping ?? 6000),
        preDelay: Number(r.preDelay ?? 0),
        size: Number(r.size ?? 35),
        diffusion: Number(r.diffusion ?? 50),
        lowCut: Number(r.lowCut ?? 150),
        highDamp: Number(r.highDamp ?? r.damping ?? 12000),
        mode: r.mode || 'freeverb',
        preset: r.preset || 'station',
        shaper: r.soundShaper || null,
        shaperTarget: globalConfig?.reverbShaperTarget,
    };
}

const PCM_SR = 44100;
export const DELAY_FB_CEILING = 0.88;

// 06 OVERDRIVE live saturation bank resolution (circuit data comes from the canonical OVERDRIVE_MODES via resolveOverdriveMode): GRIT PULSE picks the nearest of OD_CURVE_STEPS+1 pre-computed curves.
const OD_CURVE_STEPS = 16;

/**
 * Kinetic gate parity (live `gateNode` VCA): 8th-note rhythmic envelope, 50% duty cycle,
 * 4 ms linear anti-click slew, floor 0.3 / ceiling 1.0. Applied to the mono PCM before panning.
 */
export function applyKineticGatePCM(buf, size, bpm, floor = 0.3, ceiling = 1.0) {
    const b = Number(bpm) > 0 ? Number(bpm) : 120;
    const period = Math.max(2, Math.round((30 / b) * PCM_SR)); // one 8th note
    const half = period / 2;
    const step = (ceiling - floor) / Math.max(1, 0.004 * PCM_SR);
    let g = ceiling;
    for (let i = 0; i < size; i++) {
        const target = (i % period) < half ? ceiling : floor;
        if (g < target) g = Math.min(target, g + step);
        else if (g > target) g = Math.max(target, g - step);
        buf[i] *= g;
    }
}

/**
 * Sound Shaper offline gate (RATCHET PULSE): the kinetic gate with depth / duty cycle swept per 32-sample sub-block.
 * Mirrors the live `_applyModuleShaperLive` density branch. Only called when density.soundShaper is enabled.
 */
export function applyShapedKineticGatePCM(buf, size, bpm, shaper, baseDepth, baseGate, floor = 0.3, ceiling = 1.0) {
    const b = Number(bpm) > 0 ? Number(bpm) : 120;
    const period = Math.max(2, Math.round((30 / b) * PCM_SR));
    const step = (ceiling - floor) / Math.max(1, 0.004 * PCM_SR);
    const BLOCK = 32;
    let g = ceiling;
    for (let start = 0; start < size; start += BLOCK) {
        const end = Math.min(size, start + BLOCK);
        const r = computeDensityRatchetPulse(baseDepth, baseGate, shaper, start / PCM_SR, b);
        // RATCHET closed-gate level (0.05 at full depth). Not clamped to the param floor so offline matches live.
        const blockFloor = ratchetClosedGain(r.targetDepth);
        for (let i = start; i < end; i++) {
            const target = (i % period) < period / 2 * (r.targetGate * 2) ? ceiling : blockFloor;
            if (g < target) g = Math.min(target, g + step);
            else if (g > target) g = Math.max(target, g - step);
            buf[i] *= g * r.makeupGain;
        }
    }
}

/**
 * Sound Shaper offline pitch (VOCAL GLIDE): variable-rate linear resampler with the detune excursion swept per
 * 32-sample sub-block. Read head advances by 2^(cents/1200) so offline WAV pitch matches the live sourceNode.detune.
 * Output is wrapped modulo the loop length so the loop seam stays continuous.
 */
export function applyShapedPitchPCM(buf, size, bpm, shaper, baseDepth, baseGlide, glideMode = 'glide') {
    const b = Number(bpm) > 0 ? Number(bpm) : 120;
    const src = new Float32Array(buf.subarray(0, size));
    const BLOCK = 32;
    let readPos = 0;
    for (let start = 0; start < size; start += BLOCK) {
        const end = Math.min(size, start + BLOCK);
        const r = computePitchVocalGlide(baseDepth, baseGlide, shaper, start / PCM_SR, b, glideMode, size / PCM_SR);
        const rate = Math.pow(2, r.detuneCents / 1200);
        for (let i = start; i < end; i++) {
            const p0 = Math.floor(readPos);
            const frac = readPos - p0;
            const i0 = ((p0 % size) + size) % size;
            const i1 = (i0 + 1) % size;
            buf[i] = src[i0] * (1 - frac) + src[i1] * frac;
            readPos += rate;
        }
    }
}

/**
 * Dynamics parity (live `dynComp`): dual-topology linked-stereo processor calibrated to AstroSonic's
 * `-12.04 dBFS` (`0.25`) peak ceiling. Supports **compressor** (4:1 gain reduction above threshold)
 * and **expander** (transient gating below threshold).
 * @param {Float32Array} bufL - Left channel PCM
 * @param {Float32Array} bufR - Right channel PCM
 * @param {number} size - Buffer length
 * @param {object} params - {mode: 'expander'|'compressor', floor: 0..100, depth: 0..100, drive: 0..100, smooth: ms}
 */
export function applyDynCompPCM(bufL, bufR, size, params = {}) {
    const mode = params.mode === 'compressor' ? 'compressor' : 'expander';
    const floor = Math.max(0, Math.min(100, Number(params.floor ?? 0)));
    const depth = Math.max(0, Math.min(100, Number(params.depth ?? 100)));
    const drive = Math.max(0, Math.min(100, Number(params.drive ?? 0)));
    const smooth = Math.max(0, Number(params.smooth ?? 10));

    // Calibrate threshold relative to -12 dBFS (0.25 peak): depth sweeps from -12 dB down to -36 dB
    const CEILING_DB = -12.04; // 20*log10(0.25)
    const thresholdDb = -12 - (depth / 100) * 24; // compressor: depth=100 -> -36 dB, depth=0 -> -12 dB
    // Expander: threshold sweeps UPWARD from -45 dBFS (transparent) to -10 dBFS, into the sustain body and peaks
    const depthNorm = depth / 100;
    const expThresholdDb = -45 + depthNorm * 35;

    // Envelope time constants from smooth (ms), clamped to 1..500 ms
    const timeMs = Math.max(1, Math.min(500, smooth || 1));
    const atkMs = Math.max(1, timeMs * 0.5);
    const relMs = Math.max(1, Math.min(500, timeMs * 5));
    const atk = Math.exp(-1 / (atkMs / 1000 * PCM_SR));
    const rel = Math.exp(-1 / (relMs / 1000 * PCM_SR));

    // Expander floor: 0% -> deep -36 dB gate, 100% -> unity (0 dB)
    const floorDb = -36 + (floor / 100) * 36;
    // Compressor makeup: 0..+12 dB scaled by drive
    const makeupDb = (drive / 100) * 12;

    let env = 0;

    for (let i = 0; i < size; i++) {
        const level = Math.max(Math.abs(bufL[i]), Math.abs(bufR ? bufR[i] : 0));
        // Expander tracks peaks instantly so transient tops are never attenuated by envelope attack lag
        if (level > env) env = mode === 'expander' ? level : atk * env + (1 - atk) * level;
        else env = rel * env + (1 - rel) * level;
        const envDb = 20 * Math.log10(Math.max(env, 1e-9));

        let gain = 1.0;

        if (mode === 'compressor') {
            // 6:1 gain reduction above threshold (works at drive=0), plus drive-scaled makeup
            const over = envDb - thresholdDb;
            const gr = over > 0 ? -over * (1 - 1 / 6) : 0;
            gain = Math.pow(10, (gr + makeupDb * (over > 0 ? 1 : 0)) / 20);
        } else {
            // Expander: below threshold, ratio 1:1 -> 4:1 scaled by depth; attenuation bounded by floor (0..-36 dB)
            const under = expThresholdDb - envDb;
            if (under > 0) {
                const ratio = 1 + depthNorm * 3;
                const gainDb = Math.max(floorDb, -under * (ratio - 1));
                gain = Math.pow(10, gainDb / 20);
            }
            // Drive adds transient boost (+0..+50%); drive=0 leaves the gate untouched
            gain *= 1.0 + (drive / 100) * 0.5;
        }

        // Clamp to [0, 2] safety rail
        gain = Math.max(0, Math.min(2, gain));
        bufL[i] *= gain;
        if (bufR) bufR[i] *= gain;
    }
}

let activeSynthEngine = null;
/** Most recently constructed SynthEngine (used by the Reverb Lab for live in-situ auditioning). */
export function getActiveSynthEngine() {
    return activeSynthEngine;
}

export class SynthEngine {
    constructor() {
        activeSynthEngine = this;
        this.audioCtx = null;
        this.sourceNode = null;
        this.isPlaying = false;
        this.playStartTime = 0;
        
        this.currentBpm = 120;
        this.totalBars = 1;
        this.barDuration = 2.0;
        this.phraseDurationSec = 2.0; // total loop seconds (synced from computeMetricBar by useSynthEngine)
        this._scrubbing = false;
        this._scrubFadeAt = 0;
        this._pendingSeekSec = 0;
        this.audioDataSize = 88200;
        
        this.audioData = new Float32Array(this.audioDataSize);
        this.audioDataL = new Float32Array(this.audioDataSize);
        this.audioDataR = new Float32Array(this.audioDataSize);
        this.telemetryData = new Float32Array(this.audioDataSize);
        this.currentDataType = 'sdo-quiet';

        this.masterVolVal = 0.8;
        this.masterGainNode = null;
        this._analyser = null;
        this.masterBus = null;
        this._masterBusRawBypass = false;
        this._pendingMasterBusParams = null;
        this.limiterMode = DEFAULT_LIMITER_MODE;
        this.activeAudioBuffer = null;

        this.eqNodes = [];
        this.enableEQ = true;

        this.reverbState = {
            enable: true,
            mode: 'freeverb',
            decaySec: 2.0,
            dampHz: 6000.0,
            wetRatio: 0.3,
            irPreDelay: 0,
            irEngine: null
        };

        this.dspState = JSON.parse(JSON.stringify(DSP_STATE_TEMPLATE));

        /* === [MODULE: POLYPHONIC TRACK VOICES] START === */
        // trackId -> channel strip (insert nodes + per-track buffer + active source)
        this.trackVoices = new Map();
        // Summing bus for all track strips. Created in initAudioContext() because the
        // AudioContext is lazily constructed (autoplay policy) and does not exist yet here.
        this.masterSumNode = null;
        // Last track list handed to generateCosmicData()/start()
        this.activeTracks = [];
        // trackId -> persistent offline render state (PCM scratch arrays, smoothed DSP state)
        this._renderStates = new Map();
        // Cached summed multi-track waveform for the visualizer MIX source
        this._compositeAudioData = null;
        this._compositeDirty = true;
        // Bumped whenever any track PCM is rewritten (buffers may be overwritten in place); lets the visualizer cache peaks
        this.waveformVersion = 0;
        // Preset transition gate (transitionPreset): true while the master fades out / back in
        this._presetTransitioning = false;
        // True while the visualizer should paint the analytical preview instead of stale PCM
        this._presetPreviewActive = false;
        /* === [MODULE: POLYPHONIC TRACK VOICES] END === */
    }

    initAudioContext() {
        if (!this.audioCtx) {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            this.audioCtx = new AudioContextClass({ sampleRate: 44100 });
            this.eqNodes = createEQNodes(this.audioCtx);

            this.masterGainNode = this.audioCtx.createGain();

            /* === [MODULE: MASTER BUS CONSOLE] START === */
            // Master EQ -> Master VCA Comp -> Master Spatial [WIDTH + MONO] -> Master Limiter [PUSH + CEIL + CLN/WRM/BRK].
            // Built BEFORE the summing bus so its input exists when the mix is routed in.
            // Zone C2 [ RAW ] bypasses the insert rack only: C3 MasterBusEngine stays active in RAW and FX (dry 0 / wet 1).
            this.masterBus = new MasterBusEngine(this.audioCtx);
            if (this._pendingMasterBusParams) this.masterBus.setParams(this._pendingMasterBusParams);
            this.masterBusDryNode = this.audioCtx.createGain();
            this.masterBusDryNode.gain.value = 0;
            this.masterBusWetNode = this.audioCtx.createGain();
            this.masterBusWetNode.gain.value = 1;
            this.masterBus.connect(this.masterBusWetNode);
            this.masterBusWetNode.connect(this.masterGainNode);
            this.masterBusDryNode.connect(this.masterGainNode);
            /* === [MODULE: MASTER BUS CONSOLE] END === */

            // Legacy eqNodes chain is retired from the live path (EQ lives in MasterBusEngine): no direct link to masterGainNode.

            /* === [MODULE: LIVE TRACK REVERB INSERT] START === */
            // Source -> reverbInput -> (dry | convolver -> wet) -> reverbOutput -> EQ/Master
            this.reverbInputNode = this.audioCtx.createGain();
            this.reverbOutputNode = this.audioCtx.createGain();
            this.dryGainNode = this.audioCtx.createGain();
            this.wetGainNode = this.audioCtx.createGain();
            this.reverbNode = this.audioCtx.createConvolver();
            this.dryGainNode.gain.value = 1;
            this.wetGainNode.gain.value = 0;

            this.reverbInputNode.connect(this.dryGainNode);
            this.dryGainNode.connect(this.reverbOutputNode);
            this.reverbInputNode.connect(this.reverbNode);
            // Live DAMP filter (20 kHz = transparent default) between the convolver and the wet gain.
            this.liveReverbDampFilter = this.audioCtx.createBiquadFilter();
            this.liveReverbDampFilter.type = 'lowpass';
            this.liveReverbDampFilter.frequency.value = 20000;
            this.liveReverbDampFilter.Q.value = 0.707;
            this.reverbNode.connect(this.liveReverbDampFilter);
            this.liveReverbDampFilter.connect(this.wetGainNode);
            this.wetGainNode.connect(this.reverbOutputNode);

            // Reverb insert output is not routed to the master path (per-track strips own reverb; no parallel dry leak).
            this._reverbIRKey = null;
            if (this._pendingReverbParams) {
                this.updateLiveReverb(this._pendingReverbParams);
            }
            /* === [MODULE: LIVE TRACK REVERB INSERT] END === */

            /* === [MODULE: TRACK SUMMING BUS] START === */
            // All track channel strips sum here, then feed the Column 3 master chain
            // (EQ -> masterGain -> analyser -> destination). Reverb is a per-track strip stage,
            // so the summing bus intentionally bypasses the legacy global reverb insert.
            this.masterSumNode = this.audioCtx.createGain();
            this.masterSumNode.gain.value = 1.0;
            // Summed mix feeds BOTH the Master Bus (FX path) and the dry relay (RAW path).
            // The legacy eqNodes chain is retired from the live master path: EQ lives in MasterBusEngine.
            this.masterSumNode.connect(this.masterBus.input);
            this.masterSumNode.connect(this.masterBusDryNode);
            /* === [MODULE: TRACK SUMMING BUS] END === */

            /* === [MODULE: ANALYSER ROUTING] START === */
            this._analyser = this.audioCtx.createAnalyser();
            this._analyser.fftSize = 2048;
            this._analyser.smoothingTimeConstant = 0.5;

            // Route Signal Chain: Master Gain -> Analyser -> Monitor Pad -> Speakers (limiting lives in MasterBusEngine)
            this.masterGainNode.connect(this._analyser);
            // Monitor pad: fixed 0.85 attenuation AFTER limiter + analyser (headphone/speaker safety only)
            this.monitorPadNode = this.audioCtx.createGain();
            this.monitorPadNode.gain.value = 0.85;
            this._analyser.connect(this.monitorPadNode);
            this.monitorPadNode.connect(this.audioCtx.destination);
            this.masterGainNode.gain.value = this.masterVolVal;
            /* === [MODULE: ANALYSER ROUTING] END === */
        }
        if (this.audioCtx.state === 'suspended') {
            this.audioCtx.resume();
        }
    }

    /**
     * Builds a stereo algorithmic impulse response (decaying noise + progressive low-pass damping).
     */
    /**
     * SPACE BLOOM envelope for the offline 04 REVERB wet send (one gain per sample, [floor..1]).
     * Pure per-sample function of (time, bpm, shaper); returns null when the shaper is off (static anchor).
     */
    _reverbBloomEnvelope(st, config, n) {
        const shaper = st?.reverbState?.shaper;
        if (!shaper || !shaper.enabled) return null;
        if (resolveReverbShaperTarget(st.reverbState.shaperTarget) !== 'wet') return null;
        const sr = 44100;
        const bpm = Number(st.reverbState.bpm) || 120;
        const env = new Float32Array(n);
        for (let i = 0; i < n; i++) env[i] = reverbWetGain(shaper, i / sr, bpm);
        return env;
    }

    /**
     * SIZE / DAMP shaper morph for the offline render: per-sample excursion (0..1) toward the shaped extreme.
     * Returns null unless the shaper is on and the target is `size` or `damping`.
     */
    _reverbMorph(st, n) {
        const shaper = st?.reverbState?.shaper;
        const target = resolveReverbShaperTarget(st?.reverbState?.shaperTarget);
        if (!shaper || !shaper.enabled || target === 'wet') return null;
        const sr = 44100;
        const bpm = Number(st.reverbState.bpm) || 120;
        const env = new Float32Array(n);
        for (let i = 0; i < n; i++) env[i] = reverbShaperExcursion(shaper, i / sr, bpm);
        if (target === 'size') return { env, size: 100 };
        if (target === 'diffusion') return { env, diffusion: 100 };
        return { env, highDampHz: 18000 };
    }

    _buildReverbIR(decaySec, dampHz, preDelayMs, mode = 'room', size = 35, lowCutHz = 150, diffusion = 50) {
        const sr = this.audioCtx.sampleRate;
        const ir = buildReverbCircuitIR({ mode, decaySec, highDampHz: dampHz, preDelayMs, lowCutHz, size, diffusion, sampleRate: sr });
        const buffer = this.audioCtx.createBuffer(2, ir.length, sr);
        buffer.getChannelData(0).set(ir.getChannelData(0));
        buffer.getChannelData(1).set(ir.getChannelData(1));
        return buffer;
    }

    /**
     * Live update of the reverb insert. params: { enabled, mix (0-100), decay (s), damping (Hz), preDelay (ms) }
     * Safe to call before the AudioContext exists (params are applied on init).
     */
    updateLiveReverb(params) {
        this._pendingReverbParams = params;
        if (params) {
            this.reverbState.enable = Boolean(params.enabled);
            this.reverbState.mode = resolveReverbMode(params.mode);
            this.reverbState.preset = this.reverbState.mode;
            this.reverbState.decaySec = Math.max(REVERB_DECAY_MIN_S, Math.min(REVERB_DECAY_MAX_S, Number(params.decay) || 2));
            const dampRawState = Number(params.damping);
            this.reverbState.dampHz = dampRawState > 100 ? dampRawState : 6000;
            this.reverbState.wetRatio = Math.max(0, Math.min(100, Number(params.mix) || 0)) / 100;
            this.reverbState.irPreDelay = Math.max(0, Number(params.preDelay) || 0);
            this.reverbState.size = Number.isFinite(Number(params.size)) ? Number(params.size) : 35;
            this.reverbState.lowCut = Number.isFinite(Number(params.lowCut)) ? Number(params.lowCut) : 150;
            this.reverbState.diffusion = Number.isFinite(Number(params.diffusion)) ? Number(params.diffusion) : 50;
            this.reverbState.highDamp = Number.isFinite(Number(params.highDamp)) ? Number(params.highDamp) : 12000;
            this.reverbState.shaper = params.shaper || null;
            this.reverbState.shaperTarget = resolveReverbShaperTarget(params.shaperTarget);
        }
        if (!this.audioCtx || !this.wetGainNode || !params) return;
        const now = this.audioCtx.currentTime;
        const mixNorm = Math.max(0, Math.min(100, Number(params.mix) || 0)) / 100;

        if (!params.enabled) {
            clearTimeout(this._reverbIRTimer);
            this._reverbIRTimer = null;
            this.dryGainNode.gain.cancelScheduledValues(now);
            this.wetGainNode.gain.cancelScheduledValues(now);
            this.dryGainNode.gain.setTargetAtTime(1, now, 0.008);
            this.wetGainNode.gain.setTargetAtTime(0, now, 0.008);
            return;
        }

        const decay = Math.max(REVERB_DECAY_MIN_S, Math.min(REVERB_DECAY_MAX_S, Number(params.decay) || 2));
        const dampRaw = Number(params.damping);
        const damp = dampRaw > 100 ? dampRaw : 6000;
        const pre = Math.max(0, Number(params.preDelay) || 0);
        const mode = this.reverbState.mode;
        const size = this.reverbState.size;
        const lowCut = this.reverbState.lowCut;
        const diffusion = this.reverbState.diffusion;
        const key = `${mode}|${decay.toFixed(2)}|${Math.round(damp)}|${pre}|${size}|${lowCut}|${diffusion}`;
        // Perceptual DRY/WET curve (0 at 0%, pow(mix, 1.35) above); glides via setTargetAtTime, no buffer rebuild.
        const wetLaw = mixNorm > 0 ? Math.pow(mixNorm, 1.35) : 0;
        const wetParam = this.wetGainNode.gain;
        const dryParam = this.dryGainNode.gain;
        if (wetParam.cancelAndHoldAtTime) wetParam.cancelAndHoldAtTime(now); else wetParam.cancelScheduledValues(now);
        if (dryParam.cancelAndHoldAtTime) dryParam.cancelAndHoldAtTime(now); else dryParam.cancelScheduledValues(now);
        wetParam.setTargetAtTime(wetLaw, now, 0.015);
        dryParam.setTargetAtTime(1 - wetLaw, now, 0.015);
        // IR-shaping edits trail by 80 ms so a slider drag swaps the convolver buffer once per settle.
        if (key !== this._reverbIRKey) {
            this._reverbIRKey = key;
            clearTimeout(this._reverbIRTimer);
            this._reverbIRTimer = setTimeout(() => {
                this._reverbIRTimer = null;
                const ir = this._buildReverbIR(decay, damp, pre, mode, size, lowCut, diffusion);
                this.reverbNode.buffer = ir;
            }, 80);
        }
    }

    /**
     * Per-track 04 REVERB insert. Enable state, dry/wet law, damping and the Sound Shaper come from THIS voice's
     * own mappingModules.reverb (resolveTrackReverbParams). The selected track never overrides other voices.
     */
    _applyVoiceReverb(voice, p) {
        if (!voice) return;
        const enabled = Boolean(p && p.enabled);
        const mixNorm = Math.max(0, Math.min(100, Number(p && p.mix) || 0)) / 100;
        if (!voice.reverbLive) voice.reverbLive = { enabled: false, wetLaw: 0, irKey: null, irTimer: null };
        const live = voice.reverbLive;
        live.enabled = enabled;
        voice.reverbEnabled = enabled;
        live.wetLaw = enabled && mixNorm > 0 ? Math.pow(mixNorm, 1.35) : 0;
        live.highDamp = Number.isFinite(Number(p && p.highDamp)) ? Number(p.highDamp) : 12000;
        live.shaper = (p && p.shaper) || null;
        live.shaperTarget = resolveReverbShaperTarget(p && p.shaperTarget);
        this._gateVoiceReverbMod(voice);
        if (!this.audioCtx || !voice.reverbGain || !voice.reverbConvolver) return;
        if (!enabled) {
            clearTimeout(live.irTimer);
            live.irTimer = null;
            live.irKey = null;
            const tOff = this.audioCtx.currentTime;
            voice.reverbGain.gain.cancelScheduledValues(tOff);
            voice.reverbGain.gain.setValueAtTime(0, tOff);
            return;
        }
        this._rampVoiceReverbSend(voice);
        const decay = Math.max(REVERB_DECAY_MIN_S, Math.min(REVERB_DECAY_MAX_S, Number(p.decay) || 2));
        const damp = Number(p.damping) > 100 ? Number(p.damping) : 6000;
        const pre = Math.max(0, Number(p.preDelay) || 0);
        const mode = resolveReverbMode(p.mode);
        const size = Number.isFinite(Number(p.size)) ? Number(p.size) : 35;
        const lowCut = Number.isFinite(Number(p.lowCut)) ? Number(p.lowCut) : 150;
        const diffusion = Number.isFinite(Number(p.diffusion)) ? Number(p.diffusion) : 50;
        const key = `${mode}|${decay.toFixed(2)}|${Math.round(damp)}|${pre}|${size}|${lowCut}|${diffusion}`;
        if (key === live.irKey && voice.reverbConvolver.buffer) return;
        live.irKey = key;
        clearTimeout(live.irTimer);
        live.irTimer = null;
        const buildIR = () => this._buildReverbIR(decay, damp, pre, mode, size, lowCut, diffusion);
        if (!voice.reverbConvolver.buffer) {
            voice.reverbConvolver.buffer = buildIR();
            return;
        }
        // IR-shaping edits trail by 80 ms so a slider drag swaps this voice's convolver buffer once per settle.
        live.irTimer = setTimeout(() => {
            live.irTimer = null;
            voice.reverbConvolver.buffer = buildIR();
        }, 80);
    }

    /** Ramps ONE voice's 04 REVERB send to its own wet law (0 while that track's reverb is disabled). */
    _rampVoiceReverbSend(voice) {
        const live = voice.reverbLive;
        if (!this.audioCtx || !voice.reverbGain || !live) return;
        const now = this.audioCtx.currentTime;
        const revParam = voice.reverbGain.gain;
        if (revParam.cancelAndHoldAtTime) revParam.cancelAndHoldAtTime(now); else revParam.cancelScheduledValues(now);
        revParam.setTargetAtTime(live.enabled ? live.wetLaw : 0, now, 0.015);
    }

    /** True while this voice's 04 REVERB send can carry signal (enabled and a non-zero wet law). */
    _isVoiceReverbOpen(voice) {
        const live = voice && voice.reverbLive;
        return Boolean(live && live.enabled && live.wetLaw > 0);
    }

    /** Writes ONE reverb-wet attenuverter. A closed send (disabled or 0% mix) hard-zeroes the CV so no modulation reaches it. */
    _writeReverbModGain(voice, att, target, now, tau) {
        const value = this._isVoiceReverbOpen(voice) ? target : 0;
        att.gain.cancelScheduledValues(now);
        if (tau === null) att.gain.setValueAtTime(value, now);
        else att.gain.setTargetAtTime(value, now, tau);
    }

    /** Re-gates every stored reverb-wet modulation depth on ONE voice against its current send state. */
    _gateVoiceReverbMod(voice) {
        const mod = voice && voice.modNodes;
        if (!mod || !mod.reverbDepth || !this.audioCtx) return;
        const now = this.audioCtx.currentTime;
        Object.entries(mod.reverbDepth).forEach(([sourceId, byDest]) => {
            Object.entries(byDest).forEach(([destKey, depthEff]) => {
                const att = mod.bySource?.[sourceId]?.[destKey];
                if (att) this._writeReverbModGain(voice, att, depthEff, now, 0.015);
            });
        });
    }

    /** Live 04 REVERB update for ONE track (enable / mix / IR / shaper). Other voices are never touched. */
    updateLiveTrackReverb(trackId, track, globalConfig = null) {
        if (globalConfig) this._lastGlobalConfig = globalConfig;
        const voice = this.trackVoices.get(trackId);
        if (!voice || !track) return;
        this._applyVoiceReverb(voice, resolveTrackReverbParams(track, globalConfig || this._lastGlobalConfig || {}));
    }

    /**
     * DEV-only passive speaker tap. Connects an AnalyserNode (fftSize 2048) to the final master output node
     * (masterGainNode, before the monitor pad and ctx.destination) and samples it for durationMs.
     * The analyser has no outgoing connection, so the audible path is unchanged.
     * Returns { rms, peak, crestDb, dominantFreqHz, spectralCentroidHz, frames }.
     */
    async captureLiveOutput(durationMs = 300) {
        if (!import.meta.env.DEV) return null;
        this.initAudioContext();
        if (!this.masterGainNode || !this.audioCtx) return null;
        const ctx = this.audioCtx;
        if (ctx.state === 'suspended') await ctx.resume();
        const tap = ctx.createAnalyser();
        tap.fftSize = 2048;
        const tdBuf = new Float32Array(tap.fftSize);
        const fdBuf = new Float32Array(tap.frequencyBinCount);
        const powerAcc = new Float64Array(tap.frequencyBinCount);
        this.masterGainNode.connect(tap);
        let sumSq = 0;
        let sampleCount = 0;
        let peak = 0;
        let frames = 0;
        const start = (typeof performance !== 'undefined' ? performance.now() : Date.now());
        const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
        const sampleOnce = () => {
            tap.getFloatTimeDomainData(tdBuf);
            for (let i = 0; i < tdBuf.length; i++) {
                const v = tdBuf[i];
                sumSq += v * v;
                const a = Math.abs(v);
                if (a > peak) peak = a;
            }
            sampleCount += tdBuf.length;
            tap.getFloatFrequencyData(fdBuf);
            for (let k = 0; k < fdBuf.length; k++) powerAcc[k] += Math.pow(10, fdBuf[k] / 10);
            frames++;
        };
        // setInterval (not rAF) so headless Chromium keeps sampling while the page is unfocused.
        await new Promise((resolve) => {
            const timer = setInterval(() => {
                sampleOnce();
                if (now() - start >= durationMs) {
                    clearInterval(timer);
                    resolve();
                }
            }, 16);
        });
        try { this.masterGainNode.disconnect(tap); } catch (e) { /* noop */ }
        const rms = sampleCount ? Math.sqrt(sumSq / sampleCount) : 0;
        let bestBin = 0;
        let powerSum = 0;
        let weightedFreq = 0;
        const binHz = ctx.sampleRate / tap.fftSize;
        for (let k = 1; k < powerAcc.length; k++) {
            const p = powerAcc[k];
            powerSum += p;
            weightedFreq += p * k * binHz;
            if (p > powerAcc[bestBin]) bestBin = k;
        }
        return {
            rms,
            peak,
            crestDb: 20 * Math.log10((peak + 1e-9) / (rms + 1e-9)),
            dominantFreqHz: bestBin * binHz,
            spectralCentroidHz: powerSum > 0 ? weightedFreq / powerSum : 0,
            frames
        };
    }
    /**
     * DEV-only stereo L/R tap on the master bus (ChannelSplitter -> two analysers), sampled in ~30ms windows.
     * Returns { windows: [{ l, r, zcHz }] } for the eossProbe stereo reducer.
     */
    async captureStereoOutput(durationMs = 700) {
        if (!import.meta.env.DEV) return null;
        this.initAudioContext();
        if (!this.masterGainNode || !this.audioCtx) return null;
        const ctx = this.audioCtx;
        if (ctx.state === 'suspended') await ctx.resume();
        const splitter = ctx.createChannelSplitter(2);
        const aL = ctx.createAnalyser();
        const aR = ctx.createAnalyser();
        aL.fftSize = 2048;
        aR.fftSize = 2048;
        const bufL = new Float32Array(aL.fftSize);
        const bufR = new Float32Array(aR.fftSize);
        this.masterGainNode.connect(splitter);
        splitter.connect(aL, 0);
        splitter.connect(aR, 1);
        const windows = [];
        const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
        const start = now();
        await new Promise((resolve) => {
            const timer = setInterval(() => {
                aL.getFloatTimeDomainData(bufL);
                aR.getFloatTimeDomainData(bufR);
                let sL = 0;
                let sR = 0;
                let zc = 0;
                for (let i = 0; i < bufL.length; i++) {
                    sL += bufL[i] * bufL[i];
                    sR += bufR[i] * bufR[i];
                    if (i > 0 && (bufL[i] >= 0) !== (bufL[i - 1] >= 0)) zc++;
                }
                const winSec = bufL.length / ctx.sampleRate;
                windows.push({ l: Math.sqrt(sL / bufL.length), r: Math.sqrt(sR / bufR.length), zcHz: zc / 2 / winSec });
                if (now() - start >= durationMs) {
                    clearInterval(timer);
                    resolve();
                }
            }, 30);
        });
        try { this.masterGainNode.disconnect(splitter); } catch (e) { /* noop */ }
        return { windows };
    }



    /**
     * Auto-initializing Getter for Master Analyser Node
     */
    get analyser() {
        this.initAudioContext();
        return this._analyser;
    }

    /* === [MODULE: VISUALIZER SOURCE ROUTING] START === */

    /**
     * Summed, volume-weighted, mute/solo-aware waveform of every audible track (visualizer MIX source).
     * Cached until a mixer change, buffer regeneration or transport start flags _compositeDirty.
     */
    getCompositeAudioData(tracks = []) {
        if (!this._compositeDirty && this._compositeAudioData) return this._compositeAudioData;

        const list = (Array.isArray(tracks) && tracks.length > 0) ? tracks : (this.activeTracks || []);
        const hasSolo = list.some((t) => this._isTrackSolo(t));
        const audible = list.filter((t) => !this._isTrackMuted(t) && (!hasSolo || this._isTrackSolo(t)));

        const channels = audible.map((t) => {
            const voice = this.trackVoices.get(t.id);
            const data = voice?.buffer?.getChannelData(0) || this._renderStates.get(t.id)?.audioData || null;
            return data ? { data, gain: this._trackVolume(t) } : null;
        }).filter(Boolean);

        if (channels.length === 0) {
            return new Float32Array(1024);
        }

        let maxLen = 0;
        for (const c of channels) if (c.data.length > maxLen) maxLen = c.data.length;

        const composite = new Float32Array(maxLen);
        for (const { data, gain } of channels) {
            for (let i = 0; i < data.length; i++) composite[i] += data[i] * gain;
        }

        // Soft-normalize so the summed waveform never clips visually
        let peak = 0;
        for (let i = 0; i < maxLen; i++) {
            const a = Math.abs(composite[i]);
            if (a > peak) peak = a;
        }
        if (peak > 1.0) {
            const inv = 1.0 / peak;
            for (let i = 0; i < maxLen; i++) composite[i] *= inv;
        }

        this._compositeAudioData = composite;
        this._compositeDirty = false;
        return composite;
    }

    /** Waveform source for the visualizer: summed 'mix' or one isolated 'track'. */
    getWaveformData(source = 'mix', trackId = null, tracks = []) {
        if (source === 'mix') return this.getCompositeAudioData(tracks);
        if (source === 'track') {
            return this.trackVoices.get(trackId)?.buffer?.getChannelData(0) || this.audioData;
        }
        return this.audioData;
    }

    /** Analyser for the visualizer: the track's own tap in 'track' mode, otherwise the master analyser. */
    getAnalyser(source = 'mix', trackId = null) {
        if (source === 'track') {
            const voiceAnalyser = this.trackVoices.get(trackId)?.analyser;
            if (voiceAnalyser) return voiceAnalyser;
        }
        return this.analyser;
    }

    /* === [MODULE: VISUALIZER SOURCE ROUTING] END === */

    /* === [MODULE: TRACK CHANNEL STRIPS] START === */

    _isTrackMuted(track) {
        return Boolean(track.muted ?? track.mixer?.mute);
    }

    _isTrackSolo(track) {
        return Boolean(track.solo ?? track.mixer?.solo);
    }

    _trackVolume(track) {
        const v = Number(track.volume ?? track.mixer?.volume);
        if (Number.isNaN(v)) return 1.0;
        return Math.max(0, Math.min(2, v / 100));
    }

    // Mixer pan is -50..50 in the UI; StereoPannerNode wants -1..1
    _panToNode(val) {
        const p = Number(val);
        return Math.max(-1, Math.min(1, (Number.isNaN(p) ? 0 : p) / 50));
    }

    _setParam(param, value) {
        param.cancelScheduledValues(this.audioCtx.currentTime);
        param.value = value;
    }

    /**
     * Live C1 TILT shelves. Gains come from computeTiltShelfParams via buildTiltCoeffs' source of truth:
     * low shelf = -tiltDb @ 350 Hz, high shelf = +tiltDb @ 1800 Hz. RAW (rackBypassed) forces 0 dB.
     */
    _applyVoiceTilt(voice, track, flags) {
        if (!voice || !voice.tiltLow || !voice.tiltHigh || !this.audioCtx) return;
        // RAW strips C2 modules only: with every C2 module idle the track tilt holds across the RAW toggle.
        const stripTilt = Boolean(flags && flags.isBypassed) && !isC2IdleTrack(track);
        const pct = stripTilt ? 0 : Number(track?.mixer?.tilt ?? 0);
        const { tiltDb } = computeTiltShelfParams(pct);
        const now = this.audioCtx.currentTime;
        voice.tiltLow.gain.setTargetAtTime(-tiltDb, now, 0.02);
        voice.tiltHigh.gain.setTargetAtTime(tiltDb, now, 0.02);
        // Dry wire shelves (RAW relay path) carry the same gains so the RAW toggle keeps the tilted sound.
        if (voice.dryTiltLow && voice.dryTiltHigh) {
            voice.dryTiltLow.gain.setTargetAtTime(-tiltDb, now, 0.02);
            voice.dryTiltHigh.gain.setTargetAtTime(tiltDb, now, 0.02);
        }
    }

    /**
     * Static tanh soft-clip curve for the per-track drive stage (same transfer function and
     * makeup-gain compensation as overdrive-engine.js). driveNorm: 0..1. Returns null = transparent.
     */
    _makeDriveCurve(driveNorm, modeId = 'tube', warmthNorm = 0) {
        const w = Math.max(0, Math.min(1, Number(warmthNorm) || 0));
        if (!(driveNorm > 0.001)) return null;
        const samples = 2048;
        const curve = new Float32Array(samples);
        const mode = resolveOverdriveMode(modeId);
        const trim = OVERDRIVE_INPUT_TRIM[mode.id] || 1.0;
        const gainFactor = (1.0 + (driveNorm * 24.0)) * trim;
        const makeupGain = 1.0 / Math.pow(gainFactor, 0.42);
        for (let i = 0; i < samples; i++) {
            const x = (i * 2) / (samples - 1) - 1;
            // Shared circuit waveshaper (asymmetric clip / FUZZ wavefold + gate), identical to overdrive-engine.js.
            const y = overdriveWaveshape(x * gainFactor, mode);
            curve[i] = (y + warmthEvenOrder(y, w)) * makeupGain;
        }
        return curve;
    }

    /**
     * 06 OVERDRIVE live saturation bank: one curve per circuit (Tweed / Octal / Fuzz; legacy ids alias to Tweed).
     * GRIT PULSE selects the curve for the current drive (driveMin..driveMax) so the wave-shaping changes audibly.
     */
    _overdriveCurveBank(modeId, warmthNorm = 0) {
        const id = resolveOverdriveMode(modeId).id;
        const key = `${id}|${(Number(warmthNorm) || 0).toFixed(3)}`;
        this._odCurveBank = this._odCurveBank || {};
        if (this._odCurveBank[key]) return this._odCurveBank[key];
        const bank = Array.from({ length: OD_CURVE_STEPS + 1 }, (_, k) => this._makeDriveCurve(k / OD_CURVE_STEPS, id, warmthNorm));
        this._odCurveBank[key] = bank;
        return bank;
    }

    /** Swaps the live driveNode curve to the bank entry nearest driveNorm (only on change, to avoid curve churn). */
    _setLiveDriveCurve(voice, modeId, driveNorm) {
        if (!voice || !voice.driveNode) return;
        const warmthNorm = Number(voice.shaperBase?.warmth) || 0;
        const bank = this._overdriveCurveBank(modeId, warmthNorm);
        const modeKey = `${resolveOverdriveMode(modeId).id}|${warmthNorm.toFixed(3)}`;
        const idx = Math.max(0, Math.min(OD_CURVE_STEPS, Math.round(Math.max(0, Math.min(1, Number(driveNorm) || 0)) * OD_CURVE_STEPS)));
        if (voice.driveCurveIdx === idx && voice.driveCurveMode === modeKey) return;
        voice.driveCurveIdx = idx;
        voice.driveCurveMode = modeKey;
        voice.driveNode.curve = idx === 0 ? null : bank[idx];
    }

    /** 06 OVERDRIVE live circuit EQ (mirrors overdrive-engine.js): preHpf -> midFocusEq -> driveNode -> postLpf. Neutral when disabled or DRY/WET = 0. */
    _applyOverdriveVoicing(voice, base = {}, hard = false) {
        if (!voice?.midFocusEq || !voice.preHpf || !voice.postLpf || !this.audioCtx) return;
        const now = this.audioCtx.currentTime;
        const v = resolveOverdriveMode(voice.overdriveMode);
        const on = Boolean(voice.overdriveEnabled) && (voice.overdriveWet ?? 0) > 0.001;
        const sweepHz = Math.max(300, Math.min(2500, Number(base.tone ?? 800) || 800));
        const set = (param, value) => {
            if (!param) return;
            if (typeof param.cancelScheduledValues === 'function') param.cancelScheduledValues(now);
            if (hard || typeof param.setTargetAtTime !== 'function') param.setValueAtTime(value, now);
            else param.setTargetAtTime(value, now, 0.018);
        };
        set(voice.preHpf.frequency, on ? v.preHpfHz : 20);
        set(voice.midFocusEq.frequency, sweepHz);
        set(voice.midFocusEq.gain, on ? v.preBoostDb : 0);
        set(voice.postLpf.frequency, on ? v.cutoffHz : 20000);
        voice.postLpf.Q.value = on && v.postPoles === 2 ? 0.9 : 0.707;
    }

    /** Hard-restores the 06 OVERDRIVE static anchor (unity pre-gain, driveMin curve, static Mid Focus tone). No glide tail. */
    _restoreOverdriveAnchor(voice, base = {}) {
        if (!voice || !this.audioCtx) return;
        const now = this.audioCtx.currentTime;
        const hardSet = (param, value) => {
            if (!param || typeof param.setValueAtTime !== 'function') return;
            if (typeof param.cancelScheduledValues === 'function') param.cancelScheduledValues(now);
            param.setValueAtTime(value, now);
        };
        hardSet(voice.preDriveGain?.gain, 1.0);
        this._applyOverdriveVoicing(voice, base, true);
        if (voice.driveNode) {
            // Module disabled => transparent drive (null). Enabled => static driveMin anchor curve.
            voice.driveNode.curve = voice.overdriveEnabled
                ? this._makeDriveCurve(Number(base.driveMin ?? 0.15), voice.overdriveMode, Number(base.warmth) || 0)
                : null;
        }
        voice.driveCurveIdx = -1;
        voice.driveCurveMode = null;
        voice.overdriveShaperEngaged = false;
    }

    /** Harmonic Warmth live shelf on the strip's low-mid band (240 Hz). Flag-gated: 06 OVERDRIVE off => 0 dB. */
    _applyLiveWarmthShelf(voice, track, flags) {
        if (!voice?.eqLowMid) return;
        const w = flags?.overdrive ? Math.max(0, Math.min(1, Number(track?.mappingModules?.overdrive?.warmth ?? 5) / 100)) : 0;
        voice.warmthShelfDb = warmthShelfDb(w);
        this._setParam(voice.eqLowMid.frequency, WARMTH_SHELF_HZ);
        this._setParam(voice.eqLowMid.gain, voice.warmthShelfDb);
    }

    /** Applies volume / mute / solo state of every strip (solo-aware). */
    _refreshVoiceGains() {
        this._applyVoiceGains();
        // Audibility changed mid-playback: start / stop only the strips whose route or audibility changed.
        if (this.isPlaying && !this._suppressReconcile) this._reconcileSources();
    }

    _applyVoiceGains() {
        // Any volume / mute / solo change invalidates the cached visualizer mix
        this._compositeDirty = true;
        if (!this.audioCtx) return;
        let hasSolo = false;
        for (const v of this.trackVoices.values()) if (v.mixer.solo) hasSolo = true;
        for (const v of this.trackVoices.values()) {
            const audible = !v.mixer.mute && (!hasSolo || v.mixer.solo);
            v.audible = audible;
            this._setParam(v.gainNode.gain, audible ? v.mixer.volume : 0);
            this._routeVoice(v);
        }
    }

    /** Desired route: 'live' (every audible strip: full insert chain + CV) or 'bypass' (silent strip: True Bypass). Selection never changes routing. */
    _desiredRoute(voice) {
        return voice.audible ? 'live' : 'bypass';
    }

    /** Connects or disconnects one node pair; a missing connection is a harmless no-op. */
    _connectNode(from, to, on) {
        if (!from || !to) return;
        try { if (on) from.connect(to); else from.disconnect(to); } catch (e) {}
    }

    /** Entry node for a strip's PCM source: always the live insert chain. */
    _sourceTarget(voice) {
        return voice.inputNode;
    }

    /** Re-wires one strip's master-bus output for its desired route (idempotent). */
    _routeVoice(voice) {
        if (!voice || !voice.gainNode || !this.masterSumNode) return;
        const want = this._desiredRoute(voice);
        if (voice._route === want) return;
        voice._route = want;
        this._connectNode(voice.gainNode, this.masterSumNode, want === 'live');
    }


    /** Starts / stops only the PCM sources whose route or audibility changed; other voices keep looping. */
    _reconcileSources() {
        if (!this.isPlaying || !this.audioCtx || !Number.isFinite(this.playStartTime)) return;
        const startTime = this.audioCtx.currentTime + 0.01;
        const seek = Math.max(0, startTime - this.playStartTime);
        const list = this.activeTracks || [];
        for (const voice of this.trackVoices.values()) {
            const shouldSound = voice._route !== 'bypass' && voice.audible !== false && Boolean(voice.buffer && voice.buffer.duration > 0);
            if (!shouldSound) {
                if (voice.sourceNode) this._stopVoiceSource(voice);
                continue;
            }
            // Respawn only when missing or when the loop still points at a replaced (stale) buffer
            if (!voice.sourceNode || voice.sourceNode.buffer !== voice.buffer) {
                const track = list.find((t) => t.id === voice.trackId);
                this._spawnVoiceSource(voice, track, startTime, seek);
            }
        }
    }

    /** Creates a fresh looping BufferSource for one strip at the given transport seek, using its current route. */
    _spawnVoiceSource(voice, track, startTime, seek) {
        this._stopVoiceSource(voice);
        if (!voice.buffer || !(voice.buffer.duration > 0)) return;
        const dur = voice.buffer.duration;
        // Wrap the offset into the (possibly shorter) new buffer so start() can never throw IndexSizeError
        const safeOffset = ((Number(seek) || 0) % dur + dur) % dur;
        const sourceNode = this.audioCtx.createBufferSource();
        sourceNode.buffer = voice.buffer;
        sourceNode.loop = true;
        if (this._lastGlobalConfig?.rackBypassed === true) {
            if (sourceNode.playbackRate) sourceNode.playbackRate.value = 1.0;
            if (sourceNode.detune) sourceNode.detune.value = 0;
        }
        sourceNode.connect(this._ensurePitchWetGain(voice) || this._sourceTarget(voice));
        try {
            sourceNode.start(startTime, safeOffset);
        } catch (err) {
            // Never let a rejected start() strand the transport: drop the half-built node and keep the rest running
            try { sourceNode.disconnect(); } catch (e) {}
            console.warn('[SynthEngine] source start rejected:', err);
            return;
        }
        voice.sourceNode = sourceNode;
        // Re-arm the parallel unshifted dry voice on the exact same clock so both voices stay sample-locked.
        voice.pitchSyncStartTime = startTime;
        voice.pitchSyncOffset = safeOffset;
        this._applyPitchHarmonizer(voice, voice.pitchWet ?? 1);
        if (voice._route === 'live' && track) this._startVoiceMod(voice, track, startTime, safeOffset);
    }

    /** Re-captures one track's module + Sound Shaper flags onto its live voice (no PCM regen). Used by 06 OVERDRIVE / 08 PAN. */
    syncLiveShaperState(track, globalConfig = null) {
        if (!this.audioCtx || !track) return;
        const voice = this.trackVoices.get(track.id);
        if (!voice) return;
        this._syncVoiceFromTrack(voice, track, globalConfig);
        // Shaper OFF: immediately restore the static overdrive anchor (idempotent; covers the stopped-transport case).
        if (!voice.overdriveShaper && voice.overdriveShaperEngaged) this._restoreOverdriveAnchor(voice, voice.shaperBase || {});
    }

    /** Re-reads the mixer state (volume / pan / mute / solo) of a track onto its strip. */
    _syncVoiceFromTrack(voice, track, globalConfig = null) {
        if (globalConfig) this._lastGlobalConfig = globalConfig;
        const flags = resolveTrackFlags(track, globalConfig || this._lastGlobalConfig || {});
        
        voice.mixer = {
            volume: this._trackVolume(track),
            mute: this._isTrackMuted(track),
            solo: this._isTrackSolo(track)
        };
        // EQ config: mirror the track state onto the strip so boot is never silent / out of sync
        // When EQ is disabled or bypassed (RAW), zero all bands.
        const eqm = track.mappingModules?.eq;
        if (eqm && voice.eqNodes) {
            if (flags.eq) {
                voice.eqGains = {
                    low: Number(eqm.low) || 0, lowMid: Number(eqm.lowMid) || 0, mid: Number(eqm.mid) || 0,
                    highMid: Number(eqm.highMid) || 0, high: Number(eqm.high) || 0
                };
                voice.eqTopology = ['api', 'baxandall', 'pultec'].includes(eqm.topology) ? eqm.topology : 'api';
            } else {
                // RAW / bypassed: zero all bands
                voice.eqGains = { low: 0, lowMid: 0, mid: 0, highMid: 0, high: 0 };
                voice.eqTopology = 'api';
            }
            this._applyVoiceEq(voice);
        }
        // C1 TILT EQ: live shelf gains from mixer.tilt (no buffer regen). RAW (rackBypassed) bypasses to 0 dB.
        this._applyVoiceTilt(voice, track, flags);
        // Harmonic Warmth live low-mid body shelf (0 dB at 0%, +6.5 dB at 100%; RAW/bypassed => 0 dB)
        this._applyLiveWarmthShelf(voice, track, flags);
        // Module 05 Drawer filter: base cutoff / Q that the CV detune modulates around.
        // When disabled or bypassed (RAW), hard-bypass the filter node (allpass or 20 kHz lowpass with Q=0).
        if (voice.filterNode && this.audioCtx) {
            const now = this.audioCtx.currentTime;
            const isEnabled = flags.filter;
            const drawerCutoff = track?.mappingModules?.filter?.cutoff ?? 2500;
            voice.drawerCutoff = Math.max(20, Math.min(20000, Number(drawerCutoff) || 2500));
            voice.drawerCutoffHigh = Math.max(20, Math.min(20000, Number(track?.mappingModules?.filter?.cutoffHigh ?? 3400) || 3400));
            voice.filterPipSnap = Boolean(track?.mappingModules?.filter?.pipSnap);
            voice.filterEnabled = isEnabled;
            if (isEnabled) {
                voice.filterNode.type = track?.mappingModules?.filter?.mode || 'lowpass';
                voice.filterNode.frequency.setValueAtTime(voice.drawerCutoff, now);
                const baseQ = Math.max(1.2, Number(track?.mappingModules?.filter?.resonance ?? 1.5) || 1.5);
                voice.filterNode.Q.setValueAtTime(baseQ, now);
                voice.filterBaseQ = baseQ;
                const fltMod = track?.mappingModules?.filter;
                voice.filterShaper = (Boolean(fltMod?.enabled && fltMod?.soundShaper?.enabled) && flags.isBypassed !== true) ? fltMod.soundShaper : null;
            } else {
                // RAW / bypassed: allpass (unity gain at all frequencies)
                voice.filterNode.type = 'allpass';
                voice.filterNode.frequency.setValueAtTime(1000, now);
                voice.filterNode.Q.setValueAtTime(0.707, now);
                voice.filterShaper = null;
            }
            this._resetFilterWahNodes(voice, now);
        }
        // 04 REVERB: per-voice insert from THIS track's mappingModules.reverb (RAW / disabled => send hard-closed).
        this._applyVoiceReverb(voice, resolveTrackReverbParams(track, globalConfig || this._lastGlobalConfig || {}));
        this._applyDelayGate(voice, track, globalConfig);
        if (voice.filterShaper && this.isPlaying) this._applyShaperFilterLive(voice, this.getShaperClockSec());
        this._syncModuleShaperState(voice, track, flags);
        // 06 OVERDRIVE DRY/WET: seed the live taps from the track (disabled / RAW => 0% wet, clean dry path)
        if (this.audioCtx && voice.driveDryGain) {
            const odW = flags.overdrive ? dspMixTaper(track.mappingModules?.overdrive?.mix ?? 50) : 0;
            this._applyMixTaps(voice, 'overdrive', odW);
        }
        this._applyOverdriveVoicing(voice, voice.shaperBase || {}, true);
        // 05 FILTER DRY/WET: disabled / bypassed (RAW) => 0% wet (pre-filter dry path), otherwise the track's header mix
        if (this.audioCtx && voice.filterModuleDryGain) {
            const fltW = flags.filter ? dspMixTaper(track?.mappingModules?.filter?.mix) : 0;
            this._applyMixTaps(voice, 'filter', fltW);
        }
        // 09 RHYTHM DRY/WET: disabled / bypassed (RAW) => 0% wet (ungated dry path), otherwise the track's header mix
        if (this.audioCtx && voice.densityDryGain) {
            const dnW = flags.density ? dspDensityTaper(track?.mappingModules?.density?.mix) : 0;
            this._applyMixTaps(voice, 'density', dnW);
        }
        // 02 PITCH DRY/WET: pitch disabled or RAW => unshifted buffer at unity (no dry voice); otherwise the header mix
        if (this.audioCtx) {
            const ptW = flags.pitch ? dspMixTaper(track?.mappingModules?.pitch?.mix) : 1;
            this._applyMixTaps(voice, 'pitch', ptW);
        }
        if (this.isPlaying) this._applyModuleShaperLive(voice, this.getShaperClockSec());
        this._enforcePitchMute(voice);
        voice.mixerPan = this._panToNode(track.pan ?? track.mixer?.pan ?? 0);
        // Pan module 'offset' (-100..100) nudges the strip position on top of the mixer pan
        const pm = track.mappingModules?.pan;
        // RFC-014 corridor: the static strip position is the centre of [panLeft, panRight] (-100..100 -> -1..1).
        const panCenter = ((Number(pm?.panLeft ?? -50) + Number(pm?.panRight ?? 50)) / 2);
        voice.panOffset = (pm && pm.enabled !== false) ? this._panToNode(panCenter / 2) : 0;
        this._applyVoicePan(voice);
        
        // Hard bypass switch: when rackBypassed is true, engage the dry wire and zero the wet path
        if (voice.dryGainNode && voice.wetGainNode && this.audioCtx) {
            const t = this.audioCtx.currentTime;
            if (flags.isBypassed) {
                voice.dryGainNode.gain.setValueAtTime(1.0, t);
                voice.wetGainNode.gain.setValueAtTime(0.0, t);
            } else {
                voice.dryGainNode.gain.setValueAtTime(0.0, t);
                voice.wetGainNode.gain.setValueAtTime(1.0, t);
            }
        }
    }

    /**
     * Delay hard-clamp for the live channel strip. Enabled only when the module is on AND the rack is not
     * bypassed (resolveTrackFlags, the single source of truth). Otherwise the wet bus is zeroed, the feedback
     * loop is zeroed (and the CV baseline disabled via voice.delayEnabled) so no echo can bleed through.
     */
    _applyDelayGate(voice, track, globalConfig = null) {
        if (globalConfig) this._lastGlobalConfig = globalConfig;
        const flags = resolveTrackFlags(track, globalConfig || this._lastGlobalConfig || {});
        voice.delayEnabled = Boolean(flags.delay);
        if (!this.audioCtx) return;
        const now = this.audioCtx.currentTime;
        if (!voice.delayEnabled) {
            if (voice.delayWet) { voice.delayWet.gain.cancelScheduledValues(now); voice.delayWet.gain.setValueAtTime(0, now); }
            if (voice.delayDry) { voice.delayDry.gain.cancelScheduledValues(now); voice.delayDry.gain.setValueAtTime(1, now); }
            if (voice.delayFeedback) { voice.delayFeedback.gain.cancelScheduledValues(now); voice.delayFeedback.gain.setValueAtTime(0, now); }
            voice.baseDelayFb = 0;
            return;
        }
        const dlm = track?.mappingModules?.delay || {};
        const rawFb = Number(dlm.feedback ?? 30);
        const baseFb = Math.max(0, Math.min(0.88, rawFb > 1 ? rawFb / 100 : rawFb)); // hard ceiling 0.88
        // 10 DELAY DRY/WET: percent-only taper (1% is 1% wet, never the fraction 1.0 = 100% wet).
        const baseWet = dspMixTaper(dlm.mix ?? 0);
        voice.baseDelayFb = baseFb;
        if (voice.delayFeedback) { voice.delayFeedback.gain.cancelScheduledValues(now); voice.delayFeedback.gain.setValueAtTime(baseFb, now); }
        if (voice.delayWet) { voice.delayWet.gain.cancelScheduledValues(now); voice.delayWet.gain.setValueAtTime(baseWet, now); }
        if (voice.delayDry) { voice.delayDry.gain.cancelScheduledValues(now); voice.delayDry.gain.setValueAtTime(1 - baseWet, now); }
        this._setLiveDelayTime(voice, dlm.time, now, baseWet);
    }

    /**
     * 10 DELAY live delayTime from the metric division at the current tempo (beats * 60 / BPM, clamped 0..2 s).
     * Guarded: only re-glides when the division or tempo changes, so feedback / mix edits never move the delay line.
     * A real division change dips the wet tap to 0 for ~4 ms and ramps back to restoreWet (masks Doppler tape-scrub).
     */
    _setLiveDelayTime(voice, time, at, restoreWet) {
        if (!voice || !voice.delayNode || !voice.delayNode.delayTime) return;
        const beats = DELAY_BEAT_MAP[time] ?? 0.5;
        const bpm = Number(this.currentBpm) > 0 ? Number(this.currentBpm) : 120;
        const key = `${time}|${bpm}`;
        if (voice.delayTimeKey === key) return;
        // Mute only on a true division-string change; first load and tempo-only changes never arm the window.
        const isDivisionChange = voice.delayTimeDivision !== undefined && voice.delayTimeDivision !== time;
        voice.delayTimeDivision = time;
        const isTransition = isDivisionChange;
        voice.delayTimeKey = key;
        const seconds = Math.min(DELAY_MAX_SECONDS, Math.max(0, (60 / bpm) * beats));
        const wetGain = voice.delayWet?.gain;
        const fbGain = voice.delayFeedback?.gain;
        const canMute = isTransition && voice.delayEnabled && Number.isFinite(restoreWet)
            && wetGain && fbGain
            && typeof wetGain.cancelScheduledValues === 'function' && typeof wetGain.setTargetAtTime === 'function'
            && typeof fbGain.cancelScheduledValues === 'function' && typeof fbGain.setTargetAtTime === 'function';
        if (!canMute) {
            voice.delayNode.delayTime.setTargetAtTime(seconds, at, 0.02);
            return;
        }
        const targetFb = Number.isFinite(voice.baseDelayFb) ? voice.baseDelayFb : fbGain.value;
        voice.delayTimeMuteUntil = at + 0.07; // armed only for a division-string change (see isDivisionChange)
        wetGain.cancelScheduledValues(at);
        fbGain.cancelScheduledValues(at);
        wetGain.setTargetAtTime(0, at, 0.004);
        fbGain.setTargetAtTime(0, at, 0.004);
        voice.delayNode.delayTime.setTargetAtTime(seconds, at + 0.008, 0.014);
        wetGain.setTargetAtTime(restoreWet, at + 0.06, 0.012);
        fbGain.setTargetAtTime(targetFb, at + 0.06, 0.012);
    }

    /**
     * 10 DELAY live entry point (Option 2). Routes the store state straight to the live AudioParams with
     * setTargetAtTime (no PCM regeneration). Mix uses the perceptual taper; a disabled module forces wet 0.
     */
    updateLiveDelay(trackId, dlm = {}) {
        const voice = this.trackVoices.get(trackId);
        if (!voice || !this.audioCtx) return false;
        const now = this.audioCtx.currentTime;
        const enabled = dlm.enabled !== false;
        const rawFb = Number(dlm.feedback ?? 30);
        const fb = enabled ? Math.max(0, Math.min(0.88, rawFb > 1 ? rawFb / 100 : rawFb)) : 0;
        const wet = enabled ? dspMixTaper(dlm.mix ?? 0) : 0;
        const inMute = now < (voice.delayTimeMuteUntil || 0);
        const mixOrFbEdited = voice.delayLastMix !== dlm.mix || voice.delayLastFb !== dlm.feedback || voice.delayLastEnabled !== enabled;
        voice.delayLastMix = dlm.mix;
        voice.delayLastFb = dlm.feedback;
        voice.delayLastEnabled = enabled;
        voice.delayEnabled = enabled;
        voice.baseDelayFb = fb; if (voice.shaperBase) { voice.shaperBase.delayMix = dspMixTaper(dlm.mix ?? 0); voice.shaperBase.delayFb = Math.max(0, Math.min(DELAY_FB_CEILING, Number(dlm.feedback ?? 30) / 100)); }
        const writeWetFb = !inMute || mixOrFbEdited;
        if (inMute && mixOrFbEdited) {
            if (voice.delayFeedback) voice.delayFeedback.gain.cancelScheduledValues(now);
            if (voice.delayWet) voice.delayWet.gain.cancelScheduledValues(now);
        }
        if (voice.delayFeedback && writeWetFb) voice.delayFeedback.gain.setTargetAtTime(fb, now, 0.02);
        if (voice.delayWet && writeWetFb) voice.delayWet.gain.setTargetAtTime(wet, now, 0.02);
        if (voice.delayDry) voice.delayDry.gain.setTargetAtTime(1 - wet, now, 0.02);
        this._setLiveDelayTime(voice, dlm.time, now, wet);
        return true;
    }

    /** Strip position = mixer pan + pan-module offset, clamped to the StereoPannerNode range. */
    _applyVoicePan(voice) {
        const pos = (voice.mixerPan || 0) + (voice.panOffset || 0);
        this._setParam(voice.pannerNode.pan, Math.max(-1, Math.min(1, pos)));
    }

    /**
     * Builds an isolated insert chain for one track and registers it in this.trackVoices:
     *   Source -> Filter -> Drive -> EQ(low/mid/high) -> Reverb(dry | convolver wet) -> Panner -> Gain -> masterSumNode
     * The AudioBufferSourceNode is created per start() and connects to strip.inputNode (= filterInputNode, pre-filter).
     * All inserts are transparent at creation: filter/drive/EQ/reverb are already rendered into the
     * track PCM by generateTrackBuffer(), so the live nodes only act once updateLiveParam() moves them.
     */
    createTrackChannelStrip(trackId, track = null) {
        this.initAudioContext();
        const existing = this.trackVoices.get(trackId);
        if (existing) return existing;

        const ctx = this.audioCtx;

        // Pre-filter entry tap: the source feeds this unity gain, which fans out to filterNode and the 05 FILTER dry tap.
        const filterInputNode = ctx.createGain();
        filterInputNode.gain.setValueAtTime(1, ctx.currentTime);
        const filterNode = ctx.createBiquadFilter();
        filterNode.type = track?.mappingModules?.filter?.mode || 'lowpass';
        // Anchored to the Module 05 Drawer cutoff (never parked at 20 kHz) so CV sweeps are audible
        const filterEnabled = track?.mappingModules?.filter?.enabled !== false;
        if (filterEnabled) {
            filterNode.frequency.value = Math.max(20, Math.min(20000, Number(track?.mappingModules?.filter?.cutoff ?? 2500) || 2500));
            filterNode.Q.value = Math.max(1.2, Number(track?.mappingModules?.filter?.resonance ?? 1.5) || 1.5);
        } else {
            filterNode.frequency.value = 20000; // transparent bypass
            filterNode.Q.value = 0; // no resonance bump while bypassed
        }
        // 05 FILTER VOCAL WAH live circuit: pre-filter soft-clip feed (identity curve = unity) and a
        // cascaded peaking formant node at 0 dB so static filter behaviour is untouched until the shaper engages.
        // The saturator curve is set once and never swapped during playback. Harmonic drive is a
        // parallel dry/wet crossfade (dry 1 / wet 0 at idle), so the idle path is an exact bypass.
        const preFilterDryGain = ctx.createGain();
        preFilterDryGain.gain.setValueAtTime(1, ctx.currentTime);
        const preFilterDriveGain = ctx.createGain();
        preFilterDriveGain.gain.setValueAtTime(1, ctx.currentTime);
        const preFilterDriveNode = ctx.createWaveShaper();
        preFilterDriveNode.curve = this._makeSatCurve();
        preFilterDriveNode.oversample = '2x';
        const preFilterCompGain = ctx.createGain();
        preFilterCompGain.gain.setValueAtTime(1, ctx.currentTime);
        const preFilterWetGain = ctx.createGain();
        preFilterWetGain.gain.setValueAtTime(0, ctx.currentTime);
        const formantFilterNode = ctx.createBiquadFilter();
        formantFilterNode.type = 'peaking';
        formantFilterNode.Q.value = 3.2;
        formantFilterNode.frequency.value = 2500;
        formantFilterNode.gain.value = 0;

        const now = ctx.currentTime;
        const preDriveGain = ctx.createGain();
        preDriveGain.gain.setValueAtTime(1.0, now);

        const driveNode = ctx.createWaveShaper();
        driveNode.curve = null;
        driveNode.oversample = '2x';

        const eqLow = ctx.createBiquadFilter();
        eqLow.type = 'lowshelf';
        eqLow.frequency.value = 60;
        eqLow.gain.value = 0;
        const eqLowMid = ctx.createBiquadFilter();
        eqLowMid.type = 'peaking';
        eqLowMid.frequency.value = 250;
        eqLowMid.Q.value = 1.0;
        eqLowMid.gain.value = 0;
        const eqMid = ctx.createBiquadFilter();
        eqMid.type = 'peaking';
        eqMid.frequency.value = 1000;
        eqMid.Q.value = 1.0;
        eqMid.gain.value = 0;
        const eqHighMid = ctx.createBiquadFilter();
        eqHighMid.type = 'peaking';
        eqHighMid.frequency.value = 4000;
        eqHighMid.Q.value = 1.0;
        eqHighMid.gain.value = 0;
        const eqHigh = ctx.createBiquadFilter();
        eqHigh.type = 'highshelf';
        eqHigh.frequency.value = 12000;
        eqHigh.gain.value = 0;

        // 03 DYNAMICS compressor (post-EQ, pre-delay); transparent at rest
        const dynComp = ctx.createDynamicsCompressor();
        dynComp.threshold.setValueAtTime(-12, now); // base -12 dBFS
        dynComp.knee.setValueAtTime(0, now);        // hard knee for instant bite
        dynComp.ratio.setValueAtTime(1, now);       // transparent at rest
        dynComp.attack.setValueAtTime(0.002, now);  // 2ms punch
        dynComp.release.setValueAtTime(0.08, now);  // 80ms groove snap

        // Inline delay send-return (between EQ and Reverb): dry | delay line with feedback loop -> wet
        const delayIn = ctx.createGain();
        const delayDry = ctx.createGain();
        delayDry.gain.setValueAtTime(1.0, now);
        const delayNode = ctx.createDelay(2.0);
        delayNode.delayTime.setValueAtTime(0.375, now); // dotted 8th feel at 120 BPM
        const delayFeedback = ctx.createGain();
        const rawFb = Number(track?.mappingModules?.delay?.feedback ?? 0.25);
        const baseFb = Math.max(0, Math.min(0.88, rawFb > 1 ? rawFb / 100 : rawFb)); // hard ceiling 0.88
        delayFeedback.gain.setValueAtTime(baseFb, now);
        const delayWet = ctx.createGain();
        const rawMix = Number(track?.mappingModules?.delay?.mix);
        const baseWet = Number.isFinite(rawMix) ? dspMixTaper(rawMix) : 0.25;
        delayWet.gain.setValueAtTime(baseWet, now);
        delayDry.gain.setValueAtTime(1 - baseWet, now);
        const delayOut = ctx.createGain();

        // Reverb stage: dry path + convolver wet send (wet = 0 until a live send is dialed in)
        const reverbIn = ctx.createGain();
        const reverbDry = ctx.createGain();
        reverbDry.gain.value = 1;
        const reverbConvolver = ctx.createConvolver();
        reverbConvolver.normalize = false; // static calibrated acoustic IR: disable auto-normalisation before any .buffer assignment
        const reverbGain = ctx.createGain();
        reverbGain.gain.value = 0;
        const reverbOut = ctx.createGain();

        // Dedicated kinetic VCA (rhythm gate): isolated from the mixer fader (gainNode)
        const gateNode = ctx.createGain();
        gateNode.gain.setValueAtTime(1.0, ctx.currentTime);

        const pannerNode = ctx.createStereoPanner();
        pannerNode.pan.value = 0;

        const gainNode = ctx.createGain();
        gainNode.gain.value = 1;

        // Hard bypass routing: dry wire skips all 10 insert DSP modules when rackBypassed is true
        const dryGainNode = ctx.createGain();
        dryGainNode.gain.setValueAtTime(0, now); // off by default (wet path active)
        const wetGainNode = ctx.createGain();
        wetGainNode.gain.setValueAtTime(1, now); // on by default

        // Dry wire: filterNode → dryGainNode → gainNode
        filterNode.connect(dryGainNode);
        // C1 TILT on the dry wire (RAW relay): same shelves as the wet chain, so tilt holds when C2 is idle.
        const dryTiltLow = ctx.createBiquadFilter();
        dryTiltLow.type = 'lowshelf';
        dryTiltLow.frequency.setValueAtTime(350, now);
        dryTiltLow.gain.setValueAtTime(0, now);
        const dryTiltHigh = ctx.createBiquadFilter();
        dryTiltHigh.type = 'highshelf';
        dryTiltHigh.frequency.setValueAtTime(1800, now);
        dryTiltHigh.gain.setValueAtTime(0, now);
        dryGainNode.connect(dryTiltLow);
        dryTiltLow.connect(dryTiltHigh);
        dryTiltHigh.connect(gainNode);
        
        // Wet FX chain: filterNode → preFilterDriveNode → formantFilterNode → preDriveGain → [10 modules] → pannerNode → wetGainNode → gainNode
        filterInputNode.connect(filterNode);
        filterNode.connect(preFilterDryGain);
        preFilterDryGain.connect(formantFilterNode);
        // 05 FILTER DRY/WET (live): dry tap off filterInputNode (pre static filter + VOCAL WAH) and wet tap off
        // formantFilterNode, both into preDriveGain. Disabled => 0% wet (clean pre-filter dry path).
        const filterMixWet = filterEnabled ? dspMixTaper(track?.mappingModules?.filter?.mix) : 0;
        const filterModuleDryGain = ctx.createGain();
        filterModuleDryGain.gain.setValueAtTime(1 - filterMixWet, ctx.currentTime);
        const filterModuleWetGain = ctx.createGain();
        filterModuleWetGain.gain.setValueAtTime(filterMixWet, ctx.currentTime);
        filterInputNode.connect(filterModuleDryGain);
        filterNode.connect(preFilterDriveGain);
        preFilterDriveGain.connect(preFilterDriveNode);
        preFilterDriveNode.connect(preFilterCompGain);
        preFilterCompGain.connect(preFilterWetGain);
        preFilterWetGain.connect(formantFilterNode);
        formantFilterNode.connect(filterModuleWetGain);
        filterModuleWetGain.connect(preDriveGain);
        filterModuleDryGain.connect(preDriveGain);
        // 06 OVERDRIVE DRY/WET (live): parallel dry tap around driveNode (d) and wet tap off driveNode (w), into eqLow.
        const driveDryGain = ctx.createGain();
        driveDryGain.gain.setValueAtTime(1, ctx.currentTime);
        const driveWetGain = ctx.createGain();
        driveWetGain.gain.setValueAtTime(0, ctx.currentTime);
        preDriveGain.connect(driveDryGain);
        driveDryGain.connect(eqLow);
        // 06 OVERDRIVE live circuit EQ wraps the wet path: preHpf -> midFocusEq -> driveNode -> postLpf (neutral when off).
        const preHpf = ctx.createBiquadFilter();
        preHpf.type = 'highpass';
        preHpf.frequency.value = 20;
        preHpf.Q.value = 0.707;
        const midFocusEq = ctx.createBiquadFilter();
        midFocusEq.type = 'peaking';
        midFocusEq.frequency.value = 800;
        midFocusEq.Q.value = 1.0;
        midFocusEq.gain.value = 0;
        const postLpf = ctx.createBiquadFilter();
        postLpf.type = 'lowpass';
        postLpf.frequency.value = 20000;
        postLpf.Q.value = 0.707;
        preDriveGain.connect(preHpf);
        preHpf.connect(midFocusEq);
        midFocusEq.connect(driveNode);
        driveNode.connect(postLpf);
        postLpf.connect(driveWetGain);
        driveWetGain.connect(eqLow);
        eqLow.connect(eqLowMid);
        eqLowMid.connect(eqMid);
        eqMid.connect(eqHighMid);
        eqHighMid.connect(eqHigh);
        eqHigh.connect(dynComp);
        // C1 TILT EQ (Option A): two complementary shelves pivoted near 800 Hz, inserted post-dynamics.
        // tiltLow (350 Hz, -tiltDb) -> tiltHigh (1800 Hz, +tiltDb). Flat (0 dB) at rest; live-updated via mixer.tilt.
        const tiltLow = ctx.createBiquadFilter();
        tiltLow.type = 'lowshelf';
        tiltLow.frequency.setValueAtTime(350, now);
        tiltLow.gain.setValueAtTime(0, now);
        const tiltHigh = ctx.createBiquadFilter();
        tiltHigh.type = 'highshelf';
        tiltHigh.frequency.setValueAtTime(1800, now);
        tiltHigh.gain.setValueAtTime(0, now);
        dynComp.connect(tiltLow);
        tiltLow.connect(tiltHigh);
        // 10 DELAY (live-only): dry | DelayNode echo with feedback loop -> wet, summed into delayOut.
        tiltHigh.connect(delayIn);
        delayIn.connect(delayDry);
        delayDry.connect(delayOut);
        delayIn.connect(delayNode);
        delayNode.connect(delayWet);
        delayWet.connect(delayOut);
        delayNode.connect(delayFeedback);
        delayFeedback.connect(delayNode); // feedback loop
        delayOut.connect(reverbIn);
        reverbIn.connect(reverbDry);
        reverbDry.connect(reverbOut);
        reverbIn.connect(reverbConvolver);
        // Per-voice live DAMP filter (20 kHz = transparent default): convolver -> damp -> wet send.
        const reverbDampFilter = ctx.createBiquadFilter();
        reverbDampFilter.type = 'lowpass';
        reverbDampFilter.frequency.value = 20000;
        reverbDampFilter.Q.value = 0.707;
        reverbConvolver.connect(reverbDampFilter);
        reverbDampFilter.connect(reverbGain);
        reverbGain.connect(reverbOut);
        // 09 RHYTHM DRY/WET (live): dry tap pre-gate (d) + wet = gated signal (w), summed into the pan stage.
        const densityDryGain = ctx.createGain();
        densityDryGain.gain.setValueAtTime(0, ctx.currentTime);
        const densityWetGain = ctx.createGain();
        densityWetGain.gain.setValueAtTime(1, ctx.currentTime);
        reverbOut.connect(densityDryGain);
        densityDryGain.connect(pannerNode);
        reverbOut.connect(gateNode);
        gateNode.connect(densityWetGain);
        densityWetGain.connect(pannerNode);
        // 08 PAN DRY/WET (live): centred dry tap (d) pre-pan + wet = panned signal (w), summed into wetGainNode.
        const panDryGain = ctx.createGain();
        panDryGain.gain.setValueAtTime(0, ctx.currentTime);
        const panWetGain = ctx.createGain();
        panWetGain.gain.setValueAtTime(1, ctx.currentTime);
        densityDryGain.connect(panDryGain);
        densityWetGain.connect(panDryGain);
        pannerNode.connect(panWetGain);
        panWetGain.connect(wetGainNode);
        panDryGain.connect(wetGainNode);
        wetGainNode.connect(gainNode);
        
        // Final output: gainNode → masterSumNode
        // Master-bus output is wired by _routeVoice (live route only, True Bypass otherwise)

        // Per-track analyser tap (TRACK visualizer source); a dead-end tap, not part of the signal path
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 2048;
        analyser.smoothingTimeConstant = 0.5;
        gainNode.connect(analyser);

        const channelStrip = {
            trackId,
            inputNode: filterInputNode,
            filterInputNode, filterNode, preFilterDryGain, preFilterDriveGain, preFilterDriveNode, preFilterCompGain, preFilterWetGain,
            formantFilterNode, preDriveGain, preHpf, midFocusEq, driveNode, postLpf, eqLow, eqLowMid, eqMid, eqHighMid, eqHigh,
            dynComp,
            tiltLow, tiltHigh, dryTiltLow, dryTiltHigh,
            delayIn, delayDry, delayNode, delayFeedback, delayWet, delayOut,
            baseDelayFb: delayFeedback.gain.value,
            eqNodes: {
                low: eqLow,
                lowMid: eqLowMid,
                mid: eqMid,
                highMid: eqHighMid,
                high: eqHigh
            },
            eqTopology: 'api',
            reverbIn, reverbDry, reverbConvolver, reverbDampFilter, reverbGain, reverbOut,
            pannerNode, gainNode, gateNode, analyser,
            filterModuleDryGain, filterModuleWetGain, densityDryGain, densityWetGain, panDryGain, panWetGain, driveDryGain, driveWetGain, // DRY/WET taps
            dryGainNode, wetGainNode, // Hard bypass nodes
            buffer: null,
            sourceNode: null,
            modNodes: { cvSource: null, cvSources: [], attenuverters: {}, bySource: {}, polarity: {}, signature: '' },
            mixer: { volume: 1.0, mute: false, solo: false }
        };
        channelStrip.attenuverters = channelStrip.modNodes.attenuverters;
        // Nominal track gain: reference level for full-throw VCA gating (09 RHYTHM Gate)
        channelStrip.nominalGain = channelStrip.gainNode.gain.value || 0.8;

        channelStrip.audible = true;
        this.trackVoices.set(trackId, channelStrip);
        if (track) {
            // Try to get current config from store for accurate bypass state on creation
            let globalConfig = null;
            try {
                const store = useAppStore.getState();
                globalConfig = store.getConfigSnapshot ? store.getConfigSnapshot() : null;
            } catch (e) {
                // Store not available (e.g., in tests); _syncVoiceFromTrack will fall back to _lastGlobalConfig
            }
            this._syncVoiceFromTrack(channelStrip, track, globalConfig);
        }
        this._refreshVoiceGains();
        this._routeVoice(channelStrip);
        return channelStrip;
    }

    /**
     * Glides one module's live dry/wet tap pair. d = 1 - w on the dry tap, w on the wet tap.
     * filter / density / pan are wired in createTrackChannelStrip; RAW hard-bypass relay is untouched.
     */
    _applyMixTaps(voice, moduleName, w) {
        const t = this.audioCtx.currentTime;
        const d = 1 - w;
        const pairs = {
            filter: [voice.filterModuleDryGain, voice.filterModuleWetGain],
            density: [voice.densityDryGain, voice.densityWetGain],
            delay: [voice.delayDry, voice.delayWet],
            pan: [voice.panDryGain, voice.panWetGain],
            overdrive: [voice.driveDryGain, voice.driveWetGain],
        };
        if (moduleName === 'pitch') { this._applyPitchHarmonizer(voice, w); return; }
        const pair = pairs[moduleName];
        if (!pair) return;
        const [dryTap, wetTap] = pair;
        // 06 OVERDRIVE: equal-power crossfade (matches overdrive-engine.js offline); other modules stay linear.
        let dryGain = d;
        let wetGain = w;
        if (moduleName === 'overdrive') {
            voice.overdriveWet = w;
            const theta = w * (Math.PI / 2);
            dryGain = Math.cos(theta);
            wetGain = Math.sin(theta);
        }
        glideTapGain(dryTap?.gain, dryGain, t);
        glideTapGain(wetTap?.gain, wetGain, t);
    }

    /**
     * 02 PITCH live 2-voice harmonizer. Mix 100 or pitch disabled: the parallel dry voice is torn down (no extra
     * node). Otherwise a second BufferSource on the same track PCM runs at detune 0 (unshifted, base frequency and
     * 01 SCULPT envelope come from the shared buffer), feeding a dry tap that is summed with the shifted sourceNode.
     */
    _applyPitchHarmonizer(voice, w) {
        const ctx = this.audioCtx;
        if (!ctx) return;
        const pitchOn = voice.pitchEnabled !== false;
        const haveDry = Boolean(voice.dryBuffer && voice.dryBuffer.duration > 0);
        // pitch disabled (buffer already unshifted) or no unshifted PCM yet => shifted path plays at unity, no dry voice.
        const wet = (pitchOn && haveDry) ? Math.max(0, Math.min(1, Number(w) || 0)) : 1;
        voice.pitchWet = wet;
        const wetGain = this._ensurePitchWetGain(voice);
        if (wetGain) wetGain.gain.setTargetAtTime(wet, ctx.currentTime, 0.015);
        // Fast path: fully wet or no live source => no dry voice, no extra source or buffer.
        if (wet >= 1 || !voice.sourceNode) { this._teardownPitchDry(voice); return; }
        if (voice.pitchDrySource && voice.pitchDrySource.buffer !== voice.dryBuffer) this._teardownPitchDry(voice);
        if (!voice.pitchDryGain) {
            voice.pitchDryGain = ctx.createGain();
            voice.pitchDryGain.connect(this._sourceTarget(voice));
        }
        voice.pitchDryGain.gain.setTargetAtTime(1 - wet, ctx.currentTime, 0.015);
        if (voice.pitchDrySource) return;
        const ref = voice.sourceNode;
        const src = ctx.createBufferSource();
        src.buffer = voice.dryBuffer;
        src.loop = true;
        if (src.detune) src.detune.value = 0;
        src.loopStart = ref.loopStart;
        src.loopEnd = ref.loopEnd;
        src.connect(voice.pitchDryGain);
        // Sample-locked with the shifted sourceNode: same startTime and safeOffset (advanced if already live).
        const now = ctx.currentTime;
        const syncStart = Number.isFinite(voice.pitchSyncStartTime) ? voice.pitchSyncStartTime : now;
        const syncOffset = Number.isFinite(voice.pitchSyncOffset) ? voice.pitchSyncOffset : 0;
        const dur = voice.dryBuffer.duration;
        const when = Math.max(now, syncStart);
        const off = syncStart < now ? (syncOffset + (now - syncStart)) % dur : syncOffset;
        try {
            src.start(when, off);
            voice.pitchDrySource = src;
        } catch (err) {
            try { src.disconnect(); } catch (e) {}
            console.warn('[SynthEngine] pitch dry source start rejected:', err);
        }
    }

    /** Lazily creates the 02 PITCH wet gate between the shifted sourceNode and the strip's live insert chain. */
    _ensurePitchWetGain(voice) {
        if (!voice || !this.audioCtx) return null;
        if (!voice.pitchWetGain) {
            voice.pitchWetGain = this.audioCtx.createGain();
            voice.pitchWetGain.gain.setValueAtTime(voice.pitchWet ?? 1, this.audioCtx.currentTime);
            voice.pitchWetGain.connect(this._sourceTarget(voice));
        }
        return voice.pitchWetGain;
    }

    /** Commits the unshifted dry PCM from a fresh render into the strip (same length => in-place hot-swap). */
    _commitPitchDryBuffer(voice, fresh) {
        const dry = fresh && fresh.pitchDryBuffer ? fresh.pitchDryBuffer : null;
        if (!dry) { voice.dryBuffer = null; return; }
        if (voice.dryBuffer && voice.dryBuffer.length === dry.length) {
            voice.dryBuffer.copyToChannel(dry.getChannelData(0), 0);
            voice.dryBuffer.copyToChannel(dry.getChannelData(1), 1);
        } else {
            voice.dryBuffer = dry;
        }
    }

    /**
     * 02 PITCH DRY/WET (offline): renders the unshifted PCM (mapPitch off, fresh DSP state) and blends it into the
     * shifted PCM in place: out = dry * (1 - w) + wet * w, w = mix / 100. Returns the dry L/R channels.
     */
    /**
     * Mix-only cache key for the 02 PITCH wet + unshifted dry renders. Every input except pitch.mix feeds the key, so a
     * DRY/WET-only edit reuses the cached renders and only re-blends. Returns null (no cache) when it cannot serialize.
     */
    _pitchRawSignature(track, cfg, st) {
        try {
            const mm = track.mappingModules || {};
            const mmKey = mm.pitch ? { ...mm, pitch: { ...mm.pitch, mix: 0 } } : mm;
            const cfgKey = { ...cfg, pitchMix: 0 };
            delete cfgKey.irEngineInstance;
            return JSON.stringify([cfgKey, { ...track, mappingModules: mmKey }, st.audioDataSize,
                st.customRecipe ?? null, st.customArchetype ?? null, st.customPeriodMs ?? null]);
        } catch (err) {
            return null;
        }
    }

    /**
     * Serialized key for everything upstream of the post-shaper stage. Excludes only the pitch shaper (signed depth,
     * so [ INV ] re-uses the synthesis) and pitch.mix (DRY/WET blends after synthesis). Null when it cannot serialize.
     */
    _pitchPreShaperSignature(track, cfg, st) {
        try {
            const mm = track.mappingModules || {};
            const mmKey = mm.pitch ? { ...mm, pitch: { ...mm.pitch, mix: 0, soundShaper: null } } : mm;
            const cfgKey = { ...cfg, pitchMix: 0, pitchShaper: null };
            delete cfgKey.irEngineInstance;
            return JSON.stringify([cfgKey, { ...track, mappingModules: mmKey }, st.audioDataSize,
                st.customRecipe ?? null, st.customArchetype ?? null, st.customPeriodMs ?? null]);
        } catch (err) {
            return null;
        }
    }

    /**
     * Copies every field the post-shaper stage reads (arrays by value, state objects by deep copy) so a cache hit
     * re-runs only the post stage with identical inputs. No shared mutable references with the live render state.
     */
    _snapshotPreShaperState(st) {
        const size = st.audioDataSize;
        return {
            audioData: st.audioData.slice(0, size),
            audioDataL: st.audioDataL.slice(0, size),
            audioDataR: st.audioDataR.slice(0, size),
            telemetryData: st.telemetryData.slice(0, size),
            dspState: JSON.parse(JSON.stringify(st.dspState)),
            repeatMode: st.repeatMode,
            tileCycles: st.tileCycles,
            reverbState: JSON.parse(JSON.stringify(st.reverbState, (k, v) => (k === 'irEngine' ? null : v))),
            reverbIrEngine: st.reverbState ? st.reverbState.irEngine : null,
            postCarry: st.postCarry ? { ...st.postCarry } : null,
        };
    }

    _restorePreShaperState(st, snap) {
        const size = st.audioDataSize;
        st.audioData.set(snap.audioData.subarray(0, size));
        st.audioDataL.set(snap.audioDataL.subarray(0, size));
        st.audioDataR.set(snap.audioDataR.subarray(0, size));
        st.telemetryData.set(snap.telemetryData.subarray(0, size));
        st.dspState = JSON.parse(JSON.stringify(snap.dspState));
        st.repeatMode = snap.repeatMode;
        st.tileCycles = snap.tileCycles;
        st.reverbState = { ...JSON.parse(JSON.stringify(snap.reverbState)), irEngine: snap.reverbIrEngine };
        st.postCarry = snap.postCarry ? { ...snap.postCarry } : null;
    }

    /** Copies the live render arrays (shifted PCM + telemetry) so a later render can reuse them without re-rendering. */
    _snapshotPitchWet(st) {
        const size = st.audioDataSize;
        return {
            m: st.audioData.slice(0, size),
            l: st.audioDataL.slice(0, size),
            r: st.audioDataR.slice(0, size),
            tel: st.telemetryData.slice(0, size),
        };
    }

    _restorePitchWet(st, wet) {
        st.telemetryData.set(wet.tel);
        st.audioData.set(wet.m);
        st.audioDataL.set(wet.l);
        st.audioDataR.set(wet.r);
    }

    /**
     * 02 PITCH DRY/WET (offline): blends the unshifted PCM into the shifted PCM already held in st (out = dry * (1 - w) +
     * wet * w). The unshifted render is memoised on st.pitchRawCache.dry, so a mix-only edit costs a blend, not a render.
     */
    async _renderPitchDryPCM(st, cfg, pitchMix) {
        const size = st.audioDataSize;
        const entry = st.pitchRawCache || null;
        let dry = entry ? entry.dry : null;
        if (!dry) {
            const wet = entry ? entry.wet : this._snapshotPitchWet(st);
            st.dspState = JSON.parse(JSON.stringify(DSP_STATE_TEMPLATE));
            await this._renderTrackPCM(st, { ...cfg, mapPitch: false });
            dry = this._snapshotPitchWet(st);
            if (entry) entry.dry = dry;
            this._restorePitchWet(st, wet);
        }
        dspMixBlend(st.audioData, dry.m, size, pitchMix);
        dspMixBlend(st.audioDataL, dry.l, size, pitchMix);
        dspMixBlend(st.audioDataR, dry.r, size, pitchMix);
        return { l: dry.l, r: dry.r };
    }

    /** Halts, disconnects and nulls the 02 PITCH parallel dry voice and its gain (idempotent). */
    _teardownPitchDry(voice) {
        if (!voice) return;
        if (voice.pitchDrySource) {
            try { voice.pitchDrySource.stop(); } catch (e) {}
            try { voice.pitchDrySource.disconnect(); } catch (e) {}
            voice.pitchDrySource = null;
        }
        if (voice.pitchDryGain) {
            try { voice.pitchDryGain.disconnect(); } catch (e) {}
            voice.pitchDryGain = null;
        }
    }

    _stopVoiceSource(voice) {
        this._teardownModNodes(voice);
        // Parallel harmonizer dry voice: always halted with the primary loop so Stop leaves zero live sources.
        this._teardownPitchDry(voice);
        if (!voice.sourceNode) return;
        try { voice.sourceNode.stop(); } catch (e) {}
        try { voice.sourceNode.disconnect(); } catch (e) {}
        voice.sourceNode = null;
    }

    /* === [MODULE: NATIVE CV MODULATION] START === */

    /**
     * Renders a looping 1-channel normalised control-voltage buffer for a semantic vector.
     * @param {AudioContext} audioCtx
     * @param {number} duration loop length in seconds
     * @param {string} vectorId semantic vector id
     * @param {string} [dataType] owning dataset id (reserved for dataset-specific shaping)
     * @param {number} [cycles] sine cycles per loop for the default / LFO shape
     */
    _buildCvBuffer(audioCtx, duration, vectorId, dataType, cycles = 1, slewMs = 0) {
        const sr = audioCtx.sampleRate;
        const length = Math.max(1, Math.floor(sr * duration));
        const buffer = audioCtx.createBuffer(1, length, sr);
        const data = buffer.getChannelData(0);
        const TWO_PI = Math.PI * 2;

        if (vectorId === 'pulse-profile') {
            // 8th-note pulse train synced to the loop tempo (32 steps over a 4-bar phrase)
            const eighthSec = (this.barDuration || 2) / 8;
            const steps = Math.max(1, Math.round(duration / eighthSec));
            const period = length / steps;
            const half = period / 2;                       // 50% duty cycle
            const slew = Math.max(1, sr * 0.004);          // 4 ms linear anti-click slew on both edges
            const tau = Math.max(1, sr * 0.06);            // exponential attack/decay body of each pulse
            for (let i = 0; i < length; i++) {
                const pos = i % period;
                if (pos >= half) { data[i] = 0; continue; }
                const env = 0.45 + 0.55 * Math.exp(-pos / tau);
                const edge = Math.min(1, pos / slew, (half - pos) / slew);
                data[i] = env * Math.max(0, edge);
            }
        } else if (vectorId === 'beam-sweep' || vectorId === 'slope' || vectorId === 'ingress-slope') {
            for (let i = 0; i < length; i++) data[i] = -1 + 2 * (i / length);
        } else if (vectorId === 'flux-dip') {
            for (let i = 0; i < length; i++) {
                const x = (i / length) * 2 - 1;
                data[i] = 0.1 + 0.9 * x * x; // 1.0 -> 0.1 -> 1.0
            }
        } else if (vectorId === 'strain-amp') {
            const f0 = 1;
            const f1 = 12;
            for (let i = 0; i < length; i++) {
                const x = i / length;
                data[i] = Math.sin(TWO_PI * (f0 * x + 0.5 * (f1 - f0) * x * x)) * (0.3 + 0.7 * x);
            }
        } else if (vectorId === 'lfo-triangle' || vectorId === 'lfo-saw' || vectorId === 'lfo-square') {
            const n = Math.max(1, Math.round(cycles));
            for (let i = 0; i < length; i++) {
                const ph = (n * i / length) % 1;
                if (vectorId === 'lfo-saw') data[i] = 2 * ph - 1;
                else if (vectorId === 'lfo-square') data[i] = ph < 0.5 ? 1 : -1;
                else data[i] = ph < 0.5 ? (4 * ph - 1) : (3 - 4 * ph);
            }
        } else if (vectorId === 'lfo-sh' || vectorId === 'lfo-noise' || vectorId === 'lfo-chaos') {
            // Deterministic PRNG so the loop is identical on every voice restart
            let seed = 0x9e3779b9;
            const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
            const n = Math.max(1, Math.round(cycles));
            if (vectorId === 'lfo-noise') {
                for (let i = 0; i < length; i++) data[i] = rnd() * 2 - 1;
            } else {
                const stepLen = Math.max(1, Math.floor(length / (n * (vectorId === 'lfo-chaos' ? 8 : 1))));
                let x = 0.37;
                let held = 0;
                for (let i = 0; i < length; i++) {
                    if (i % stepLen === 0) {
                        if (vectorId === 'lfo-chaos') { x = 3.9 * x * (1 - x); held = x * 2 - 1; } else held = rnd() * 2 - 1;
                    }
                    data[i] = held;
                }
            }
        } else if (vectorId === 'macro-up' || vectorId === 'macro-down' || vectorId === 'macro-tri') {
            const n = Math.max(1, Math.round(cycles));
            for (let i = 0; i < length; i++) {
                const ph = (n * i / length) % 1;
                if (vectorId === 'macro-up') data[i] = ph;
                else if (vectorId === 'macro-down') data[i] = 1 - ph;
                else data[i] = ph < 0.5 ? ph * 2 : 2 - ph * 2;
            }
        } else {
            const n = Math.max(1, Math.round(cycles));
            for (let i = 0; i < length; i++) data[i] = Math.sin(TWO_PI * n * (i / length));
        }

        // Slew (0-100 ms): single-pole exponential smoothing rounds square clicks into soft swells
        const slew = Math.max(0, Math.min(100, Number(slewMs) || 0));
        if (slew > 0 && length > 1) {
            const dt = 1 / sr;
            const alpha = dt / ((slew / 1000) + dt);
            let prev = data[0];
            for (let i = 1; i < length; i++) {
                prev = prev + alpha * (data[i] - prev);
                data[i] = prev;
            }
        }
        return buffer;
    }

    /** Destination -> live AudioParam + attenuverter scale (Hz / Q / pan) for node-backed targets. */
    _modDestInfo(voice, dest) {
        const d = String(dest || '');
        if (!voice) return null;
        if (/DYN\s*Threshold/i.test(d) && voice.dynComp) {
            return { param: voice.dynComp.threshold, scale: 36.0, type: 'comp-threshold' };
        }
        if (d.includes('FLT Cutoff')) return { param: voice.filterNode.detune, scale: 3600, type: 'filter-detune' };
        if (d.includes('FLT Reso')) return { param: voice.filterNode.Q, scale: 8.0, type: 'filter-q' };
        if (d.includes('PAN')) return { param: voice.pannerNode.pan, scale: 0.95, type: 'pan' };
        if (d.includes('RHYTHM') || d.includes('DENSITY') || d.includes('Gate')) return { param: voice.gateNode.gain, scale: 1, type: 'gate' };
        if (/OVD|DRIVE|^06\b/i.test(d) && voice.preDriveGain) {
            return { param: voice.preDriveGain.gain, scale: 1.0, type: 'drive-gain' };
        }
        if (/DLY\s*Time|DELAY\s*Time/i.test(d) && voice.delayNode) {
            return { param: voice.delayNode.delayTime, scale: 0.25, type: 'delay-time' };
        }
        if (/DLY\s*(FB|Feedback)|DELAY\s*Feedback/i.test(d) && voice.delayFeedback) {
            return { param: voice.delayFeedback.gain, scale: 0.35, type: 'delay-fb' };
        }
        if (/PIT|PITCH|DETUNE/i.test(d) && voice.sourceNode && voice.sourceNode.detune) {
            return { param: voice.sourceNode.detune, scale: 400, type: 'pitch-cents' };
        }
        if (/RVB|REVERB/i.test(d)) {
            // 04 REVERB muted (reverb.enabled false): no CV path to the wet send at all (zero bleed).
            if (voice.reverbEnabled === false) return null;
            // Wet reverb send gain (swelling bloom)
            const reverbParam = voice.reverbGain?.gain || voice.wetGain?.gain;
            if (reverbParam) return { param: reverbParam, type: 'reverb-wet', scale: 1.0 };
        }
        if (/\bEQ\b|FORMANT/i.test(d)) {
            // Mid EQ band gain (dB): vocal presence sweep
            const midParam = voice.eqMid?.gain || voice.eqNodes?.mid?.gain || voice.eqNodes?.[2]?.gain;
            if (midParam) return { param: midParam, type: 'eq-gain', scale: 12.0 };
        }
        return null;
    }

    /** Resolves a track object (store first, then the engine's active list) from a voice trackId. */
    _getModTrack(trackId) {
        const same = (t) => t && String(t.id) === String(trackId);
        let tr = null;
        try { tr = (useAppStore.getState().tracks || []).find(same); } catch (e) { tr = null; }
        return tr || (this.activeTracks || []).find(same) || null;
    }

    /** Slew (ms) from the Telemetry source (shared by all sources unless they define their own) -> smoothing tau (s). */
    _modSlewTau(trackId, sourceId) {
        const m = this._getModTrack(trackId)?.modulationMatrix;
        const pick = (v) => (v !== undefined && v !== null && Number.isFinite(Number(v)) ? Number(v) : null);
        const slewMs = pick(m?.[sourceId]?.slew) ?? pick(m?.telemetry?.slew) ?? 15;
        return Math.max(0.002, slewMs / 1000);
    }

    /** Builds the looping CV buffer for any of the four sources from its matrix config. */
    _buildSourceCvBuffer(sourceId, src, track, duration) {
        const ctx = this.audioCtx;
        if (sourceId === 'telemetry') {
            // Live vector from the track's telemetry source (hot-swap), plus its Slew in ms (default 10)
            const tel = (track && track.modulationMatrix && track.modulationMatrix.telemetry) || src || {};
            const slewRaw = tel.slew;
            const slewMs = slewRaw !== undefined && slewRaw !== null && Number.isFinite(Number(slewRaw)) ? Number(slewRaw) : 10;
            return this._buildCvBuffer(ctx, duration, tel.vectorId || 'pulse-profile', track ? track.dataType : 'pulsar-vela', 1, slewMs);
        }
        if (sourceId === 'macro') {
            const m = /^(\d+)/.exec(String((src && src.cycle) || '4 bars'));
            const bars = m ? Math.max(1, Number(m[1])) : 4;
            const cycles = Math.max(1, Math.round(duration / ((this.barDuration || 2) * bars)));
            const shape = String((src && src.shape) || 'Ramp Up');
            const id = /down/i.test(shape) ? 'macro-down' : (/tri|swell/i.test(shape) ? 'macro-tri' : 'macro-up');
            return this._buildCvBuffer(ctx, duration, id, track ? track.dataType : null, cycles);
        }
        const wave = String((src && src.waveform) || 'Sine').toLowerCase();
        let id = 'lfo-sine';
        if (wave.includes('tri')) id = 'lfo-triangle';
        else if (wave.includes('saw')) id = 'lfo-saw';
        else if (wave.includes('sq')) id = 'lfo-square';
        else if (wave.includes('s&h') || wave.includes('random')) id = 'lfo-sh';
        else if (wave.includes('noise')) id = 'lfo-noise';
        else if (wave.includes('chaos')) id = 'lfo-chaos';
        const rate = (src && src.rate) || (sourceId === 'lfo2' ? '1/4 bar' : '1 bar');
        return this._buildCvBuffer(ctx, duration, id, track ? track.dataType : null, this._lfoCycles(rate, duration));
    }

    _lfoCycles(rate, duration) {
        const m = /^(\d+)(?:\/(\d+))?/.exec(String(rate || '1 bar'));
        const frac = m ? Number(m[1]) / (m[2] ? Number(m[2]) : 1) : 1;
        const barSec = this.barDuration || 2;
        return Math.max(1, Math.round(duration / (barSec * (frac || 1))));
    }

    _modSignature(matrix) {
        if (!matrix) return '';
        const pick = (src) => (src ? (src.targets || [])
            .filter((t) => t && /FLT Cutoff|FLT Reso|PAN|RHYTHM|DENSITY|Gate|RVB|REVERB|\bEQ\b|FORMANT|OVD|DRIVE|DLY|DELAY|PIT|DETUNE|DYN/i.test(String(t.dest)))
            .map((t) => t.dest).join(',') : '');
        const tel = matrix.telemetry || {};
        const l1 = matrix.lfo1 || {};
        const l2 = matrix.lfo2 || {};
        const mc = matrix.macro || {};
        return [tel.vectorId, tel.slew, tel.polarity, pick(tel), l1.rate, l1.polarity, pick(l1),
            l1.waveform, l2.rate, l2.waveform, l2.polarity, pick(l2), mc.cycle, mc.shape, mc.polarity, pick(mc)].join('|');
    }

    /**
     * Restores the 05 FILTER live wah nodes to their static (non-shaper) state: formant peak and
     * pre-filter drive unity, detune cleared to 0 (Mod Lab CV is additive on top), base cutoff / Q restored.
     */
    _resetFilterWahNodes(voice, now) {
        if (!voice || !this.audioCtx) return;
        const t = Number.isFinite(now) ? now : this.audioCtx.currentTime;
        const gainParam = voice.formantFilterNode?.gain;
        if (gainParam && typeof gainParam.setTargetAtTime === 'function') gainParam.setTargetAtTime(0, t, 0.012);
        if (voice.preFilterDryGain) voice.preFilterDryGain.gain.setTargetAtTime(1, t, 0.018);
        if (voice.preFilterDriveGain) voice.preFilterDriveGain.gain.setTargetAtTime(1, t, 0.018);
        if (voice.preFilterCompGain) voice.preFilterCompGain.gain.setTargetAtTime(1, t, 0.018);
        if (voice.preFilterWetGain) voice.preFilterWetGain.gain.setTargetAtTime(0, t, 0.018);
        if (voice.filterNode) {
            if (voice.filterNode.detune) voice.filterNode.detune.setValueAtTime(0, t);
            if (Number.isFinite(voice.drawerCutoff)) voice.filterNode.frequency.setValueAtTime(voice.drawerCutoff, t);
            if (Number.isFinite(voice.filterBaseQ)) voice.filterNode.Q.setValueAtTime(voice.filterBaseQ, t);
        }
    }

    /** Static tanh saturator for the pre-filter WaveShaper; normalized so |f(1)| = 1. Matches applyVocalWahPCM. */
    _makeSatCurve() {
        const n = 1024;
        const k = 3;
        const curve = new Float32Array(n);
        for (let i = 0; i < n; i++) {
            const x = (i / (n - 1)) * 2 - 1;
            curve[i] = Math.tanh(k * x) / Math.tanh(k);
        }
        return curve;
    }

    /**
     * Live 05 FILTER VOCAL WAH: steers filterNode frequency / Q, the cascaded formant peak and the
     * pre-filter harmonic feed from the shared evaluator. Mod Lab CV on filterNode.detune is additive
     * and never written here.
     */
    _applyShaperFilterLive(voice, timeSec) {
        const node = voice?.filterNode;
        if (!node || !this.audioCtx || !voice.filterEnabled) return;
        const ctx = this.audioCtx;
        const now = ctx.currentTime;
        const TAU = 0.018;
        const shaper = voice.filterShaper;
        if (!shaper) {
            this._setLiveTap(voice, 'targetFreqHz', null);
            if (voice._wahEngaged) {
                this._resetFilterWahNodes(voice, now);
                voice._wahEngaged = false;
            }
            return;
        }
        voice._wahEngaged = true;
        const t = shaperTimeSec(shaper, timeSec);
        const wah = computeFilterVocalWah(voice.drawerCutoff, voice.drawerCutoffHigh, voice.filterBaseQ, shaper, t, this.currentBpm || 120, { pipSnap: Boolean(voice.filterPipSnap) });
        const glide = (param, target) => {
            if (!param || typeof param.setTargetAtTime !== 'function') return;
            if (typeof param.cancelScheduledValues === 'function') param.cancelScheduledValues(now);
            param.setTargetAtTime(target, now, TAU);
        };
        this._setLiveTap(voice, 'targetFreqHz', wah.targetFreqHz);
        glide(node.frequency, wah.targetFreqHz);
        glide(node.Q, wah.effectiveQ);
        if (voice.formantFilterNode) {
            glide(voice.formantFilterNode.frequency, wah.formantFreqHz);
            glide(voice.formantFilterNode.gain, wah.formantGainDb);
        }
        const h = wah.harmonicDrive;
        glide(voice.preFilterDriveGain?.gain, WAH_DRIVE_GAIN(h));
        glide(voice.preFilterCompGain?.gain, 1 / WAH_DRIVE_GAIN(h));
        glide(voice.preFilterWetGain?.gain, h);
        glide(voice.preFilterDryGain?.gain, 1 - h);
    }

    /** Captures per-voice Sound Shaper configs and manual base values from the track (RAW/bypass => disabled). */
    _syncModuleShaperState(voice, track, flags) {
        const mm = track?.mappingModules || {};
        const sh = (m) => (Boolean(m?.enabled && m?.soundShaper?.enabled) && flags && flags.isBypassed !== true ? m.soundShaper : null);
        voice.overdriveEnabled = Boolean(flags?.overdrive);
        voice.overdriveMode = resolveOverdriveMode(mm.overdrive?.mode).id;
        voice.panEnabled = Boolean(flags?.pan);
        voice.densityEnabled = Boolean(flags?.density);
        voice.pitchEnabled = Boolean(flags?.pitch);
        voice.overdriveShaper = sh(mm.overdrive);
        voice.delayShaper = sh(mm.delay);
        voice.panShaper = sh(mm.pan);
        voice.densityShaper = sh(mm.density);
        voice.pitchShaper = sh(mm.pitch);
        voice.pitchGlideMode = mm.pitch?.glideMode === 'step' ? 'step' : 'glide';
        const panL = Math.max(-100, Math.min(100, Number(mm.pan?.panLeft ?? -50)));
        const panR = Math.max(-100, Math.min(100, Number(mm.pan?.panRight ?? 50)));
        voice.shaperBase = {
            driveMin: Math.max(0, Math.min(1, Number(mm.overdrive?.driveMin ?? 15) / 100)),
            driveMax: Math.max(0, Math.min(1, Number(mm.overdrive?.driveMax ?? 85) / 100)),
            tone: Math.max(200, Math.min(8000, Number(mm.overdrive?.tone ?? 800))),
            warmth: Math.max(0, Math.min(1, Number(mm.overdrive?.warmth ?? 5) / 100)),
            delayMix: dspMixTaper(mm.delay?.mix ?? 0),
            delayFb: Math.max(0, Math.min(DELAY_FB_CEILING, Number(mm.delay?.feedback ?? 30) / 100)),
            panOffset: ((panL + panR) / 2) / 100,
            panDepth: Math.max(0, (panR - panL) / 2) / 100,
            gateDepth: Math.max(0, Math.min(1, Number(mm.density?.depth ?? 75) / 100)),
            gateLen: Math.max(0.05, Math.min(1, Number(mm.density?.gate ?? 50) / 100)),
            pitchDepth: Math.max(0, Math.min(1, Number(mm.pitch?.depth ?? 50) / 100)),
            pitchGlide: Math.max(0, Math.min(500, Number(mm.pitch?.glide ?? 0))),
        };
    }

    /**
     * Live Sound Shaper for 06 OVERDRIVE, 10 DELAY, 08 PAN, 09 RHYTHM and 02 PITCH. Reads the per-voice
     * base values captured at sync time and steers the existing strip nodes with 18 ms setTargetAtTime ramps.
     * When the shaper is off, the base values are restored (manual slider state).
     */
    _applyModuleShaperLive(voice, timeSec) {
        if (!voice || !this.audioCtx) return;
        const ctx = this.audioCtx;
        const now = ctx.currentTime;
        const TAU = 0.018;
        const glide = (param, target) => {
            if (!param || typeof param.setTargetAtTime !== 'function') return;
            if (typeof param.cancelScheduledValues === 'function') param.cancelScheduledValues(now);
            param.setTargetAtTime(target, now, TAU);
        };
        const bpm = this.currentBpm || 120;
        const tOf = (sh) => shaperTimeSec(sh, timeSec);
        const phraseSecOf = Number(timeSec?.phraseSec) || 0;
        const base = voice.shaperBase || {};

        // GRIT PULSE is gated by the 06 OVERDRIVE wet ratio: at 0% mix the dry path stays clean (no drive/tone sweep).
        const od = voice.overdriveShaper;
        const odActive = Boolean(od && voice.overdriveEnabled && (voice.overdriveWet ?? 1) > 0.001);
        if (odActive) {
            const r = computeOverdriveGritPulse(base.driveMin ?? 0.15, base.tone ?? 800, od, tOf(od), bpm, base.driveMax ?? 0.85);
            this._setLiveTap(voice, 'targetDrive', r.targetDrive);
            // Audible GRIT PULSE: pre-gain surge plus the live saturation curve nearest to targetDrive (mode-specific shape).
            // Surge is scaled by the wet ratio so DRY/WET = 0% keeps the dry path unity-gain (clean).
            glide(voice.preDriveGain?.gain, 1 + (r.preGain - 1) * Math.max(0, Math.min(1, voice.overdriveWet ?? 1)));
            this._setLiveDriveCurve(voice, voice.overdriveMode, r.targetDrive);
            glide(voice.midFocusEq?.frequency, Math.max(300, Math.min(2500, r.targetTone)));
        } else if (voice.overdriveShaperEngaged) {
            this._setLiveTap(voice, 'targetDrive', null);
            this._restoreOverdriveAnchor(voice, base);
        }
        voice.overdriveShaperEngaged = odActive;

        const dl = voice.delayShaper;
        if (dl && voice.delayEnabled) {
            const r = computeDelayDubThrow(base.delayMix ?? 0, base.delayFb ?? 0, dl, tOf(dl), bpm);
            const inMute = now < (voice.delayTimeMuteUntil || 0);
            if (!inMute) glide(voice.delayWet?.gain, r.targetMix);
            glide(voice.delayDry?.gain, 1 - r.targetMix);
            this._setLiveTap(voice, 'targetFeedback', r.targetFeedback);
            if (!inMute) glide(voice.delayFeedback?.gain, Math.min(DELAY_FB_CEILING, r.targetFeedback));
        } else if (voice.delayShaperEngaged) {
            // Release (shaper off or module disabled): restore the manual base only while the module is live.
            // A disabled module stays at wet 0 / feedback 0 so the released shaper cannot bleed the echo back in.
            const restoreWet = voice.delayEnabled ? (base.delayMix ?? 0) : 0;
            const inMuteRelease = now < (voice.delayTimeMuteUntil || 0);
            if (!inMuteRelease) glide(voice.delayWet?.gain, restoreWet);
            glide(voice.delayDry?.gain, 1 - restoreWet);
            this._setLiveTap(voice, 'targetFeedback', null);
            if (!inMuteRelease) glide(voice.delayFeedback?.gain, voice.delayEnabled ? (base.delayFb ?? 0) : 0);
        }
        voice.delayShaperEngaged = Boolean(dl && voice.delayEnabled);

        const pn = voice.panShaper;
        if (pn && voice.panEnabled) {
            const r = computePanSpatialOrbit(base.panOffset ?? 0, base.panDepth ?? 1, pn, tOf(pn), bpm);
            // Live strip follows the same corridor orbit the PCM renders (r.targetOffset is -1..1 inside [panLeft, panRight]).
            this._setLiveTap(voice, 'targetOffset', r.targetOffset);
            glide(voice.pannerNode?.pan, Math.max(-1, Math.min(1, (voice.mixerPan || 0) + r.targetOffset)));
        } else if (voice.panShaperEngaged) {
            this._setLiveTap(voice, 'targetOffset', null);
            this._applyVoicePan(voice);
        }
        voice.panShaperEngaged = Boolean(pn && voice.panEnabled);

        const dn = voice.densityShaper;
        if (dn && voice.densityEnabled) {
            const r = computeDensityRatchetPulse(base.gateDepth ?? 0.75, base.gateLen ?? 0.5, dn, tOf(dn), bpm);
            this._setLiveTap(voice, 'targetDepth', r.targetDepth);
            glide(voice.gateNode?.gain, ratchetClosedGain(r.targetDepth) * r.makeupGain);
        } else if (voice.densityShaperEngaged) {
            this._setLiveTap(voice, 'targetDepth', null);
            glide(voice.gateNode?.gain, 1.0);
        }
        voice.densityShaperEngaged = Boolean(dn && voice.densityEnabled);

        const pt = voice.pitchShaper;
        if (pt && voice.pitchEnabled) {
            const r = computePitchVocalGlide(base.pitchDepth ?? 0.5, base.pitchGlide ?? 0, pt, tOf(pt), bpm, voice.pitchGlideMode, phraseSecOf);
            this._setLiveTap(voice, 'detuneCents', r.detuneCents);
            glide(voice.sourceNode?.detune, r.detuneCents);
        } else if (voice.pitchShaperEngaged) {
            this._setLiveTap(voice, 'detuneCents', null);
            glide(voice.sourceNode?.detune, 0);
        }
        voice.pitchShaperEngaged = Boolean(pt && voice.pitchEnabled);
        if (!voice.pitchEnabled) this._enforcePitchMute(voice);
    }

    /**
     * 02 PITCH hard mute: when pitch.enabled is false the voice's base detune is forced to 0 so the strip never
     * keeps a stale excursion. Mod Lab CV on detune is additive and is untouched. Re-arms when pitch is enabled.
     */
    _enforcePitchMute(voice) {
        if (!voice) return;
        if (voice.pitchEnabled) { voice.pitchMuteZeroed = false; return; }
        const param = voice.sourceNode ? voice.sourceNode.detune : null;
        if (!param || voice.pitchMuteZeroed) return;
        const now = this.audioCtx ? this.audioCtx.currentTime : 0;
        if (typeof param.cancelScheduledValues === 'function') param.cancelScheduledValues(now);
        if (typeof param.setValueAtTime === 'function') param.setValueAtTime(0, now);
        else param.value = 0;
        voice.pitchMuteZeroed = true;
    }

    /** Current phrase-wrapped transport clock for the Sound Shaper (live and UI share this source). */
    getShaperClockSec() {
        const isPlaying = Boolean(this.isPlaying);
        if (!isPlaying || !this.audioCtx) return { isPlaying, timeSec: 0, elapsedSec: 0 };
        const loop = Math.max(0.25, this.phraseDurationSec || 8);
        const elapsed = this.audioCtx.currentTime - (this.playStartTime || 0);
        // timeSec is phrase-wrapped (pattern presets); elapsedSec is unwrapped (FREE WAVE sweeps across phrase wraps).
        return { isPlaying, timeSec: ((elapsed % loop) + loop) % loop, elapsedSec: Math.max(0, elapsed), phraseSec: loop };
    }

    /**
     * Live Sound Shaper on the 04 REVERB bus (WET | SIZE | DIFF | DAMP). Pure AudioParam ramps, no buffer work.
     * WET gates each voice's reverb send (wetLaw x reverbWetGain); DAMP log-sweeps the live damp filter (500 Hz..18 kHz); SIZE / DIFF apply a
     * subtle per-voice wet contour. Parks at the static anchor when the shaper is off, so static edits stay intact.
     */
    _applyLiveReverbShaper(timeSec) {
        if (!this.audioCtx || !this.wetGainNode || !this.reverbState) return;
        const rs = this.reverbState;
        const now = this.audioCtx.currentTime;
        const shaper = rs.shaper;
        const live = Boolean(rs.enable && shaper && shaper.enabled);
        const target = rs.shaperTarget || 'wet';
        const bpm = this.currentBpm || 120;
        const e = live ? reverbShaperExcursion(shaper, shaperTimeSec(shaper, timeSec), bpm) : 0;
        const TAU = 0.015;

        if (this.liveReverbDampFilter) {
            const lo = Math.log(500);
            const hi = Math.log(18000);
            const hz = live && target === 'highDamp'
                ? Math.exp(lo + (hi - lo) * e)
                : Math.max(500, Math.min(18000, rs.highDamp || 12000));
            this.liveReverbDampFilter.frequency.setTargetAtTime(hz, now, TAU);
        }

        const wetBase = rs.enable ? Math.pow(Math.max(0, Math.min(1, rs.wetRatio)), 1.35) : 0;
        // Master wet stays static: WET modulation is applied per voice below (the master reverb bus has no audible destination).
        this.wetGainNode.gain.setTargetAtTime(wetBase, now, TAU);

        // Per-voice 04 REVERB: each voice shapes its own send from its own track's wet law, shaper and damping.
        for (const voice of this.trackVoices.values()) {
            const vl = voice.reverbLive;
            if (!voice.reverbGain || !vl || !vl.enabled) continue;
            const vShaper = vl.shaper;
            const vLive = Boolean(vShaper && vShaper.enabled);
            const vTarget = vl.shaperTarget || 'wet';
            const vT = shaperTimeSec(vShaper, timeSec);
            const vE = vLive ? reverbShaperExcursion(vShaper, vT, bpm) : 0;
            // WET: this voice's send follows reverbWetGain (1 when off). wetLaw 0 (0%) stays silent since it multiplies through.
            const vWet = vLive && vTarget === 'wet' ? reverbWetGain(vShaper, vT, bpm) : 1;
            // SIZE / DIFF: subtle per-voice wet contour (+/- 25%), applied on top of this voice's static wet law.
            const contour = vLive && (vTarget === 'size' || vTarget === 'diffusion') ? 1 + 0.25 * (vE * 2 - 1) : 1;
            const dampHz = vLive && vTarget === 'highDamp'
                ? Math.exp(Math.log(500) + (Math.log(18000) - Math.log(500)) * vE)
                : Math.max(500, Math.min(18000, vl.highDamp || 12000));
            voice.reverbGain.gain.setTargetAtTime(Math.max(0, vl.wetLaw * contour * vWet), now, TAU);
            if (voice.reverbDampFilter) voice.reverbDampFilter.frequency.setTargetAtTime(dampHz, now, TAU);
        }
    }

    /** 30 ms control-rate modulator: runs only while the transport is playing (cleared in stop()). */
    _startShaperModulator() {
        if (this._shaperTimer) return;
        this._shaperTimer = setInterval(() => {
            if (!this.isPlaying || !this.audioCtx) return;
            const clock = this.getShaperClockSec();
            for (const [trackId, voice] of this.trackVoices.entries()) {
                if (voice._route !== 'live') continue;
                this._applyShaperFilterLive(voice, clock);
                this._applyModuleShaperLive(voice, clock);
                this._recordDspTap(trackId, voice);
            }
            this._applyLiveReverbShaper(clock);
        }, 20);
    }

    _stopShaperModulator() {
        if (this._shaperTimer) clearInterval(this._shaperTimer);
        this._shaperTimer = null;
    }

    /** Stores the live applied DSP target for one voice (null when the module is disengaged). */
    _setLiveTap(voice, key, value) {
        if (!voice) return;
        if (!voice.liveTap) voice.liveTap = {};
        voice.liveTap[key] = value;
    }

    /** DEV-only: pushes the armed track's live applied DSP value into the ring buffer (no-op when not capturing). */
    _recordDspTap(trackId, voice) {
        const tap = this._dspTap;
        if (!tap || tap.trackId !== trackId) return;
        const v = voice?.liveTap?.[tap.field];
        if (!Number.isFinite(v)) return;
        tap.buf[tap.head] = v;
        tap.head = (tap.head + 1) % tap.buf.length;
        tap.count = Math.min(tap.count + 1, tap.buf.length);
    }

    /**
     * DEV-only live DSP trajectory tap: samples the applied modulation target of the 20ms modulator for one track
     * (no melody/envelope content). Returns { samples, trackId, moduleKey, durationMs } in capture order.
     */
    async captureLiveDspTrajectory(moduleKey, durationMs = 1200, trackId = null) {
        if (!import.meta.env.DEV) return null;
        const field = this.constructor.DSP_TAP_FIELDS[moduleKey];
        if (!field) return null;
        const tid = trackId ?? this.trackVoices.keys().next().value ?? null;
        const capacity = this.constructor.DSP_TAP_CAPACITY;
        const tap = { trackId: tid, field, buf: new Float64Array(capacity), head: 0, count: 0 };
        this._dspTap = tap;
        await new Promise((resolve) => setTimeout(resolve, durationMs));
        this._dspTap = null;
        const n = tap.count;
        const start = (tap.head - n + capacity) % capacity;
        const samples = Array.from({ length: n }, (_, i) => tap.buf[(start + i) % capacity]);
        return { samples, trackId: tid, moduleKey, durationMs };
    }

    static DSP_TAP_FIELDS = { filter: 'targetFreqHz', pitch: 'detuneCents', overdrive: 'targetDrive', pan: 'targetOffset', density: 'targetDepth', delay: 'targetFeedback' };
    static DSP_TAP_CAPACITY = 256;

    _teardownModNodes(voice) {
        const mod = voice && voice.modNodes;
        if (!mod) return;
        (mod.cvSources || []).forEach((src) => {
            try { src.stop(); } catch (e) {}
            try { src.disconnect(); } catch (e) {}
        });
        Object.values(mod.bySource || {}).forEach((group) => {
            Object.values(group).forEach((g) => { try { g.disconnect(); } catch (e) {} });
        });
        voice.modNodes = { cvSource: null, cvSources: [], attenuverters: {}, bySource: {}, polarity: {}, signature: '' };
        voice.attenuverters = voice.modNodes.attenuverters;
        if (voice.filterNode && this.audioCtx) {
            try {
                voice.filterNode.frequency.cancelScheduledValues(0);
                voice.filterNode.frequency.setValueAtTime(voice.filterEnabled === false ? 20000 : (voice.drawerCutoff || 2500), this.audioCtx.currentTime);
            } catch (e) {}
        }
    }

    /**
     * Builds CV source -> attenuverter GainNode -> destination AudioParam for one voice.
     * Telemetry uses the active semantic vector; LFO 1 uses a sine at its metric rate.
     */
    _startVoiceMod(voice, track, startTime, seek) {
        this._teardownModNodes(voice);
        const matrix = track && track.modulationMatrix;
        if (!matrix || !this.audioCtx) return;
        const duration = (voice.buffer && voice.buffer.duration) || this.phraseDurationSec || 2;
        const mod = voice.modNodes;
        mod.signature = this._modSignature(matrix);

        const hasFltCutoff = ['telemetry', 'lfo1', 'lfo2', 'macro'].some((id) =>
            matrix[id] && Array.isArray(matrix[id].targets) &&
            matrix[id].targets.some((t) => t && !t.muted && String(t.dest).includes('FLT Cutoff'))
        );
        if (hasFltCutoff && voice.filterNode) {
            // Anchor the base cutoff to the track's Module 05 Drawer setting; CV only detunes around it
            const fm = track.mappingModules?.filter;
            voice.drawerCutoff = Math.max(20, Math.min(20000, Number(fm?.cutoff ?? 2500) || 2500));
            voice.filterNode.frequency.cancelScheduledValues(this.audioCtx.currentTime);
            voice.filterEnabled = fm?.enabled !== false;
            voice.filterNode.frequency.setValueAtTime(voice.filterEnabled ? voice.drawerCutoff : 20000, this.audioCtx.currentTime);
        }

        const activeSources = ['telemetry', 'lfo1', 'lfo2', 'macro'];
        if (!mod.cvBySource) mod.cvBySource = {};
        activeSources.forEach((sourceId) => {
            const src = matrix[sourceId];
            if (!src || !Array.isArray(src.targets)) return;
            const live = src.targets.filter((t) => t && this._modDestInfo(voice, t.dest));
            if (live.length === 0) return;

            const cvBuf = this._buildSourceCvBuffer(sourceId, src, track, duration);
            const cvSource = this.audioCtx.createBufferSource();
            cvSource.buffer = cvBuf;
            cvSource.loop = true;

            const polarity = src.polarity === 'invert' ? -1 : 1;
            mod.polarity[sourceId] = polarity;
            mod.bySource[sourceId] = {};
            live.forEach((t) => {
                const info = this._modDestInfo(voice, t.dest);
                const att = this.audioCtx.createGain();
                att.gain.value = (t.muted || this._isRackBypassed()) ? 0 : polarity * ((Number(t.depth) || 0) / 100) * info.scale;
                cvSource.connect(att);
                att.connect(info.param);
                mod.bySource[sourceId][t.dest] = att;
                if (!mod.attenuverters[t.dest]) mod.attenuverters[t.dest] = att;
                if (info.type === 'reverb-wet') {
                    const target = (t.muted || this._isRackBypassed()) ? 0 : polarity * ((Number(t.depth) || 0) / 100) * info.scale;
                    if (!mod.reverbDepth) mod.reverbDepth = {};
                    if (!mod.reverbDepth[sourceId]) mod.reverbDepth[sourceId] = {};
                    mod.reverbDepth[sourceId][t.dest] = target;
                    this._writeReverbModGain(voice, att, target, this.audioCtx.currentTime, null);
                }
            });

            cvSource.start(startTime, duration ? seek % duration : 0);
            mod.cvSources.push(cvSource);
            mod.cvBySource[sourceId] = cvSource;
            if (!mod.cvSource) mod.cvSource = cvSource;
        });

        // Apply baseline + throw maths (gate / cutoff / reverb / eq) identically to the live-depth path
        activeSources.forEach((sourceId) => {
            const src = matrix[sourceId];
            if (!src || !Array.isArray(src.targets) || !mod.bySource[sourceId]) return;
            src.targets.forEach((t) => {
                const info = t && this._modDestInfo(voice, t.dest);
                if (info && mod.bySource[sourceId][t.dest]) {
                    this.updateLiveModDepth(voice.trackId, t.dest, t.muted ? 0 : (Number(t.depth) || 0), sourceId);
                }
            });
        });
    }

    /**
     * Click-free live depth update (-100..100) of one attenuverter.
     * @param {string} [sourceId] 'telemetry' | 'lfo1'; omitted -> first attenuverter bound to destKey
     */
    /**
     * Returns true when the rack is bypassed (RAW mode). Used to zero all CV modulation.
     */
    _isRackBypassed() {
        return this._lastGlobalConfig?.rackBypassed === true;
    }

    /**
     * Refreshes every live CV attenuverter against the RAW state: RAW -> depth 0, FX -> stored depth.
     * Ignores any legacy `modulationMatrix` keys that are not routed to a live destination.
     */
    refreshLiveCvDepths() {
        if (!this.audioCtx) return false;
        const tracks = useAppStore.getState().tracks || [];
        this.trackVoices.forEach((voice) => {
            const track = tracks.find((t) => String(t.id) === String(voice.trackId));
            const matrix = track && track.modulationMatrix;
            if (!matrix) return;
            ['telemetry', 'lfo1', 'lfo2', 'macro'].forEach((sourceId) => {
                const src = matrix[sourceId];
                if (!src || !Array.isArray(src.targets)) return;
                src.targets.forEach((t) => {
                    if (!t || !this._modDestInfo(voice, t.dest)) return;
                    this.updateLiveModDepth(voice.trackId, t.dest, t.muted ? 0 : (Number(t.depth) || 0), sourceId);
                });
            });
        });
        return true;
    }

    updateLiveModDepth(trackId, destKey, depth, sourceId = 'telemetry') {
        if (!this.audioCtx) return false;
        const voice = this.trackVoices.get(trackId) || this.trackVoices.get(Number(trackId)) || this.trackVoices.get(String(trackId));
        if (!voice) return false;
        const info = this._modDestInfo(voice, destKey);
        if (!info) return false;

        const now = this.audioCtx.currentTime;
        const depthNum = this._isRackBypassed() ? 0 : (Number(depth) || 0);


        if (!voice.modNodes) voice.modNodes = { cvSource: null, cvSources: [], attenuverters: {}, bySource: {}, polarity: {}, signature: '' };
        const mod = voice.modNodes;
        if (!mod.bySource) mod.bySource = {};
        if (!mod.cvBySource) mod.cvBySource = {};
        if (!mod.polarity) mod.polarity = {};
        if (!mod.attenuverters) mod.attenuverters = {};
        if (!mod.bySource[sourceId]) mod.bySource[sourceId] = {};

        let attNode = mod.bySource[sourceId][destKey];
        if (!attNode) {
            // Hot-plug: spawn the CV source (if missing) and a new attenuverter on the fly
            let cvSource = mod.cvBySource[sourceId];
            if (!cvSource) {
                const duration = (voice.buffer && voice.buffer.duration) || this.phraseDurationSec || 4;
                const trk = this._getModTrack(voice.trackId);
                const cvBuf = this._buildSourceCvBuffer(sourceId, trk?.modulationMatrix?.[sourceId], trk, duration);
                cvSource = this.audioCtx.createBufferSource();
                cvSource.buffer = cvBuf;
                cvSource.loop = true;
                cvSource.start(now);
                mod.cvBySource[sourceId] = cvSource;
                mod.cvSources.push(cvSource);
                if (!mod.cvSource) mod.cvSource = cvSource;
            }
            attNode = this.audioCtx.createGain();
            attNode.gain.setValueAtTime(0, now);
            cvSource.connect(attNode);
            attNode.connect(info.param);
            mod.bySource[sourceId][destKey] = attNode;
            if (!mod.attenuverters[destKey]) mod.attenuverters[destKey] = attNode;
            if (!voice.attenuverters) voice.attenuverters = mod.attenuverters;
        }

        const polarity = mod.polarity[sourceId] || 1;
        const depthEff = polarity * depthNum;
        const stop = (p) => p.cancelScheduledValues(now);
        // Slew (ms) from the Lab -> smoothing time constant for every depth transition
        const tau = this._modSlewTau(voice.trackId, sourceId);

        // 00. DYNAMICS THRESHOLD (duck punch) / SCULPT VCA (transient shaping)
        if (info.type === 'comp-threshold') {
            // Sweeps threshold from -12 dB down to -48 dB at +100% depth
            const aDb = -(depthEff / 100) * info.scale;
            attNode.gain.cancelScheduledValues(now);
            attNode.gain.setTargetAtTime(aDb, now, tau);
            if (voice.dynComp) {
                // Aggressive 16:1 ratio when modulation is active
                const targetRatio = Math.abs(depthNum) > 2 ? 16 : 1;
                voice.dynComp.ratio.cancelScheduledValues(now);
                voice.dynComp.ratio.setTargetAtTime(targetRatio, now, tau);
            }
            return true;
        }

        // 0. REVERB WET BLOOM / EQ MID PRESENCE
        if (info.type === 'reverb-wet') {
            // Send-gated: the target is stored for re-gating; a closed send (disabled or 0% mix) drives the CV to 0.
            const target = Math.max(0, Math.min(1.0, depthEff / 100));
            if (!mod.reverbDepth) mod.reverbDepth = {};
            if (!mod.reverbDepth[sourceId]) mod.reverbDepth[sourceId] = {};
            mod.reverbDepth[sourceId][destKey] = target;
            this._writeReverbModGain(voice, attNode, target, now, tau);
            return true;
        }
        if (info.type === 'eq-gain') {
            // Sweeps mid presence by up to +/- 12 dB
            const targetDb = (depthEff / 100) * 12.0;
            attNode.gain.cancelScheduledValues(now);
            attNode.gain.setTargetAtTime(targetDb, now, tau);
            return true;
        }

        // 0b. OVERDRIVE DRIVE / DELAY / PITCH: additive CV around the strip's baseline values
        if (info.type === 'drive-gain') {
            // Baseline 1.0; positive depth pushes gain up to +1.5
            const driveAdd = (depthEff / 100) * 1.5;
            attNode.gain.cancelScheduledValues(now);
            attNode.gain.setTargetAtTime(driveAdd, now, tau);
            return true;
        }
        if (info.type === 'delay-fb') {
            // Scaled and clamped: base + CV peak never exceeds 0.88 (no runaway self-oscillation)
            const fbAdd = Math.max(-0.4, Math.min(0.4, (depthEff / 100) * 0.35));
            const baseFb = Number.isFinite(voice.baseDelayFb) ? voice.baseDelayFb : 0.25;
            const fbBase = Math.max(0, Math.min(baseFb, 0.88 - Math.abs(fbAdd)));
            voice.delayFeedback.gain.cancelScheduledValues(now);
            voice.delayFeedback.gain.setTargetAtTime(fbBase, now, tau);
            attNode.gain.cancelScheduledValues(now);
            attNode.gain.setTargetAtTime(fbAdd, now, tau);
            return true;
        }
        if (info.type === 'delay-time') {
            const timeMod = (depthEff / 100) * 0.25;
            attNode.gain.cancelScheduledValues(now);
            attNode.gain.setTargetAtTime(timeMod, now, tau);
            return true;
        }
        if (info.type === 'pitch-cents') {
            const centsMod = (depthEff / 100) * 400;
            attNode.gain.cancelScheduledValues(now);
            attNode.gain.setTargetAtTime(centsMod, now, tau);
            return true;
        }

        // 1. RHYTHM GATE (VCA stutter / chop): full-throw between nominal volume and silence
        if (info.type === 'gate') {
            // Dedicated gate VCA (voice.gateNode): the mixer fader (gainNode) is never touched here
            stop(voice.gateNode.gain);
            stop(attNode.gain);
            if (Math.abs(depthNum) > 2) {
                if (depthEff > 0) {
                    // Baseline drops toward an audible 30% groove floor; each CV pulse spikes back open to 100%
                    const baseline = Math.max(0.3, 1 - (depthEff / 100));
                    voice.gateNode.gain.setTargetAtTime(baseline, now, tau);
                    attNode.gain.setTargetAtTime((depthEff / 100) * (1 - baseline), now, tau);
                } else {
                    // Ducking: baseline at unity; each CV pulse ducks gain downward
                    voice.gateNode.gain.setTargetAtTime(1.0, now, tau);
                    attNode.gain.setTargetAtTime((depthEff / 100) * 0.9, now, tau);
                }
            } else {
                // Neutral pass-through
                voice.gateNode.gain.setTargetAtTime(1.0, now, tau);
                attNode.gain.setTargetAtTime(0, now, tau);
            }
            return true;
        }

        // 2. FILTER CUTOFF: base frequency stays at the Drawer cutoff; CV detunes it smoothly (+/-3600 cents)
        if (info.type === 'filter-detune') {
            // Clamp negative throw to -2400 cents so the filter stays in the audible musical range
            const detuneScale = depthEff < 0 ? 2400 : info.scale;
            const targetDetuneCents = (depthEff / 100) * detuneScale;
            attNode.gain.cancelScheduledValues(now);
            attNode.gain.setTargetAtTime(targetDetuneCents, now, tau);
            return true;
        }

        // 3. PAN & RESONANCE
        const targetGain = (depthEff / 100) * info.scale;
        attNode.gain.cancelScheduledValues(now);
        attNode.gain.setTargetAtTime(targetGain, now, tau);
        return true;
    }

    /* === [MODULE: NATIVE CV MODULATION] END === */

    _disposeVoice(voice) {
        this._stopVoiceSource(voice);
        this._teardownPitchDry(voice);
        if (voice.pitchWetGain) { try { voice.pitchWetGain.disconnect(); } catch (e) {} voice.pitchWetGain = null; }
        [
            voice.filterNode, voice.preDriveGain, voice.preHpf, voice.midFocusEq, voice.driveNode, voice.postLpf, voice.eqLow, voice.eqLowMid, voice.eqMid, voice.eqHighMid, voice.eqHigh,
            voice.dynComp, voice.tiltLow, voice.tiltHigh, voice.dryTiltLow, voice.dryTiltHigh,
            voice.delayIn, voice.delayDry, voice.delayNode, voice.delayFeedback, voice.delayWet, voice.delayOut,
            voice.reverbIn, voice.reverbDry, voice.reverbConvolver, voice.reverbDampFilter, voice.reverbGain, voice.reverbOut,
            voice.gateNode, voice.pannerNode, voice.gainNode, voice.analyser
        ].filter(Boolean).forEach((n) => { try { n.disconnect(); } catch (e) {} });
        ['preDriveGain', 'dynComp', 'delayIn', 'delayDry', 'delayNode', 'delayFeedback', 'delayWet', 'delayOut'].forEach((k) => { voice[k] = null; });
    }

    /** Pushes volume / pan / mute / solo of the given tracks onto their strips (no buffer regeneration). */
    syncMixer(tracks, globalConfig = null) {
        if (!this.audioCtx) return;
        const list = Array.isArray(tracks) ? tracks : (tracks ? [tracks] : this.activeTracks);
        // If no globalConfig provided, try to read current state from the store
        if (!globalConfig) {
            try {
                const store = useAppStore.getState();
                globalConfig = store.getConfigSnapshot ? store.getConfigSnapshot() : null;
            } catch (e) {
                // Store not available (e.g., in tests); fall back to _lastGlobalConfig
            }
        }
        list.forEach((t) => {
            const voice = this.trackVoices.get(t.id);
            if (voice) this._syncVoiceFromTrack(voice, t, globalConfig);
        });
        this._refreshVoiceGains();
    }

    /**
     * Real-time modulation dispatch to the exact nodes of one track strip.
     *   pan     -> pannerNode.pan.value        (val in mixer range -50..50)
     *   filter  -> filterNode.frequency / Q    (paramKey: cutoff | resonance)
     *   volume  -> gainNode.gain.value         (moduleName 'volume', or 'mixer' + 'volume'; val 0..100)
     *   mixer   -> mute / solo / pan / volume
     *   overdrive / eq -> driveNode.curve / eqLow|eqMid|eqHigh.gain
     * Returns true when a node was updated.
     */
    updateLiveParam(trackId, moduleName, paramKey, val) {
        // DRY/WET header mix (02 PITCH / 05 FILTER / 08 PAN / 09 RHYTHM): glide the live dry/wet tap pair.
        if (paramKey === 'mix' && DSP_MIX_LIVE_MODULES.includes(moduleName)) {
            const voice = this.trackVoices.get(trackId);
            if (!voice || !this.audioCtx) return false;
            // 10 DELAY: a disabled delay keeps its wet tap at 0 (dry 1) regardless of the fader position.
            const gated = moduleName === 'delay' && voice.delayEnabled === false;
            const w = gated ? 0 : dspMixTaper(val);
            // 10 DELAY: the Sound Shaper base follows the DRY/WET fader (the user setting, never gated).
            if (moduleName === 'delay' && voice.shaperBase) voice.shaperBase.delayMix = dspMixTaper(val);
            this._applyMixTaps(voice, moduleName, w);
            return true;
        }
        // 05 FILTER cutoffHigh: corridor ceiling is consumed by the live modulator on its next tick.
        if (moduleName === 'filter' && paramKey === 'cutoffHigh') {
            const voice = this.trackVoices.get(trackId);
            if (!voice) return false;
            voice.drawerCutoffHigh = Math.max(20, Math.min(20000, Number(val) || 3400));
            return true;
        }
        if (!this.audioCtx) return false;
        const voice = this.trackVoices.get(trackId);
        if (!voice) return false;
        const num = Number(val);

        // 04 REVERB enable toggle: flush the per-voice wet send to 0 immediately when disabled (no baked tail bleed).
        if (moduleName === 'reverb' && paramKey === 'enabled') {
            const on = val !== false && val !== 'false' && val !== 0;
            voice.reverbEnabled = on;
            if (voice.reverbLive) voice.reverbLive.enabled = on;
            if (!on && voice.reverbGain) {
                const tRv = this.audioCtx.currentTime;
                voice.reverbGain.gain.cancelScheduledValues(tRv);
                voice.reverbGain.gain.setValueAtTime(0, tRv);
            }
            return true;
        }
        if (moduleName === 'pitch') {
            // 02 PITCH hard mute: enabled=false clears live detune; while disabled, values are stored only (never applied to detune).
            if (paramKey === 'enabled') {
                voice.pitchEnabled = val !== false && val !== 'false' && val !== 0;
                this._enforcePitchMute(voice);
                return true;
            }
            if (!voice.pitchEnabled) {
                voice.pitchStored = voice.pitchStored || {};
                voice.pitchStored[paramKey] = val;
                return true;
            }
            return false;
        }

        if (moduleName === 'pan') {
            // Only 'offset' (-100..100) moves the strip; depth / mode / spread / orbit are PCM-side
            // trajectory settings (or non-numeric) and must never reach the StereoPannerNode.
            if (paramKey !== 'panCenter') return false;
            voice.panOffset = this._panToNode(num / 2);
            this._applyVoicePan(voice);
            return true;
        }

        if (moduleName === 'mixer' && paramKey === 'pan') {
            voice.mixerPan = this._panToNode(num);
            this._applyVoicePan(voice);
            return true;
        }

        if (moduleName === 'filter') {
            if (paramKey === 'mode') {
                const mode = String(val).toLowerCase();
                if (!['lowpass', 'bandpass', 'highpass'].includes(mode)) return false;
                voice.filterNode.type = mode;
                return true;
            }
            if (paramKey === 'enabled') {
                const on = val !== false && val !== 'false' && val !== 0;
                voice.filterEnabled = on;
                voice.filterNode.frequency.setTargetAtTime(on ? (voice.drawerCutoff || 2500) : 20000, this.audioCtx.currentTime, 0.02);
                voice.filterNode.Q.setTargetAtTime(on ? Math.max(1.2, voice.filterNode.Q.value) : 0, this.audioCtx.currentTime, 0.02);
                return true;
            }
            if (paramKey === 'cutoff') {
                voice.drawerCutoff = Math.max(20, Math.min(20000, num));
                if (voice.filterEnabled !== false) {
                    voice.filterNode.frequency.setTargetAtTime(voice.drawerCutoff, this.audioCtx.currentTime, 0.02);
                }
                return true;
            }
            if (paramKey === 'resonance') {
                voice.filterNode.Q.setTargetAtTime(Math.max(0.5, num), this.audioCtx.currentTime, 0.02);
                return true;
            }
            return false;
        }

        if (moduleName === 'volume' || (moduleName === 'mixer' && paramKey === 'volume')) {
            voice.mixer.volume = Math.max(0, Math.min(2, num / 100));
            this._refreshVoiceGains();
            return true;
        }

        if (moduleName === 'mixer' && (paramKey === 'mute' || paramKey === 'solo')) {
            voice.mixer[paramKey] = Boolean(val);
            this._refreshVoiceGains();
            return true;
        }

        if (moduleName === 'overdrive' && paramKey === 'driveMin') {
            voice.driveNode.curve = this._makeDriveCurve(num / 100, voice.overdriveMode, Number(voice.shaperBase?.warmth) || 0);
            return true;
        }

        if (moduleName === 'eq' && voice.eqNodes && voice.eqNodes[paramKey]) {
            voice.eqGains = voice.eqGains || {};
            voice.eqGains[paramKey] = Math.max(-24, Math.min(24, num));
            this._applyVoiceEq(voice);
            return true;
        }

        if (moduleName === 'eq' && paramKey === 'topology') {
            voice.eqTopology = ['api', 'baxandall', 'pultec'].includes(val) ? val : 'api';
            this._applyVoiceEq(voice);
            return true;
        }

        return false;
    }

    /**
     * Keeps topology-dependent Q on the strip's 5 biquads (mirrors eq-engine.updateEQTopology) but holds
     * every band at 0 dB: the EQ curve is rendered into the per-track PCM (_applyPCMEq), so processing it
     * live as well would apply it twice.
     */
    _applyVoiceEq(voice) {
        const gains = voice.eqGains || {};
        ['low', 'lowMid', 'mid', 'highMid', 'high'].forEach((band) => {
            const node = voice.eqNodes[band];
            const g = gains[band] || 0;
            let q = 1.0;
            switch (voice.eqTopology) {
                case 'baxandall': q = 0.45; break;
                case 'pultec': q = g >= 0 ? 0.75 : 2.2; break;
                default: q = Math.max(0.55, 0.55 + Math.abs(g) * 0.12); // api
            }
            // PCM EQ is active: strip stays flat (no double processing); lowMid carries only the Harmonic Warmth body shelf.
            this._setParam(node.gain, band === 'lowMid' ? (voice.warmthShelfDb || 0) : 0);
            this._setParam(node.Q, q);
        });
    }

    /* === [MODULE: TRACK CHANNEL STRIPS] END === */

    /* === [MODULE: PER-TRACK PCM GENERATION] START === */

    /** Persistent per-track offline render state (scratch arrays + smoothed DSP/reverb state). */
    _getRenderState(trackId) {
        const size = this.audioDataSize;
        let st = this._renderStates.get(trackId);
        if (!st) {
            st = {
                dspState: JSON.parse(JSON.stringify(DSP_STATE_TEMPLATE)),
                reverbState: {
                    enable: true, mode: 'freeverb', decaySec: 2.0, dampHz: 6000.0,
                    wetRatio: 0.3, irPreDelay: 0, irEngine: null, baked: false
                },
                currentDataType: this.currentDataType,
                audioDataSize: 0,
                totalBars: this.totalBars,
                audioData: null, audioDataL: null, audioDataR: null, telemetryData: null
            };
            this._renderStates.set(trackId, st);
        }
        st.audioDataSize = size;
        st.totalBars = this.totalBars;
        if (!st.audioData || st.audioData.length !== size) {
            st.audioData = new Float32Array(size);
            st.audioDataL = new Float32Array(size);
            st.audioDataR = new Float32Array(size);
            st.telemetryData = new Float32Array(size);
        }
        return st;
    }

    /**
     * Resolves the per-track view of the global config snapshot. A track's pitch / density / reverb
     * mapping module overrides the matching global key only when it defines that key; the global
     * mapPitch / mapDensity toggles still gate the effect, so Column 2 behaviour is unchanged.
     * Every other key (velocity, filter, overdrive, eq, pan, sculpt, spatial) passes through
     * untouched so the existing DSP math is not altered.
     */
    /**
     * Pre/Post RMS energy anchor. Measures power before `processFn`, runs it in place, then scales the
     * result so its RMS matches the input (clamped to +/- maxDb). bufR may be null (mono).
     * If processFn is async the anchor is applied after it resolves and a Promise is returned.
     */
    _applyRMSAnchor(bufL, bufR, processFn, maxDb = 6) {
        const N = bufL.length;
        const calcPower = (a, b) => {
            let s = 0;
            for (let i = 0; i < N; i++) s += a[i] * a[i] + (b ? b[i] * b[i] : 0);
            return s / (b ? 2 * N : N);
        };
        const pre = calcPower(bufL, bufR);
        const finish = () => {
            const post = calcPower(bufL, bufR);
            let g = 1;
            if (pre > 1e-10 && post > 1e-10) {
                g = Math.sqrt(pre / post);
                const lim = Math.pow(10, maxDb / 20); // +/-6 dB clamp
                g = Math.max(1 / lim, Math.min(lim, g));
            }
            if (g !== 1) {
                for (let i = 0; i < N; i++) {
                    bufL[i] *= g;
                    if (bufR) bufR[i] *= g;
                }
            }
        };
        const result = processFn(bufL, bufR);
        if (result && typeof result.then === 'function') return result.then(finish);
        finish();
        return undefined;
    }

    /**
     * Offline 5-band EQ (RBJ Audio EQ Cookbook, Float64 math) rendered into the stereo PCM so live
     * playback and WAV export share the exact same curve. Band gains are applied 1:1 in dB.
     * Two passes over the loop: the first settles the IIR state at the loop boundary, the second writes.
     */
    _applyPCMEq(bufL, bufR, N, config) {
        if (!config || !config.enableEQ || !config.eqBands) return;
        const bands = [
            { type: 'lowshelf', f: 60, g: Number(config.eqBands.low) || 0 },
            { type: 'peaking', f: 250, g: Number(config.eqBands.lowMid) || 0 },
            { type: 'peaking', f: 1000, g: Number(config.eqBands.mid) || 0 },
            { type: 'peaking', f: 4000, g: Number(config.eqBands.highMid) || 0 },
            { type: 'highshelf', f: 12000, g: Number(config.eqBands.high) || 0 }
        ].filter((b) => Math.abs(b.g) > 0.01);
        if (bands.length === 0 || N < 2) return;

        const fs = 44100;
        const topology = config.eqTopology;
        const coeffs = bands.map((b) => {
            const gain = Math.max(-24, Math.min(24, b.g));
            let q;
            switch (topology) {
                case 'baxandall': q = 0.45; break;
                case 'pultec': q = gain >= 0 ? 0.75 : 2.2; break;
                default: q = Math.max(0.55, 0.55 + Math.abs(gain) * 0.12); // api
            }
            const A = Math.pow(10, gain / 40);
            const w0 = 2 * Math.PI * b.f / fs;
            const cosw = Math.cos(w0);
            const sinw = Math.sin(w0);
            let b0, b1, b2, a0, a1, a2;
            if (b.type === 'peaking') {
                const alpha = sinw / (2 * q);
                b0 = 1 + alpha * A; b1 = -2 * cosw; b2 = 1 - alpha * A;
                a0 = 1 + alpha / A; a1 = -2 * cosw; a2 = 1 - alpha / A;
            } else {
                // Shelf slope S = 1 (matches the Web Audio shelf, which ignores Q)
                const alpha = (sinw / 2) * Math.SQRT2;
                const tsa = 2 * Math.sqrt(A) * alpha;
                if (b.type === 'lowshelf') {
                    b0 = A * ((A + 1) - (A - 1) * cosw + tsa);
                    b1 = 2 * A * ((A - 1) - (A + 1) * cosw);
                    b2 = A * ((A + 1) - (A - 1) * cosw - tsa);
                    a0 = (A + 1) + (A - 1) * cosw + tsa;
                    a1 = -2 * ((A - 1) + (A + 1) * cosw);
                    a2 = (A + 1) + (A - 1) * cosw - tsa;
                } else {
                    b0 = A * ((A + 1) + (A - 1) * cosw + tsa);
                    b1 = -2 * A * ((A - 1) + (A + 1) * cosw);
                    b2 = A * ((A + 1) + (A - 1) * cosw - tsa);
                    a0 = (A + 1) - (A - 1) * cosw + tsa;
                    a1 = 2 * ((A - 1) - (A + 1) * cosw);
                    a2 = (A + 1) - (A - 1) * cosw - tsa;
                }
            }
            return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
        });

        const runChannel = (buf) => {
            const nb = coeffs.length;
            const z1 = new Float64Array(nb);
            const z2 = new Float64Array(nb);
            for (let pass = 0; pass < 2; pass++) {
                const write = pass === 1;
                for (let i = 0; i < N; i++) {
                    let x = buf[i];
                    for (let k = 0; k < nb; k++) {
                        const c = coeffs[k];
                        const y = c.b0 * x + z1[k];
                        z1[k] = c.b1 * x - c.a1 * y + z2[k];
                        z2[k] = c.b2 * x - c.a2 * y;
                        x = y;
                    }
                    if (write) buf[i] = x;
                }
            }
        };
        runChannel(bufL);
        runChannel(bufR);
    }

    _buildTrackConfig(track, globalConfig) {
        const cfg = { ...(globalConfig || {}) };
        const mm = track.mappingModules || {};

        // Preserve C0 Conductor scale before any track pitch module overrides (for RAW parity)
        cfg.conductorScale = globalConfig?.scale || 'cMajor';

        const pm = mm.pitch;
        if (pm) {
            // The track module is the source of truth for the on/off state (Column 2 no longer
            // writes the legacy global pitch slice)
            if (pm.scale !== undefined) cfg.scale = pm.scale;
            if (pm.depth !== undefined) cfg.pitchDepth = Number(pm.depth);
            if (pm.snap !== undefined) cfg.pitchSnap = Number(pm.snap);
            if (pm.glide !== undefined) cfg.pitchGlide = Number(pm.glide);
            // register is in octaves (2^register); coarse (semitones) + fine (cents) detune on top
            const baseRegister = pm.register !== undefined ? Number(pm.register) : Number(cfg.pitchRegister || 0);
            const detuneSemis = Number(pm.coarse || 0) + (Number(pm.fine || 0) / 100);
            cfg.pitchRegister = baseRegister + (detuneSemis / 12);
        }

        const dm = mm.density;
        if (dm) {
            if (dm.depth !== undefined) cfg.denseDepth = Number(dm.depth);
            if (dm.grid !== undefined) cfg.denseGrid = Number(dm.grid);
            if (dm.gate !== undefined) cfg.denseGate = Number(dm.gate);
            if (dm.thresh !== undefined) cfg.denseThresh = Number(dm.thresh);
            if (dm.shift !== undefined) cfg.denseShift = Number(dm.shift);
            // One-Click Groove: 8-step pattern + micro-slice count (inactive when all 'normal' and slices 0)
            cfg.denseGrooveSteps = normalizeGrooveSteps(dm.grooveSteps);
            cfg.denseGrooveSlices = normalizeGrooveSlices(dm.grooveSlices);
        }

        // Dynamics (velocity): the track module replaces the dead legacy global velocity slice
        const vm = mm.velocity;
        if (vm) {
            cfg.velTopology = ['saturation', 'transient', 'expander'].includes(vm.mode) ? vm.mode : 'expander';
            cfg.velDepth = Number(vm.depth ?? 100);
            cfg.velFloor = Number(vm.floor ?? 0);
            cfg.velCurve = Number(vm.curve ?? 0);
            cfg.velSmooth = Number(vm.smooth ?? 0);
        }

        // Filter: module cutoff / resonance(Q) / depth / mode drive the in-render SVF
        const fm = mm.filter;
        if (fm) {
            cfg.filtType = ['lowpass', 'bandpass', 'highpass'].includes(fm.mode) ? fm.mode : 'lowpass';
            cfg.filtCutoff = 20000; // wide open: the drawer cutoff is applied by the live strip filter only
            cfg.filtRes = Number(fm.resonance ?? 1.5) * 10; // renderer divides by 10 -> Q
            cfg.filtDepth = 0; // offline PCM filtering bypassed: the live channel strip owns 100% of filtering
            // Live strip filter settings, used only to calibrate passband makeup gain (unity on engagement)
            cfg.filtDrawerCutoff = Math.max(20, Math.min(20000, Number(fm.cutoff ?? 2500) || 2500));
            cfg.filtCutoffHigh = Math.max(20, Math.min(20000, Number(fm.cutoffHigh ?? 3400) || 3400));
            cfg.filtDrawerQ = Math.max(1.2, Number(fm.resonance ?? 1.5) || 1.5);
        cfg.filtSoundShaper = fm.soundShaper?.enabled ? fm.soundShaper : null;
        cfg.filtPipSnap = Boolean(fm.pipSnap);
        }

        // Overdrive: per-track topology + parameters (enabled=false bypasses applyOverdrive)
        const om = mm.overdrive;
        if (om) {
            cfg.overdriveMode = resolveOverdriveMode(om.mode).id;
            cfg.overdriveDrive = Number(om.driveMin ?? 15);
            cfg.overdriveDriveMax = Number(om.driveMax ?? 85);
            cfg.overdriveTone = Number(om.tone ?? 800);
            cfg.overdriveWarmth = Number(om.warmth ?? 5) / 100;
            cfg.overdriveMix = Number(om.mix ?? 50);
        }

        // EQ: per-track 5-band state rendered into the PCM (WYSIWYG with WAV export)
        const eqm = mm.eq;
        if (eqm) {
            cfg.eqTopology = ['api', 'baxandall', 'pultec'].includes(eqm.topology) ? eqm.topology : 'api';
            cfg.eqBands = {
                low: Number(eqm.low) || 0,
                lowMid: Number(eqm.lowMid) || 0,
                mid: Number(eqm.mid) || 0,
                highMid: Number(eqm.highMid) || 0,
                high: Number(eqm.high) || 0
            };
        } else {
            cfg.eqBands = null;
        }

        // Delay: metric-synced time (beats at the current tempo), feedback and mix rendered into the PCM
        const dlm = mm.delay;
        const delayBeatMap = { '1/16': 0.25, '1/8': 0.5, '1/8D': 0.75, '1/4': 1.0, '1/2': 2.0 };
        cfg.delayBeats = delayBeatMap[dlm?.time] ?? 0.5;
        cfg.delayFeedback = Math.min(0.88, Math.max(0, Number(dlm?.feedback ?? 30) / 100));
        cfg.delayMix = dspMixTaper(dlm?.mix ?? 0);

        // Stereo field: trajectory mode + depth are rendered into the PCM. The static offset is applied
        // live on the channel strip (and by the export mixer), so it is excluded here to avoid doubling.
        const sm = mm.pan;
        if (sm) {
            const panL = Math.max(-100, Math.min(100, Number(sm.panLeft ?? -50)));
            const panR = Math.max(-100, Math.min(100, Number(sm.panRight ?? 50)));
            cfg.panDepth = Math.max(0, (panR - panL) / 2);
            cfg.panLeft = panL;
            cfg.panRight = panR;
            cfg.panMode = ['data', 'widen', 'orbit'].includes(sm.mode) ? sm.mode : 'data';
            cfg.panOffset = 0;
        }

        const rm = mm.reverb;
        if (rm) {
            cfg.reverbMode = resolveReverbMode(rm.mode);
            cfg.reverbPreset = cfg.reverbMode;
            cfg.reverbDecay = Number(rm.decay) || 2.0;
            const rmDamp = Number(rm.damping || rm.damp);
            cfg.reverbDamp = rmDamp > 100 ? Math.max(500, Math.min(20000, rmDamp)) : 6000;
            cfg.reverbWet = Math.max(0, Math.min(100, Number(rm.mix ?? 30))) / 100;
            cfg.irPreDelay = Number(rm.preDelay) || 0;
            // Per-track IR assignment (resolved against the IREngine buffer cache at render time)
            cfg.irId = track.mappingModules?.reverb?.irId || 'deep_space';
            cfg.irDamp = Number(rm.irDamp) || 20000;
            cfg.irReverse = Boolean(rm.irReverse);
            cfg.reverbSize = Number(rm.size ?? 35);
            cfg.reverbLowCut = Number(rm.lowCut ?? 150);
            cfg.reverbDiffusion = Number(rm.diffusion ?? 50);
            cfg.reverbHighDamp = Number(rm.highDamp ?? rm.damping ?? 12000);
            cfg.reverbDecay = Math.max(REVERB_DECAY_MIN_S, Math.min(REVERB_DECAY_MAX_S, Number(rm.decay) || 2.0));
            cfg.reverbPreDelay = Math.max(0, Math.min(250, Number(rm.preDelay) || 0));
            // SPACE BLOOM (Sound Shaper on 04 REVERB): wet send envelope, bypassed while RAW
            cfg.reverbShaper = globalConfig?.rackBypassed !== true && rm.enabled !== false && rm.soundShaper?.enabled ? rm.soundShaper : null;
            cfg.reverbShaperTarget = resolveReverbShaperTarget(globalConfig?.reverbShaperTarget ?? useAppStore.getState().reverbShaperTarget);
        }

        // Unified flag resolution (Master Bypass RAW == every module manually OFF). Per-module state in
        // the store is untouched, so toggling back restores the rack exactly.
        const flags = resolveTrackFlags(track, globalConfig);
        cfg.mapPitch = flags.pitch;
        cfg.mapVelocity = flags.mapVelocity;
        // 05 FILTER mix 0% === module disabled (offline parity with enabled=false: no isFiltMapped side effects)
        cfg.mapFilter = flags.filter && dspMixWet(mm.filter?.mix) > 0;
        // 09 RHYTHM mix 0% === module disabled (offline parity with enabled=false: static kinetic gate + RATCHET skipped)
        cfg.mapDensity = flags.density && dspMixWet(mm.density?.mix) > 0;
        cfg.enableOverdrive = flags.overdrive;
        cfg.enableEQ = flags.eq;
        cfg.enableDelay = flags.delay;
        cfg.enableReverb = flags.reverb;
        cfg.mapPan = flags.pan;
        // DRY/WET header mix per module (0..100, default 100 = fully wet; mix 100 keeps the v1.0 path)
        cfg.pitchMix = dspMixWet(mm.pitch?.mix);
        cfg.filterMix = dspMixWet(mm.filter?.mix);
        cfg.densityMix = dspMixWet(mm.density?.mix);
        // 11 ARPEGGIATOR: flag is RAW-forced off via resolveTrackFlags; params read only (C0 conductorScale/tempo consumed at render).
        cfg.mapArpeggiator = flags.arpeggiator && dspMixWet(mm.arpeggiator?.mix) > 0;
        cfg.arpParams = {
          direction: ['up', 'down', 'alt'].includes(mm.arpeggiator?.direction) ? mm.arpeggiator.direction : 'up',
          division: ARP_DIVISION_BEATS[mm.arpeggiator?.division] ? mm.arpeggiator.division : '1/16',
          steps: Math.max(2, Math.min(8, Math.round(Number(mm.arpeggiator?.steps) || 4))),
          cascade: Number(mm.arpeggiator?.cascade ?? 35),
          shimmer: Math.max(0, Math.min(100, Number(mm.arpeggiator?.shimmer) || 0)),
          timbre: Math.max(0, Math.min(100, Number(mm.arpeggiator?.timbre) || 0)),
          mix: dspMixWet(mm.arpeggiator?.mix),
        };
        cfg.panMix = dspMixWet(mm.pan?.mix);

        // Opt-in live-strip parity stages (off unless a module field / global config enables them,
        // so existing renders are unchanged). All forced off while the rack is bypassed.
        cfg.kineticGate = !flags.isBypassed && Boolean(mm.density?.kineticGate ?? cfg.kineticGate);
        // Sound Shaper offline parity (shaper ON only; static paths untouched when disabled)
        const shaperOn = (m) => (!flags.isBypassed && m?.enabled && m?.soundShaper?.enabled ? m.soundShaper : null);
        cfg.densityShaper = shaperOn(mm.density);
        cfg.pitchShaper = shaperOn(mm.pitch);
        cfg.pitchGlideMode = mm.pitch?.glideMode === 'step' ? 'step' : 'glide';
        cfg.overdriveShaper = shaperOn(mm.overdrive);
        cfg.delayShaper = shaperOn(mm.delay);
        cfg.panShaper = shaperOn(mm.pan);
        cfg.dynComp = !flags.isBypassed && Boolean(mm.velocity?.enabled);
        cfg.isBypassed = flags.isBypassed; // pass to _renderTrackPCM for RAW path decision
        // Vault / custom_* sanitized assets with every Zone C2 module idle (or [ RAW ]) share the Vault RAW calibration.
        const anyC2Active = TRACK_FLAG_MODULES.some((k) => Boolean(flags[k]));
        // Zone C1 EXCITER: non-harmonic exciters bypass the Vault RAW preview so they actually render (mirrors TerraSonic).
        const exciterMode = EXCITER_MODES.includes(track?.exciterMode) ? track.exciterMode : 'harmonic';
        cfg.vaultRawRoute = String(track?.dataType || '').startsWith('custom_') && !anyC2Active && exciterMode === 'harmonic';
        // Stock all-C2-off parity: a stock track with every C2 module idle and a harmonic exciter renders through the RAW
        // calibration (0.25 peak per channel). Derived only: cfg.isBypassed (the hard RAW relay) is untouched.
        // Effective idle matches the mix-0 == module-off convention used by mapPitch / mapFilter / mapDensity.
        const pitchLive = flags.pitch && dspMixWet(mm.pitch?.mix) > 0;
        const stockC2Live = pitchLive || TRACK_FLAG_MODULES.some((k) => k !== 'pitch' && Boolean(flags[k]));
        cfg.stockRawRoute = !cfg.isBypassed && !cfg.vaultRawRoute && !stockC2Live && exciterMode === 'harmonic';
        // C1 TILT holds across the RAW toggle whenever every C2 module on the track is idle (independent of rackBypassed).
        cfg.tiltC2Idle = isC2IdleTrack(track);
        // C1 TILT (-100..+100 %). RAW bypass is applied in _renderTrackPCM via isBypassed.
        cfg.tilt = Math.max(-100, Math.min(100, Number(track?.mixer?.tilt) || 0));
        // Zone C1 EXCITER: HARMONIC (default) is a bypass; the domain comes from the track's dataset category.
        cfg.exciterMode = exciterMode;
        cfg.exciterDomain = resolveExciterDomain(track?.dataType);
        
        // C2 Dynamics full parameter wiring (expander vs compressor topology, floor, depth, drive, smooth)
        if (cfg.dynComp && mm.velocity) {
            cfg.dynCompParams = {
                mode: mm.velocity.mode === 'compressor' ? 'compressor' : 'expander', // 'expander' or 'compressor'
                floor: Math.max(0, Math.min(100, Number(mm.velocity.floor ?? 0))),
                depth: Math.max(0, Math.min(100, Number(mm.velocity.depth ?? 100))),
                drive: Math.max(0, Math.min(100, Number(mm.velocity.drive ?? 0))),
                smooth: Math.max(1, Math.min(500, Number(mm.velocity.smooth ?? 10))) // ms
            };
        } else {
            cfg.dynCompParams = null;
        }

        // Pitch gate: when disabled / bypassed the native dataset frequency is untouched
        // (no octave multiplier, snap, glide, coarse / fine detune or depth bend).
        if (!flags.pitch) {
            cfg.pitchRegister = 0;
            cfg.pitchSnap = 0;
            cfg.pitchGlide = 0;
            cfg.pitchDepth = 0;
        }

        return cfg;
    }

    /**
     * Synthesizes one track's telemetry (selected by track.dataType) into a stereo AudioBuffer.
     * Pitch (scale / register / depth) and density modules are resolved via _buildTrackConfig and
     * fed to the unchanged frequency / timing / trigger math in _renderTrackPCM.
     */
    async generateTrackBuffer(track, globalConfig, renderOpts = null) {
        this.initAudioContext();
        this._compositeDirty = true;
        const cfg = this._buildTrackConfig(track, globalConfig);
        // Live playback buffers skip the offline reverb bake: the per-voice convolver is the sole live reverb.
        if (renderOpts && renderOpts.skipReverb) cfg.skipReverb = true;
        const st = this._getRenderState(track.id);
        // Hermetic isolation: fresh DSP state per render, so no 20 ms parameter smoothing (or any
        // other residual) from a previous render / sibling track can influence this track's PCM.
        const trackDspState = JSON.parse(JSON.stringify(DSP_STATE_TEMPLATE));
        st.dspState = trackDspState;
        st.currentDataType = track.dataType || this.currentDataType;

        // Custom ingests: hydrate the normalized samples from the IndexedDB vault before rendering.
        // Failure (missing record / vault unavailable) leaves customSamples null -> safe drone fallback.
        st.customSamples = null;
        const rawRecipe = { register: 'mid', quantize: 'continuous' };
        st.customRecipe = rawRecipe;
        st.rawAssetRecipe = null;
        st.customArchetype = normalizeArchetype(track.archetype, defaultArchetypeForId(st.currentDataType));
        st.customPeriodMs = clampPeriodMs(track.periodMs != null ? track.periodMs : defaultPeriodMsForId(st.currentDataType));
        // Registry stock targets render from their 1,024-point telemetryRegistry datapoints (same path as custom ingests).
        const stockSamples = getStockSamples(st.currentDataType);
        if (stockSamples) st.customSamples = stockSamples;
        if (st.currentDataType.startsWith('custom_')) {
            try {
                const rec = await getCustomDataset(track.dataType || st.currentDataType);
                st.customSamples = rec && rec.samples && rec.samples.length ? rec.samples : null;
                // Track-attached metadata.recipe (assigned from Vault) is the fallback when the vault record is absent.
                const trackRecipe = track?.metadata?.recipe || null;
                // User Vault custom assets keep their saved metadata.recipe (register / floorHz / ceilHz) even when
                // bypassed, so [ RAW ] plays the Prepared (Sanitized) sound. Factory Stock never reaches this branch.
                const isCustomAsset = Boolean(track?.metadata?.isCustom || rec?.metadata?.isCustom || String(track?.dataType || '').startsWith('custom_') || st.currentDataType.startsWith('custom_'));
                const savedRecipe = rec?.metadata?.recipe || trackRecipe;
                st.customRecipe = savedRecipe || rawRecipe;
                st.rawAssetRecipe = isCustomAsset && savedRecipe ? savedRecipe : null;
                // Archetype: track-level override wins, then the dataset's stored value, else single-shot sweep.
                st.customArchetype = normalizeArchetype(track.archetype, normalizeArchetype(rec?.metadata?.archetype));
                st.customPeriodMs = clampPeriodMs(track.periodMs != null ? track.periodMs : rec?.metadata?.periodMs);
                if (!st.customSamples) {
                    console.error(`[SynthEngine] Dataset fetch failed: ${st.currentDataType} has no samples in the vault`);
                }
            } catch (err) {
                console.error('[SynthEngine] Dataset fetch error:', err, 'dataType:', st.currentDataType);
            }
        }

        const pitchMix = cfg.mapPitch ? dspMixWet(cfg.pitchMix) : 100;
        // Identical inputs (every field except pitch.mix) reuse the cached shifted render: a DRY/WET-only edit re-blends.
        const pitchSig = cfg.mapPitch ? this._pitchRawSignature(track, cfg, st) : null;
        // Pre-shaper cache: synthesis is keyed without the post-shaper inputs (pitch shaper incl. signed depth, mix).
        const preSig = cfg.mapPitch ? this._pitchPreShaperSignature(track, cfg, st) : null;
        if (preSig && st.pitchPreShaperCache && st.pitchPreShaperCache.sig === preSig) {
            this._restorePreShaperState(st, st.pitchPreShaperCache.snap);
            const hitExciterDspMode = (cfg.exciterMode && cfg.exciterMode !== 'harmonic' && EXCITER_MODES.includes(cfg.exciterMode)) ? cfg.exciterMode : undefined;
            await this._renderTrackPostShaperPCM(st, cfg, hitExciterDspMode);
            const prevDry = st.pitchRawCache && st.pitchRawCache.dryKey === preSig ? st.pitchRawCache.dry : null;
            st.pitchRawCache = pitchSig ? { sig: pitchSig, dryKey: preSig, wet: this._snapshotPitchWet(st), dry: prevDry } : null;
        } else if (pitchSig && st.pitchRawCache && st.pitchRawCache.sig === pitchSig) {
            this._restorePitchWet(st, st.pitchRawCache.wet);
        } else {
            st.pitchPreShaperCache = null;
            st.pitchPreShaperSig = preSig;
            try {
                await this._renderTrackPCM(st, cfg);
            } finally {
                st.pitchPreShaperSig = null;
            }
            st.pitchRawCache = pitchSig ? { sig: pitchSig, dryKey: preSig, wet: this._snapshotPitchWet(st), dry: null } : null;
        }
        const pitchDry = (cfg.mapPitch && pitchMix < 100) ? await this._renderPitchDryPCM(st, cfg, pitchMix) : null;

        const buffer = this.audioCtx.createBuffer(2, st.audioDataSize, 44100);
        buffer.getChannelData(0).set(st.audioDataL);
        buffer.getChannelData(1).set(st.audioDataR);
        if (pitchDry) {
            const dryBuffer = this.audioCtx.createBuffer(2, st.audioDataSize, 44100);
            dryBuffer.getChannelData(0).set(pitchDry.l);
            dryBuffer.getChannelData(1).set(pitchDry.r);
            buffer.pitchDryBuffer = dryBuffer;
        }
        
        return buffer;
    }

    /**
     * Renders every track in parallel and stores each AudioBuffer on its channel strip.
     * Accepts an array of tracks, a single track object, or (legacy) a dataType string.
     * globalConfig.selectedTrackId (optional) picks the track mirrored into the legacy
     * audioData / audioDataL / audioDataR / telemetryData fields used by the visualizer and exporters.
     */
    async generateCosmicData(tracks, globalConfig) {
        this._cosmicPending = (this._cosmicPending || 0) + 1;
        try {
            return await this._generateCosmicDataInner(tracks, globalConfig);
        } finally {
            this._cosmicPending = Math.max(0, (this._cosmicPending || 1) - 1);
        }
    }

    async _generateCosmicDataInner(tracks, globalConfig) {
        let list;
        if (Array.isArray(tracks)) {
            list = tracks;
        } else if (tracks && typeof tracks === 'object') {
            list = [tracks];
        } else {
            list = [{ id: '__legacy__', dataType: tracks || this.currentDataType, mixer: {}, mappingModules: {} }];
        }
        this.initAudioContext();

        // Retire strips / render state of removed tracks
        const liveIds = new Set(list.map((t) => t.id));
        for (const [id, voice] of this.trackVoices) {
            if (!liveIds.has(id)) {
                this._disposeVoice(voice);
                this.trackVoices.delete(id);
            }
        }
        for (const id of [...this._renderStates.keys()]) {
            if (!liveIds.has(id)) this._renderStates.delete(id);
        }

        // Active-track-first: render the selected track alone, publish its PCM so the visualizer paints the
        // real waveform once, then render the background tracks in the same batch.
        const primaryId = (globalConfig && globalConfig.selectedTrackId) || (list[0] && list[0].id);
        const primaryIdx = Math.max(0, list.findIndex((t) => t.id === primaryId));
        const liveOpts = { skipReverb: true };
        const primaryFresh = list.length > 0 ? await this.generateTrackBuffer(list[primaryIdx], globalConfig, liveOpts) : null;
        // Background tracks render one at a time, yielding a macrotask before each render so multi-track
        // presets (16 bars @ 40 BPM) never hold the UI thread for the full batch.
        const backgroundFresh = [];
        for (let idx = 0; idx < list.length; idx++) {
            if (idx === primaryIdx) { backgroundFresh.push(null); continue; }
            await new Promise((resolve) => setTimeout(resolve, 0));
            backgroundFresh.push(await this.generateTrackBuffer(list[idx], globalConfig, liveOpts));
        }
        const results = backgroundFresh.map((b, idx) => (idx === primaryIdx ? primaryFresh : b));


        // Mute / solo can change while the render is in flight. The pre-await `list` snapshot is stale,
        // so re-read each strip's mixer from the live store before applying it (the store is the source of truth).
        const liveById = new Map(useAppStore.getState().tracks.map((t) => [t.id, t]));
        list.forEach((track, idx) => {
            const voice = this.trackVoices.get(track.id) || this.createTrackChannelStrip(track.id, track);
            const fresh = results[idx];
            if (voice.buffer && voice.buffer.length === fresh.length) {
                // Same length: overwrite in place so a playing source hot-swaps without a restart
                voice.buffer.copyToChannel(fresh.getChannelData(0), 0);
                voice.buffer.copyToChannel(fresh.getChannelData(1), 1);
            } else {
                voice.buffer = fresh;
            }
            this._commitPitchDryBuffer(voice, fresh);
            const live = liveById.get(track.id) || track;
            this._syncVoiceFromTrack(voice, { ...track, mixer: live.mixer ?? track.mixer }, globalConfig);
        });
        this._refreshVoiceGains();
        this.waveformVersion++;
        // Active track PCM is committed: the visualizer leaves the analytical preview and paints the real waveform once.
        this._presetPreviewActive = false;
        this.activeTracks = list;

        // Mirror the primary track into the legacy single-track fields
        const primary = list.find((t) => t.id === (globalConfig && globalConfig.selectedTrackId)) || list[0];
        const pst = primary ? this._renderStates.get(primary.id) : null;
        if (pst) {
            this.currentDataType = pst.currentDataType;
            this.audioData = pst.audioData;
            this.audioDataL = pst.audioDataL;
            this.audioDataR = pst.audioDataR;
            this.telemetryData = pst.telemetryData;
        }
    }

    /**
     * Re-renders a single track (pitch / density / reverb / dataset changes) and swaps the fresh
     * buffer into that track's channel strip, leaving every other track's buffer untouched.
     * Same-length buffers are overwritten in place so a playing source hot-swaps without a restart.
     * Requires audioDataSize to already be set for the current tempo / bar count.
     */
    async regenerateTrackBuffer(track, globalConfig) {
        this.initAudioContext();
        this._regenPending = (this._regenPending || 0) + 1;
        try {
            return await this._regenerateTrackBufferInner(track, globalConfig);
        } finally {
            this._regenPending = Math.max(0, (this._regenPending || 1) - 1);
        }
    }

    async _regenerateTrackBufferInner(track, globalConfig) {
        const fresh = await this.generateTrackBuffer(track, globalConfig, { skipReverb: true });

        const voice = this.trackVoices.get(track.id) || this.createTrackChannelStrip(track.id, track);

        // ANTI-POP: mid-playback, micro-fade this track's gain to silence (20 ms), hot-swap the PCM
        // while it is inaudible, then ramp back up. Never a hard cut and never a synth.start().
        const fadeLive = this.isPlaying && this.audioCtx && voice.gainNode;
        if (fadeLive) {
            const FADE_S = 0.02;
            const g = voice.gainNode.gain;
            const t0 = this.audioCtx.currentTime;
            g.cancelScheduledValues(t0);
            g.setValueAtTime(g.value, t0);
            g.linearRampToValueAtTime(0, t0 + FADE_S);
            await new Promise((resolve) => setTimeout(resolve, FADE_S * 1000 + 2));
        }

        try {
            if (voice.buffer && voice.buffer.length === fresh.length) {
                voice.buffer.copyToChannel(fresh.getChannelData(0), 0);
                voice.buffer.copyToChannel(fresh.getChannelData(1), 1);
            } else {
                voice.buffer = fresh;
            }
            this._commitPitchDryBuffer(voice, fresh);
            // PCM is committed for this track: leave the analytical preview so the visualizer paints the real waveform.
            this._presetPreviewActive = false;
            this.waveformVersion++;
            // Length-changed buffers need a fresh loop source; the old one would keep playing stale PCM
            const shouldSound = this.isPlaying && voice._route === 'live' && voice.audible !== false && Boolean(voice.buffer && voice.buffer.duration > 0);
            if (shouldSound && voice.sourceNode && voice.sourceNode.buffer !== voice.buffer) {
                const startTime = this.audioCtx.currentTime + 0.005;
                this._spawnVoiceSource(voice, track, startTime, Math.max(0, startTime - this.playStartTime));
            }
            this._syncVoiceFromTrack(voice, track, globalConfig);
        } finally {
            // Never strand the strip gain at 0 after the fade-down, even if the hot-swap threw.
            this._restoreFadedVoiceGain(voice, fadeLive);
        }
        this._finishRegenerate(track, globalConfig);
    }

    /** Ramps a faded-down strip back to its audible mixer volume (20 ms), or refreshes every strip gain. */
    _restoreFadedVoiceGain(voice, fadeLive) {
        if (fadeLive) {
            let hasSolo = false;
            for (const v of this.trackVoices.values()) if (v.mixer.solo) hasSolo = true;
            const audible = !voice.mixer.mute && (!hasSolo || voice.mixer.solo);
            const g = voice.gainNode.gain;
            const t1 = this.audioCtx.currentTime;
            g.cancelScheduledValues(t1);
            g.setValueAtTime(0, t1);
            g.linearRampToValueAtTime(audible ? voice.mixer.volume : 0, t1 + 0.02);
            this._compositeDirty = true;
        } else {
            this._refreshVoiceGains();
        }
    }

    /** Post-regeneration bookkeeping: waveform cache bump and legacy single-track mirror refresh. */
    _finishRegenerate(track, globalConfig) {
        this.waveformVersion++;

        // Keep the legacy single-track mirror (visualizer / exporters) current for the selected track
        if (globalConfig && track.id === globalConfig.selectedTrackId) {
            const st = this._renderStates.get(track.id);
            if (st) {
                this.currentDataType = st.currentDataType;
                this.audioData = st.audioData;
                this.audioDataL = st.audioDataL;
                this.audioDataR = st.audioDataR;
                this.telemetryData = st.telemetryData;
            }
        }
    }

    /**
     * Re-points the legacy single-track mirror (visualizer / exporters) at an already rendered track.
     * No synthesis: used when the selected track changes.
     */
    mirrorSelectedTrack(trackId) {
        this.selectedTrackId = trackId;
        // Routing is selection-independent: only the visualizer / exporter pointer moves here.
        const st = this._renderStates.get(trackId);
        if (!st || !st.audioDataL) return false;
        this.currentDataType = st.currentDataType;
        this.audioData = st.audioData;
        this.audioDataL = st.audioDataL;
        this.audioDataR = st.audioDataR;
        this.telemetryData = st.telemetryData;
        this.waveformVersion++;
        return true;
    }

    /* === [MODULE: PER-TRACK PCM GENERATION] END === */

    /**
     * Core per-track PCM renderer (formerly the body of generateCosmicData).
     * All mutable DSP state lives on the per-track render state object st, so several
     * tracks can be rendered concurrently without sharing buffers.
     */
    /** Macrotask yield used by live renders (MessageChannel avoids the 4 ms nested setTimeout clamp). */
    _yieldToEventLoop() {
        return new Promise((resolve) => {
            if (typeof MessageChannel === 'function') {
                const channel = new MessageChannel();
                channel.port1.onmessage = () => { channel.port1.close(); resolve(); };
                channel.port2.postMessage(null);
            } else {
                setTimeout(resolve, 0);
            }
        });
    }

    /**
     * Per-track render lock: serializes renders of one track so concurrent renders never interleave writes
     * into the same render state. Offline callers take the identical path.
     */
    async _renderTrackPCM(st, config) {
        if (!this._pcmRenderLocks) this._pcmRenderLocks = new WeakMap();
        const prev = this._pcmRenderLocks.get(st) || Promise.resolve();
        let release;
        const current = new Promise((resolve) => { release = resolve; });
        this._pcmRenderLocks.set(st, prev.then(() => current));
        await prev;
        try {
            return await this._renderTrackPCMUnlocked(st, config);
        } finally {
            release();
        }
    }

    async _renderTrackPCMUnlocked(st, config) {
        const liveYield = Boolean(config && config.liveYield);
        const audioDataSize = st.audioDataSize;
        const totalBars = st.totalBars;
        const dspState = st.dspState;
        let customNeutralGain = false; // set by the custom_ branch when velocity / density / filter are all off
        let customFilterMakeup = 1; // passband makeup so engaging the live Filter strip is unity gain (+/-0.5 dB)
        let customLevelCal = false; // set by the custom_ branch: calibrated output peak applies whether or not Filter is ON

        if (config) {
            st.reverbState.enable = Boolean(config.enableReverb);
            st.reverbState.baked = Boolean(config.enableReverb) && !config.skipReverb;
            st.reverbState.mode = resolveReverbMode(config.reverbMode);
            st.reverbState.preset = st.reverbState.mode;
            st.reverbState.shaper = config.reverbShaper || null;
            st.reverbState.shaperTarget = resolveReverbShaperTarget(config.reverbShaperTarget);
            st.reverbState.bpm = config.bpm ?? config.tempo ?? this.currentBpm;
            st.reverbState.decaySec = config.reverbDecay;
            st.reverbState.dampHz = config.reverbDamp;
            st.reverbState.wetRatio = config.reverbWet;
            st.reverbState.irPreDelay = config.irPreDelay || 0;
            st.reverbState.irEngine = config.irEngineInstance || null;
            st.reverbState.irId = config.irId || 'deep_space';
            st.reverbState.irDamp = config.irDamp || 20000;
            st.reverbState.irReverse = Boolean(config.irReverse);
            st.reverbState.size = Number.isFinite(Number(config.reverbSize)) ? Number(config.reverbSize) : 35;
            st.reverbState.lowCut = Number.isFinite(Number(config.reverbLowCut)) ? Number(config.reverbLowCut) : 150;
      st.reverbState.diffusion = Number.isFinite(Number(config.reverbDiffusion)) ? Number(config.reverbDiffusion) : 50;
      st.reverbState.highDamp = Number.isFinite(Number(config.reverbHighDamp)) ? Number(config.reverbHighDamp) : 12000;
        }

        const telemetryData = st.telemetryData;
        const audioData = st.audioData;

        let prngSeed = 1337;
        function seededRandom() {
            let t = prngSeed += 0x6D2B79F5;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        }

        const activeScaleKey = (config ? config.scale : 'gMinorPent');
        const tonicMidi = scaleRootMidi[activeScaleKey] || 60;
        const tonicFreq = 440 * Math.pow(2, (tonicMidi - 69) / 12);
        // Legacy 5 IDs keep their exact prior classification; newer keys are classified by interval (minor third 3, no major third 4).
        const LEGACY_MINOR_SCALE_KEYS = ['cMinorPent', 'gMinorPent', 'aMinor', 'dDorian', 'eMinor'];
        const activeIntervals = scalePitchClasses[activeScaleKey] || [];
        const isMinorMode = LEGACY_MINOR_SCALE_KEYS.includes(activeScaleKey)
            || (activeIntervals.includes(3) && !activeIntervals.includes(4));
        const modalThirdRatio = isMinorMode ? Math.pow(2, 3/12) : Math.pow(2, 4/12);
        const modalFifthRatio = Math.pow(2, 7/12);

        const isPitchMapped = (config ? config.mapPitch : false);
        const targetPDepth = isPitchMapped ? ((config ? config.pitchDepth : 50) / 100) : 0;
        const octMultiplier = isPitchMapped ? Math.pow(2, (config ? config.pitchRegister : 0)) : 1;
        const pSnap = isPitchMapped ? ((config ? config.pitchSnap : 0) / 100) : 0;
        const pGlideTau = Math.max(0.0001, (((isPitchMapped ? (config ? config.pitchGlide : 0) : 0)) / 1000) * 0.5);
        const pGlideCoeff = 1 - Math.exp(-1 / (44100 * pGlideTau));

        const isVelMapped = (config ? config.mapVelocity : true);
        const vTopology = (config ? config.velTopology : 'expander');
        const vDepth = isVelMapped ? (config ? config.velDepth : 100) / 100 : 0;
        const rawFloor = isVelMapped ? (config ? config.velFloor : 0) / 100 : 0;
        const vFloor = Math.sqrt(rawFloor);
        const vCurve = isVelMapped ? (config ? config.velCurve : 0) / 100 : 0;
        const vSmoothTau = Math.max(0.0001, (((isVelMapped ? (config ? config.velSmooth : 0) : 0)) / 1000) * 0.5);
        const vSmoothCoeff = 1 - Math.exp(-1 / (44100 * vSmoothTau));

        const OFFLINE_FILTER_BYPASS = true;
        const isFiltMapped = (config ? config.mapFilter : false);
        const targetFDepth = isFiltMapped ? (config ? config.filtDepth : 100) / 100 : 0;
        const targetFCutoff = isFiltMapped ? (config ? config.filtCutoff : 200) : 20000;
        const fResQ = isFiltMapped ? Math.max(0.5, (config ? config.filtRes : 10) / 10) : 1.0;
        const fMode = (config ? config.filtType : 'lowpass');

        const isDensityMapped = (config ? config.mapDensity : false);
        // 09 RHYTHM DRY/WET: tapered wet weight. 100 => exactly 1 (v1.0 gate), low mix => near-ungated dry.
        const densityWet = isDensityMapped ? dspDensityTaper(config ? config.densityMix : undefined) : 1;
        const finiteOr = (v, fallback) => (Number.isFinite(Number(v)) ? Number(v) : fallback);
        const dDepth = isDensityMapped ? finiteOr(config ? config.denseDepth : undefined, 75) / 100 : 0;
        const dGridBase = finiteOr(config ? config.denseGrid : undefined, 8);
        const dGateRatio = finiteOr(config ? config.denseGate : undefined, 50) / 100;
        const dThresh = isDensityMapped ? finiteOr(config ? config.denseThresh : undefined, 20) / 100 : 0;
        // Rhythm set-fraction shift (beats of 4/4). 0 = unshifted; only meaningful while the grid is active.
        const dShiftBeats = isDensityMapped ? finiteOr(config ? config.denseShift : undefined, 0) : 0;
        // Sound Shaper RATCHET PULSE (09 RHYTHM): depth / gate swept per 32-sample block. Null when shaper is off.
        const densityShaperCfg = (isDensityMapped && config && config.densityShaper && config.densityShaper.enabled) ? config.densityShaper : null;
        const densityShaperBpm = Number(config ? config.tempo : NaN) || this.currentBpm || 120;
        let densityShaperBlock = -1;
        let densityShaperPulse = null;
        // Step grid for Rhythm: step-level normalized energies are precomputed per active custom branch below.
        const densityGridActive = isDensityMapped && dGridBase > 0 && audioDataSize > 0;
        const densityTotalSteps = densityGridActive ? Math.max(1e-6, dGridBase * totalBars) : 1;
        const stepSamples = densityGridActive ? audioDataSize / densityTotalSteps : Math.max(1, audioDataSize);
        const stepCount = densityGridActive ? Math.max(1, Math.ceil(densityTotalSteps)) : 1;
        // Beats -> loop-relative sample offset (4 beats per bar). Cyclic wrap happens in densityGateValue; 0 keeps the original path.
        const densityShiftSamples = densityGridActive && dShiftBeats > 0 ? (dShiftBeats / (4 * totalBars)) * audioDataSize : 0;
        // One-Click Groove: inactive (identity, default render path untouched) when every step is 'normal' and slices are 0.
        const grooveSteps = normalizeGrooveSteps(config ? config.denseGrooveSteps : undefined);
        const grooveSlices = normalizeGrooveSlices(config ? config.denseGrooveSlices : 0);
        const grooveActive = isDensityMapped && (grooveSlices > 0 || grooveSteps.some((s) => s !== 'normal'));
        let stepNormEnergies = null;
        // Deterministic two-pass stock capture: true only while Pass 1 (envelope extraction) is running.
        let envCapturePass = false;

        // Sculpt module removed: invert / slew lanes are retired and stay identity.
        const isInvertMapped = false;
        const isSlewMapped = false;
        const targetSlewAttack = finiteOr(config ? config.slewAttack : undefined, 100);
        const targetSlewDecay = finiteOr(config ? config.slewDecay : undefined, 500);

        const paramSlewAlpha = 1 - Math.exp(-1 / (44100 * 0.02));

        function processInvert(env) {
            return isInvertMapped ? (1.0 - env) : env;
        }

        function processFreq(rawFreq, smoothedObj) {
            let targetF = rawFreq;
            if (pSnap > 0) targetF = targetF * (1 - pSnap) + getNearestScaleFreq(targetF, activeScaleKey) * pSnap;
            if (pGlideTau > 0.0002 && smoothedObj.val !== undefined) {
                smoothedObj.val += (targetF - smoothedObj.val) * pGlideCoeff;
                return smoothedObj.val;
            }
            smoothedObj.val = targetF; 
            return targetF;
        }

        function processVelocity(rawEnv, smoothedObj) {
            if (!isVelMapped) return 1.0;
            let env = Math.max(0, Math.min(1, rawEnv));
            
            if (vTopology === 'saturation') {
                const drive = 1.0 + (Math.max(-0.9, vCurve) * 4.0);
                env = Math.tanh(env * drive) / Math.tanh(drive);
                env = vFloor + (env * vDepth * (1.0 - vFloor));
            } 
            else if (vTopology === 'transient') {
                if (smoothedObj.lastEnv !== undefined) {
                    const delta = Math.max(0, env - smoothedObj.lastEnv);
                    const transientBurst = delta * (1.0 + (vCurve * 3.0));
                    env = env + (transientBurst * vDepth);
                }
                smoothedObj.lastEnv = env;
                env = Math.max(vFloor, Math.min(1.5, env));
            } 
            else if (vTopology === 'expander') {
                if (vCurve < 0) env = Math.pow(env, 1.0 + (vCurve * 0.8));
                else if (vCurve > 0) env = Math.pow(env, 1.0 + (vCurve * 3.5));
                env = vFloor + (env * vDepth * (1.0 - vFloor));
            }

            if (vSmoothTau > 0.0002 && smoothedObj.val !== undefined) {
                smoothedObj.val += (env - smoothedObj.val) * vSmoothCoeff; 
                return smoothedObj.val;
            }
            smoothedObj.val = env; 
            return env;
        }

        // Groove step state at a grid index. Micro-slice windows rotate the 8-step pattern deterministically per window.
        function grooveStateAt(gridIdx) {
            const sliceIdx = grooveSlices > 0 ? Math.floor(gridIdx / (audioDataSize / grooveSlices)) : 0;
            const patIdx = (Math.floor(gridIdx / stepSamples) + sliceIdx) % grooveSteps.length;
            return grooveSteps[patIdx];
        }

        function densityGateValue(sampleIndex, rawEnv) {
            if (dGridBase <= 0 || audioDataSize <= 0) return 0.0;

            // Fixed MODE subdivision: dDepth never alters pulse speed (Peak Accent is velocity-only).
            // Grid phase: the shifted index wraps cyclically across the loop. RATCHET PULSE below still reads sampleIndex.
            const gridIdx = densityShiftSamples > 0 ? ((sampleIndex + densityShiftSamples) % audioDataSize) : sampleIndex;
            const stepIdx = Math.min(stepCount - 1, Math.max(0, Math.floor(gridIdx / stepSamples)));
            const stepEnv = stepNormEnergies ? stepNormEnergies[stepIdx] : Math.max(0, Math.min(1, rawEnv));
            const grooveState = grooveActive ? grooveStateAt(gridIdx) : 'normal';
            if (grooveState === 'rest') return 0.0;

            // Step-level Activity Threshold: sub-threshold steps mute entirely into rests.
            if (stepEnv < dThresh) return 0.0;

            let effDepth = dDepth;
            let effGateRatio = dGateRatio;
            let makeupGain = 1.0;
            if (densityShaperCfg) {
                const blk = Math.floor(sampleIndex / 32);
                if (blk !== densityShaperBlock) {
                    densityShaperBlock = blk;
                    densityShaperPulse = computeDensityRatchetPulse(dDepth, dGateRatio, densityShaperCfg, (blk * 32) / PCM_SR, densityShaperBpm);
                }
                effDepth = densityShaperPulse.targetDepth;
                effGateRatio = densityShaperPulse.targetGate;
                makeupGain = densityShaperPulse.makeupGain;
            }

            const posInStep = (gridIdx % stepSamples) / stepSamples;

            const rampLen = Math.min(0.1, 88 / stepSamples);
            if (posInStep >= effGateRatio) return 0.0;

            let g = 1.0;
            if (posInStep < rampLen) g = posInStep / rampLen;
            else if (posInStep > (effGateRatio - rampLen)) g = (effGateRatio - posInStep) / rampLen;
            g = Math.max(0, Math.min(1, g));

            // Peak Accent: 0% = uniform 0 dB hits, 100% = -18 dB ghost floor rising to 0 dB accents (2.4 curve).
            const GHOST_FLOOR = 0.125; // -18 dB ghost-note floor
            const accentCurve = Math.pow(stepEnv, 2.4);
            const accentTarget = GHOST_FLOOR + (1 - GHOST_FLOOR) * accentCurve;
            const accentGain = (1 - effDepth) + effDepth * accentTarget;
            // Groove: 'accent' hits at full 0 dB (ghost-floor removed); 'ratchet' gates 4 subdivisions per step (roll).
            const grooveAccent = grooveState === 'accent' ? 1.0 : accentGain;
            const grooveRoll = grooveState === 'ratchet' ? ((((posInStep * 4) % 1) < 0.5) ? 1.0 : 0.15) : 1.0;
            return g * grooveAccent * grooveRoll * makeupGain;
        }

        function processDensity(sampleIndex, rawEnv) {
            if (!isDensityMapped || envCapturePass) return 1.0;
            // Parallel DRY/WET: out = dry * (1 - w) + gated * w (dry = ungated unity)
            return (1 - densityWet) + densityWet * densityGateValue(sampleIndex, rawEnv);
        }

        function getCutoffHz(rawEnv) {
            if (!isFiltMapped) return 20000;
            const env = Math.max(0, Math.min(1, rawEnv));
            const maxFreq = 20000;
            const dynamicRange = Math.log(maxFreq / dspState.filtCutoff);
            return Math.min(20000, Math.max(20, dspState.filtCutoff * Math.exp(dynamicRange * env * dspState.filtDepth)));
        }

        let svfS1 = 0, svfS2 = 0;
        function applySVF(inSample, cutoffHz) {
            // Offline lowpass bypassed: PCM keeps full harmonic bandwidth up to Nyquist; the live strip filter sweeps it
            if (OFFLINE_FILTER_BYPASS || !isFiltMapped) return inSample;
            const g = Math.tan(Math.PI * Math.min(0.48, Math.max(0.001, cutoffHz / 44100)));
            const k = 1.0 / fResQ;
            const a1 = 1.0 / (1.0 + g * (g + k));
            const a2 = g * a1;
            const a3 = g * a2;
            const v3 = inSample - svfS2;
            const v1 = a1 * svfS1 + a2 * v3;
            const v2 = svfS2 + a2 * svfS1 + a3 * v3;
            svfS1 = 2.0 * v1 - svfS1;
            svfS2 = 2.0 * v2 - svfS2;
            if (fMode === 'lowpass') return v2;
            if (fMode === 'bandpass') return v1;
            if (fMode === 'highpass') return inSample - k * v1 - v2;
            return v2;
        }

        let lastSlewEnv = undefined;
        function processSlew(rawEnv) {
            if (!isSlewMapped) return rawEnv;
            
            const attackTau = Math.max(0.0001, (dspState.slewAttack / 1000) * 0.5);
            const decayTau = Math.max(0.0001, (dspState.slewDecay / 1000) * 0.5);
            const slewAttackCoeff = 1 - Math.exp(-1 / (44100 * attackTau));
            const slewDecayCoeff = 1 - Math.exp(-1 / (44100 * decayTau));

            if (lastSlewEnv === undefined) lastSlewEnv = rawEnv;
            if (rawEnv > lastSlewEnv) {
                lastSlewEnv += (rawEnv - lastSlewEnv) * slewAttackCoeff;
            } else {
                lastSlewEnv += (rawEnv - lastSlewEnv) * slewDecayCoeff;
            }
            return lastSlewEnv;
        }

        
        // === [ RAW BYPASS PATH (Master Rack Bypassed) ] ====================================
        // When `isBypassed` is true, render stock/custom targets via the shared pure L3 renderer
        // (no processFreq slew, no offline biquad filters, no mono-bass HP, no M/S matrix).
        // Applies unity center stereo pan so each channel peaks at 0.25 (mono buffer peak).
        // RAW mode ALWAYS uses C0 conductorScale (ignoring Track Pitch module scale overrides).
        if (config && (config.isBypassed || config.vaultRawRoute || config.stockRawRoute)) {
            // C0 conductorScale drives tonic; bpm/bars fall back to the tempo/timeStretch keys carried by globalConfig.
            const rawParams = resolveRawRenderParams({
                datasetId: st.currentDataType,
                customSamples: st.customSamples,
                customArchetype: st.customArchetype,
                customPeriodMs: st.customPeriodMs,
                scale: config.conductorScale || config.scale,
                bpm: config.bpm ?? config.tempo ?? this.currentBpm,
                totalBars: config.totalBars ?? config.timeStretch ?? this.totalBars,
                recipe: st.rawAssetRecipe || null,
                sampleRate: 44100
            });
            const samples = rawParams.samples;
            if (samples && samples.length > 0) {
                const monoRaw = renderRawLoopBuffer(rawParams);
                // C1 TILT applies only on the stock all-C2-off route (RAW relay and Vault route stay tilt-free). 0% is an exact no-op.
                if (config.tiltC2Idle) applyTiltPCM(monoRaw, Number(config.tilt) || 0);
                // Unity center stereo pan: cos(π/4) = sin(π/4) = √2/2, comp = √2 so each channel peaks at 0.25
                const panLawComp = Math.sqrt(2);
                const halfSqrt2 = 1 / Math.sqrt(2);
                for (let i = 0; i < audioDataSize; i++) {
                    if (liveYield && i > 0 && (i & 0x3ffff) === 0) await this._yieldToEventLoop();
                    const mono = monoRaw[i] || 0;
                    const val = mono * halfSqrt2 * panLawComp;
                    audioData[i] = val;
                    // Write to stereo buffers if allocated (full generateTrackBuffer flow)
                    if (st.audioDataL && st.audioDataR) {
                        st.audioDataL[i] = val;
                        st.audioDataR[i] = val;
                    }
                }
                // Telemetry trace: the exact envelope the RAW audio plays, using the same archetype / period / loop
                // as renderRawLoopBuffer (pulse-train tiles tileCycleCount times; sweep/wavetable stretch once).
                const rawEnvelope = renderRawEnvelopeProfile({
                    samples,
                    archetype: rawParams.archetype,
                    periodMs: rawParams.periodMs,
                    loopSeconds: rawParams.loopSeconds,
                    length: audioDataSize
                });
                for (let i = 0; i < audioDataSize; i++) {
                    if (liveYield && i > 0 && (i & 0x3ffff) === 0) await this._yieldToEventLoop();
                    telemetryData[i] = rawEnvelope[i];
                }
                return; // skip all DSP below
            }
        }
        // === [ END RAW BYPASS ] =============================================================

        // Deterministic two-pass render for procedural stock datasets when 09 RHYTHM is active.
        // Pass 1 (envCapturePass): run the envelope math, capture telemetryData, derive stepNormEnergies.
        // Pass 2: reset PRNG + DSP state to the identical initial conditions and synthesize with the gate live.
        const PROCEDURAL_STOCK_TYPES = new Set([
            'sdo-quiet', 'sdo-flare', 'sdo-cme', 'pulsar-vela', 'pulsar-crab', 'pulsar-grs1915', 'magnetar-sgr',
            'solar-parker', 'exo-hd189733b', 'exo-trappist', 'exo-kepler', 'exo-wasp', 'plasma-juno', 'plasma-cassini',
            'transient-kic', 'cmb-planck', 'voyager-plasma', 'frb-repeater'
        ]);
        const isProceduralStock = PROCEDURAL_STOCK_TYPES.has(st.currentDataType) || st.currentDataType.startsWith('ligo');
        const twoPassStockRender = densityGridActive && isProceduralStock;
        const dspStateInit = twoPassStockRender ? { ...dspState } : null;
        envCapturePass = twoPassStockRender;
        for (let synthPass = 0; synthPass < (twoPassStockRender ? 2 : 1); synthPass++) {
            if (synthPass > 0) {
                prngSeed = 1337;
                // Re-seed the PRNG and DSP state so Pass 2 draws the identical sequence as Pass 1.
                Object.assign(dspState, dspStateInit);
                svfS1 = 0; svfS2 = 0; lastSlewEnv = undefined;
                densityShaperBlock = -1; densityShaperPulse = null;
            }
        if (st.currentDataType === 'sdo-quiet') {
            let walk = 0; 
            let p1 = 0, p2 = 0, p3 = 0;
            const tonicBase = tonicFreq * 0.25 * octMultiplier;
            const s1 = {val: tonicBase}, s2 = {val: tonicBase * modalFifthRatio}, s3 = {val: tonicBase * 4};
            const sVel = {val: 0};

            for(let i = 0; i < audioDataSize; i++){
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                walk += (seededRandom() - 0.5) * (0.01 / Math.sqrt(totalBars));
                if (walk > 1) walk = 1; if (walk < -1) walk = -1;
                
                const baseEnv = 0.5 + (0.5 * walk);
                const rawEnv = (telemetryData[i] = processSlew(processInvert(baseEnv)));
                
                p1 += (processFreq(tonicBase + (walk * 30 * dspState.pitchDepth * octMultiplier), s1) / 44100) * Math.PI * 2;
                p2 += (processFreq((tonicBase * modalFifthRatio) + (walk * 45 * dspState.pitchDepth * octMultiplier), s2) / 44100) * Math.PI * 2;
                p3 += (processFreq((tonicBase * 4) + (walk * 150 * dspState.pitchDepth * octMultiplier), s3) / 44100) * Math.PI * 2;
                
                const tone = (Math.sin(p1) * 0.6) + (Math.sin(p2) * 0.4) + (Math.sin(p3) * 0.2); 
                const amp = tone * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv);
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        } 
        else if (st.currentDataType === 'sdo-flare') {
            let lastOut = 0, p1 = 0;
            const tonicSub = tonicFreq * 0.125 * octMultiplier;
            const s1 = {val: tonicSub}, sVel = {val: 0};

            for(let i = 0; i < audioDataSize; i++){
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                const white = (seededRandom() * 2 - 1);
                const brown = (lastOut + (0.02 * white)) / 1.02;
                lastOut = brown;
                
                let crackle = 0;
                if (seededRandom() > 0.998) crackle = (seededRandom() > 0.5 ? 1 : -1) * (seededRandom() * 1.5);
                
                const baseEnv = Math.min(1.0, Math.abs(brown));
                const rawEnv = (telemetryData[i] = processSlew(processInvert(baseEnv)));
                
                p1 += (processFreq(tonicSub + (Math.abs(brown) * 250 * dspState.pitchDepth * octMultiplier), s1) / 44100) * Math.PI * 2;
                const sub = Math.sin(p1) * 2 * (dspState.pitchDepth > 0 ? 1 : 0);
                
                const amp = ((white * 1.5) + crackle + sub) * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv);
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        } 
        else if (st.currentDataType === 'sdo-cme') {
            let p1 = 0, p2 = 0;
            const tonicSub = tonicFreq * 0.125 * octMultiplier;
            const s1 = {val: tonicSub}, s2 = {val: tonicSub * modalFifthRatio}, sVel = {val: 0};

            for (let i = 0; i < audioDataSize; i++) {
                if (liveYield && i > 0 && (i & 0x3ffff) === 0) await this._yieldToEventLoop();
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                const t = i / audioDataSize;
                const shockEnv = (t < 0.2) ? (0.1 + 0.3 * t) : (0.1 + 0.9 * Math.exp(-Math.pow(t - 0.45, 2) / (0.02 * totalBars)));
                const rawEnv = (telemetryData[i] = processSlew(processInvert(Math.min(1.0, shockEnv))));

                const f1 = tonicSub * (1.0 + shockEnv * dspState.pitchDepth * 0.7);
                p1 += (processFreq(f1, s1) / 44100) * Math.PI * 2;
                p2 += (processFreq(f1 * modalFifthRatio, s2) / 44100) * Math.PI * 2;

                const plasmaNoise = (seededRandom() * 2 - 1) * 0.25 * shockEnv;
                const tone = (Math.sin(p1) * 0.7) + (Math.sin(p2) * 0.3) + plasmaNoise;
                const amp = tone * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv);
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        }
        else if (st.currentDataType === 'pulsar-vela' || st.currentDataType === 'pulsar-crab') {
            const hz = st.currentDataType === 'pulsar-vela' ? 11 : 30;
            const interval = Math.floor(44100 / hz);
            let p1 = 0, p2 = 0;
            const tonicLow = tonicFreq * 0.25 * octMultiplier;
            const tonicMid = tonicFreq * 0.75 * octMultiplier;
            const s1 = {val: tonicLow}, s2 = {val: tonicMid}, sVel = {val: 0};
            
            for(let i = 0; i < audioDataSize; i++){
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                const pos = i % interval;
                const baseEnv = Math.max(0, 1 - (pos / (st.currentDataType === 'pulsar-vela' ? 1500 : 800)));
                const rawEnv = (telemetryData[i] = processSlew(processInvert(baseEnv)));
                
                p1 += (processFreq(tonicLow + (rawEnv * 120 * dspState.pitchDepth * octMultiplier), s1) / 44100) * Math.PI * 2;
                p2 += (processFreq(tonicMid + (rawEnv * 450 * dspState.pitchDepth * octMultiplier), s2) / 44100) * Math.PI * 2;
                
                // Band-limited saw-style overtones (harmonics 2..12, 1/n falloff) give the filter real spectrum to carve
                let overtones = 0;
                for (let n = 2; n <= 12; n++) overtones += Math.sin(p1 * n) / n;
                overtones += Math.sin(p2 * 2) * 0.1 + Math.sin(p2 * 3) * 0.06;
                const toneBed = ((seededRandom() * 2 - 1) * 0.2) + (Math.sin(p1) * 0.4) + (Math.sin(p2) * 0.15) + (overtones * 0.35 * (0.4 + 0.6 * baseEnv));
                const amp = toneBed * rawEnv * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv);
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        } 
        else if (st.currentDataType === 'magnetar-sgr') {
            let p1 = 0, p2 = 0;
            const qpoFundamental = tonicFreq * 0.5 * octMultiplier;
            const s1 = {val: qpoFundamental}, s2 = {val: qpoFundamental * 2.5}, sVel = {val: 0};

            for (let i = 0; i < audioDataSize; i++) {
                if (liveYield && i > 0 && (i & 0x3ffff) === 0) await this._yieldToEventLoop();
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                const t = i / audioDataSize;
                const burstEnv = Math.exp(-t * (4.0 / Math.sqrt(totalBars)));
                const rawEnv = (telemetryData[i] = processSlew(processInvert(Math.max(0.05, burstEnv))));

                p1 += (processFreq(qpoFundamental * (1.0 + burstEnv * dspState.pitchDepth * 0.4), s1) / 44100) * Math.PI * 2;
                p2 += (processFreq(qpoFundamental * 2.5, s2) / 44100) * Math.PI * 2;

                const initialFlash = (i < 300) ? ((seededRandom() * 2 - 1) * 1.8) : 0;
                const ringing = (Math.sin(p1) * 0.6) + (Math.sin(p2) * 0.35);
                const tone = (ringing * burstEnv) + initialFlash;
                const amp = tone * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv);
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        } 
        else if (st.currentDataType === 'solar-parker') {
            let step = 0;
            let p1 = 0, p2 = 0;
            const tonicBase = tonicFreq * 0.5 * octMultiplier;
            const s1 = {val: tonicBase}, s2 = {val: tonicBase * 2};
            const sVel = {val: 0};
            const stepInterval = Math.floor(audioDataSize / 16);

            for (let i = 0; i < audioDataSize; i++) {
                if (liveYield && i > 0 && (i & 0x3ffff) === 0) await this._yieldToEventLoop();
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                if (i % stepInterval === 0 && seededRandom() > 0.4) {
                    step = (seededRandom() > 0.5 ? 1 : -1) * (0.3 + seededRandom() * 0.7);
                }
                const flutter = (seededRandom() * 2 - 1) * 0.08;
                const baseEnv = Math.max(0, Math.min(1, 0.5 + 0.5 * step + flutter));
                const rawEnv = (telemetryData[i] = processSlew(processInvert(baseEnv)));

                p1 += (processFreq(tonicBase + (step * 80 * dspState.pitchDepth * octMultiplier), s1) / 44100) * Math.PI * 2;
                p2 += (processFreq((tonicBase * 1.5) + (step * 120 * dspState.pitchDepth * octMultiplier), s2) / 44100) * Math.PI * 2;

                const tone = (Math.sin(p1) * 0.6) + (Math.sin(p2) * 0.3) + flutter;
                const amp = tone * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv);
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        }

        else if (st.currentDataType === 'pulsar-grs1915') {
            let p1 = 0, pSub = 0;
            const tonicSub = tonicFreq * 0.25 * octMultiplier;
            const s1 = {val: tonicSub}, sSub = {val: tonicSub * 0.5};
            const sVel = {val: 0};
            const cycleLen = Math.floor(audioDataSize / 2);

            for (let i = 0; i < audioDataSize; i++) {
                if (liveYield && i > 0 && (i & 0x3ffff) === 0) await this._yieldToEventLoop();
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                const phase = (i % cycleLen) / cycleLen;
                const b1 = Math.exp(-Math.pow((phase - 0.15) * 18, 2));
                const b2 = 0.6 * Math.exp(-Math.pow((phase - 0.35) * 14, 2));
                const quench = 0.2 * (1 - Math.exp(-Math.pow((phase - 0.55) * 8, 2)));
                const baseEnv = Math.max(0, Math.min(1.0, (b1 + b2) * 1.1 + quench));
                const rawEnv = (telemetryData[i] = processSlew(processInvert(baseEnv)));

                const pitchKick = (b1 * 120 + b2 * 60) * dspState.pitchDepth * octMultiplier;
                p1 += (processFreq(tonicSub + pitchKick, s1) / 44100) * Math.PI * 2;
                pSub += (processFreq(tonicSub * 0.5 + pitchKick * 0.5, sSub) / 44100) * Math.PI * 2;

                const tone = (Math.sin(p1) * 0.7) + (Math.sin(pSub) * 0.5);
                const amp = tone * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv);
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        }

        else if (st.currentDataType === 'ligo-gw190412') {
            let pFund = 0, pHarm = 0;
            const tonicBase = tonicFreq * 0.25 * octMultiplier;
            const s1 = {val: tonicBase}, s2 = {val: tonicBase * 1.5};
            const sVel = {val: 0};

            for (let i = 0; i < audioDataSize; i++) {
                if (liveYield && i > 0 && (i & 0x3ffff) === 0) await this._yieldToEventLoop();
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                const t = i / audioDataSize;
                const chirpMod = Math.pow(t, 2.5);
                const envCut = (1 - 0.5 * (1 + Math.tanh((t - 0.92) * 50)));
                const baseEnv = Math.min(1.0, Math.exp(2.2 * t) / Math.exp(2.2) * envCut);
                const rawEnv = (telemetryData[i] = processSlew(processInvert(baseEnv)));

                const fFund = tonicBase + (chirpMod * 400 * dspState.pitchDepth * octMultiplier);
                pFund += (processFreq(fFund, s1) / 44100) * Math.PI * 2;
                pHarm += (processFreq(fFund * 1.5, s2) / 44100) * Math.PI * 2;

                const tone = (Math.sin(pFund) * 0.65) + (Math.sin(pHarm) * 0.35);
                const amp = tone * baseEnv * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv);
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        }

        else if (st.currentDataType === 'ligo-gw190521') {
            let pSub = 0;
            const tonicSub = tonicFreq * 0.125 * octMultiplier;
            const s1 = {val: tonicSub};
            const sVel = {val: 0};
            const impactIdx = Math.floor(audioDataSize * 0.35);

            for (let i = 0; i < audioDataSize; i++) {
                if (liveYield && i > 0 && (i & 0x3ffff) === 0) await this._yieldToEventLoop();
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                let env = 0;
                if (i < impactIdx) {
                    const tIn = i / impactIdx;
                    env = Math.pow(tIn, 4);
                } else {
                    const tOut = (i - impactIdx) / (audioDataSize * 0.25);
                    env = Math.exp(-tOut * 4);
                }
                const baseEnv = Math.max(0, Math.min(1.0, env));
                const rawEnv = (telemetryData[i] = processSlew(processInvert(baseEnv)));

                const f = tonicSub + (baseEnv * 45 * dspState.pitchDepth * octMultiplier);
                pSub += (processFreq(f, s1) / 44100) * Math.PI * 2;

                const rawSine = Math.sin(pSub);
                const saturated = Math.tanh(rawSine * 1.8);
                const amp = saturated * baseEnv * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv);
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        }

        else if (st.currentDataType === 'exo-hd189733b') {
            let p1 = 0, windFilter = 0;
            const tonicBase = tonicFreq * 0.5 * octMultiplier;
            const s1 = {val: tonicBase};
            const sVel = {val: 0};
            const transitCenter = Math.floor(audioDataSize * 0.5);
            const transitWidth = Math.floor(audioDataSize * 0.18);

            for (let i = 0; i < audioDataSize; i++) {
                if (liveYield && i > 0 && (i & 0x3ffff) === 0) await this._yieldToEventLoop();
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                const dist = Math.abs(i - transitCenter);
                let dip = 0;
                if (dist < transitWidth) {
                    dip = 0.55 * Math.cos((dist / transitWidth) * (Math.PI / 2));
                }
                const windNoise = (seededRandom() * 2 - 1) * 0.25;
                const baseEnv = Math.max(0, Math.min(1.0, 0.85 - dip + windNoise));
                const rawEnv = (telemetryData[i] = processSlew(processInvert(baseEnv)));

                const doppler = Math.sin((i / audioDataSize) * Math.PI * 4) * 35;
                p1 += (processFreq(tonicBase + (doppler * dspState.pitchDepth * octMultiplier), s1) / 44100) * Math.PI * 2;

                windFilter += (windNoise - windFilter) * 0.08;
                const tone = (Math.sin(p1) * 0.5) + (windFilter * 1.2);
                const amp = tone * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv);
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        }

        else if (st.currentDataType === 'plasma-juno') {
            let p1 = 0, p2 = 0;
            const tonicHigh = tonicFreq * 2.0 * octMultiplier;
            const s1 = {val: tonicHigh}, s2 = {val: tonicHigh * 1.33};
            const sVel = {val: 0};
            const burstPeriod = Math.floor(audioDataSize / 4);

            for (let i = 0; i < audioDataSize; i++) {
                if (liveYield && i > 0 && (i & 0x3ffff) === 0) await this._yieldToEventLoop();
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                const burstPhase = (i % burstPeriod) / burstPeriod;
                const chirpRise = Math.pow(burstPhase, 1.8);
                const burstEnv = Math.sin(burstPhase * Math.PI);
                const baseEnv = Math.max(0, Math.min(1.0, burstEnv * 0.9 + 0.1));
                const rawEnv = (telemetryData[i] = processSlew(processInvert(baseEnv)));

                const fWhistle = tonicHigh + (chirpRise * 480 * dspState.pitchDepth * octMultiplier);
                p1 += (processFreq(fWhistle, s1) / 44100) * Math.PI * 2;
                p2 += (processFreq(fWhistle * 1.33, s2) / 44100) * Math.PI * 2;

                const tone = (Math.sin(p1) * 0.65 + Math.sin(p2) * 0.35) * burstEnv;
                const amp = tone * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv);
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        }

        else if (st.currentDataType === 'plasma-cassini') {
            let p1 = 0, crackleDecay = 0;
            const tonicBase = tonicFreq * 0.5 * octMultiplier;
            const s1 = {val: tonicBase};
            const sVel = {val: 0};

            for (let i = 0; i < audioDataSize; i++) {
                if (liveYield && i > 0 && (i & 0x3ffff) === 0) await this._yieldToEventLoop();
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                if (seededRandom() > 0.985) {
                    crackleDecay = (seededRandom() > 0.5 ? 1 : -1) * (0.6 + seededRandom() * 0.8);
                } else {
                    crackleDecay *= 0.88;
                }
                const hiss = (seededRandom() * 2 - 1) * 0.12;
                const baseEnv = Math.max(0, Math.min(1.0, Math.abs(crackleDecay) + 0.15));
                const rawEnv = (telemetryData[i] = processSlew(processInvert(baseEnv)));

                p1 += (processFreq(tonicBase + (crackleDecay * 180 * dspState.pitchDepth * octMultiplier), s1) / 44100) * Math.PI * 2;

                const tone = (Math.sin(p1) * 0.25) + crackleDecay + hiss;
                const amp = tone * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv);
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        }

        else if (st.currentDataType === 'transient-kic') {
            let p1 = 0, p2 = 0, p3 = 0, p4 = 0;
            const tonicBase = tonicFreq * octMultiplier;
            const s1 = {val: tonicBase}, s2 = {val: tonicBase * 1.333}, s3 = {val: tonicBase * 1.5}, s4 = {val: tonicBase * 2.0};
            const sVel = {val: 0};

            for (let i = 0; i < audioDataSize; i++) {
                if (liveYield && i > 0 && (i & 0x3ffff) === 0) await this._yieldToEventLoop();
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                const t = (i / audioDataSize) * Math.PI * 4;
                const waveBeats = 0.5 + 0.25 * Math.sin(t) + 0.25 * Math.cos(t * 1.618);
                const baseEnv = Math.max(0, Math.min(1.0, waveBeats));
                const rawEnv = (telemetryData[i] = processSlew(processInvert(baseEnv)));

                p1 += (processFreq(tonicBase, s1) / 44100) * Math.PI * 2;
                p2 += (processFreq(tonicBase * 1.333, s2) / 44100) * Math.PI * 2;
                p3 += (processFreq(tonicBase * 1.500, s3) / 44100) * Math.PI * 2;
                p4 += (processFreq(tonicBase * 2.000, s4) / 44100) * Math.PI * 2;

                const bellChime = (Math.sin(p1) * 0.45) + (Math.sin(p2) * 0.25) + (Math.sin(p3) * 0.20) + (Math.sin(p4) * 0.10);
                const amp = bellChime * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv);
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        }

        else if (st.currentDataType.startsWith('ligo')) {
            let phase = 0;
            const topFreq = st.currentDataType === 'ligo-chirp' ? 400 : 800; 
            const baseF = tonicFreq * 0.125 * octMultiplier;
            const s1 = {val: baseF}, sVel = {val: 0};

            for(let i = 0; i < audioDataSize; i++){
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                const t = i / audioDataSize; 
                const baseEnv = t;
                const rawEnv = (telemetryData[i] = processSlew(processInvert(baseEnv)));
                
                const sweepAmount = Math.pow(t, 4) * topFreq * octMultiplier;
                phase += (processFreq(baseF + (sweepAmount * dspState.pitchDepth), s1) / 44100) * Math.PI * 2;
                
                const tone = (Math.sin(phase) * 0.7) + (Math.sin(phase / 2) * 0.3);
                const amp = tone * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv); 
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        } 
        else if (st.currentDataType === 'exo-trappist') {
            let p1 = 0, p2 = 0, p3 = 0;
            const rootChord = tonicFreq * 0.5 * octMultiplier;
            const s1 = {val: rootChord}, s2 = {val: rootChord * modalThirdRatio}, s3 = {val: rootChord * modalFifthRatio}, sVel = {val: 1};

            for(let i = 0; i < audioDataSize; i++){
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                const t = i / audioDataSize; 
                let baseEnv = 1.0;
                const bottomWidth = 0.2, slopeWidth = 0.05;
                const midStart = 0.5 - (bottomWidth/2), midEnd = 0.5 + (bottomWidth/2);
                
                if (t > midStart && t < midEnd) baseEnv = 0.1;
                else if (t > (midStart - slopeWidth) && t <= midStart) baseEnv = 1.0 - ((t-(midStart - slopeWidth))/slopeWidth)*0.9;
                else if (t >= midEnd && t < (midEnd + slopeWidth)) baseEnv = 0.1 + ((t-midEnd)/slopeWidth)*0.9;
                
                const rawEnv = (telemetryData[i] = processSlew(processInvert(baseEnv)));
                const bendFactor = 1.0 - ((1.0 - rawEnv) * dspState.pitchDepth * 0.75);
                
                p1 += (processFreq(rootChord * bendFactor, s1) / 44100) * Math.PI * 2;
                p2 += (processFreq(rootChord * modalThirdRatio * bendFactor, s2) / 44100) * Math.PI * 2;
                p3 += (processFreq(rootChord * modalFifthRatio * bendFactor, s3) / 44100) * Math.PI * 2;
                
                const tone = (Math.sin(p1) * 0.5) + (Math.sin(p2) * 0.25) + (Math.sin(p3) * 0.25);
                const amp = tone * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv);
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        }
        else if (st.currentDataType === 'exo-kepler') {
            let p1 = 0, p2 = 0;
            const tonicKepler = tonicFreq * octMultiplier;
            const s1 = {val: tonicKepler}, s2 = {val: tonicKepler * modalThirdRatio}, sVel = {val: 1};

            for(let i = 0; i < audioDataSize; i++){
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                const t = i / audioDataSize;
                let baseEnv = 1.0;
                const bottomWidth = 0.02, slopeWidth = 0.15;
                const midStart = 0.5 - (bottomWidth/2), midEnd = 0.5 + (bottomWidth/2);
                
                if (t > midStart && t < midEnd) baseEnv = 0.1;
                else if (t > (midStart - slopeWidth) && t <= midStart) baseEnv = 1.0 - ((t-(midStart - slopeWidth))/slopeWidth)*0.9;
                else if (t >= midEnd && t < (midEnd + slopeWidth)) baseEnv = 0.1 + ((t-midEnd)/slopeWidth)*0.9;
                
                const rawEnv = (telemetryData[i] = processSlew(processInvert(baseEnv)));
                const white = (seededRandom() * 2 - 1) * 0.15; 
                const smoothWhite = (white + (seededRandom() * 2 - 1) * 0.15) * 0.5;
                const bendFactor = 1.0 - ((1.0 - rawEnv) * dspState.pitchDepth * 0.85);
                
                p1 += (processFreq(tonicKepler * bendFactor, s1) / 44100) * Math.PI * 2;
                p2 += (processFreq(tonicKepler * modalThirdRatio * bendFactor, s2) / 44100) * Math.PI * 2;
                const shimmer = (Math.sin(p1) * 0.28) + (Math.sin(p2) * 0.12); 
                
                const tone = smoothWhite + shimmer;
                const amp = tone * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv);
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        }
        else if (st.currentDataType === 'exo-wasp') {
            let p1 = 0, p2 = 0;
            const tonicWasp = tonicFreq * 0.5 * octMultiplier;
            const s1 = {val: tonicWasp}, s2 = {val: tonicWasp * modalFifthRatio}, sVel = {val: 1};

            for (let i = 0; i < audioDataSize; i++) {
                if (liveYield && i > 0 && (i & 0x3ffff) === 0) await this._yieldToEventLoop();
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                const t = i / audioDataSize;
                const phaseCurve = 0.82 + 0.18 * Math.cos(2 * Math.PI * t);
                const inTransit = (t >= 0.44 && t <= 0.56);
                const transitDip = inTransit ? (0.65 * Math.sin(Math.PI * (t - 0.44) / 0.12)) : 0.0;
                const baseEnv = Math.max(0.08, phaseCurve - transitDip);
                const rawEnv = (telemetryData[i] = processSlew(processInvert(baseEnv)));

                const bendFactor = 1.0 - ((1.0 - rawEnv) * dspState.pitchDepth * 0.65);
                p1 += (processFreq(tonicWasp * bendFactor, s1) / 44100) * Math.PI * 2;
                p2 += (processFreq(tonicWasp * modalFifthRatio * bendFactor, s2) / 44100) * Math.PI * 2;

                const warmTone = (Math.sin(p1) * 0.6) + (Math.sin(p2) * 0.3);
                const amp = warmTone * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv);
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        }
        else if (st.currentDataType === 'cmb-planck') {
            let p1 = 0, p2 = 0, p3 = 0;
            const tonicCMB = tonicFreq * 0.5 * octMultiplier;
            const s1 = {val: tonicCMB}, s2 = {val: tonicCMB * 2.5}, s3 = {val: tonicCMB * 3.6}, sVel = {val: 0};

            for (let i = 0; i < audioDataSize; i++) {
                if (liveYield && i > 0 && (i & 0x3ffff) === 0) await this._yieldToEventLoop();
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                const t = i / audioDataSize;
                const acousticDrift = 0.5 + 0.1 * Math.sin(2 * Math.PI * t * 1.5) + 0.05 * (seededRandom() - 0.5);
                const rawEnv = (telemetryData[i] = processSlew(processInvert(acousticDrift)));

                p1 += (processFreq(tonicCMB + (acousticDrift * 15 * dspState.pitchDepth), s1) / 44100) * Math.PI * 2;
                p2 += (processFreq((tonicCMB * 2.5) + (acousticDrift * 25 * dspState.pitchDepth), s2) / 44100) * Math.PI * 2;
                p3 += (processFreq((tonicCMB * 3.6) + (acousticDrift * 40 * dspState.pitchDepth), s3) / 44100) * Math.PI * 2;

                const pinkHiss = (seededRandom() * 2 - 1) * 0.06;
                const tone = (Math.sin(p1) * 0.45) + (Math.sin(p2) * 0.3) + (Math.sin(p3) * 0.2) + pinkHiss;
                const amp = tone * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv);
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        }
        else if (st.currentDataType === 'voyager-plasma') {
            let p1 = 0, p2 = 0;
            const tonicPlasma = tonicFreq * octMultiplier;
            const s1 = {val: tonicPlasma}, s2 = {val: tonicPlasma * 1.5}, sVel = {val: 0};

            for (let i = 0; i < audioDataSize; i++) {
                if (liveYield && i > 0 && (i & 0x3ffff) === 0) await this._yieldToEventLoop();
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                const t = i / audioDataSize;
                const whistleSweep = 1.0 + (0.6 * t) + (0.015 * Math.sin(i * 0.003));
                const rawEnv = (telemetryData[i] = processSlew(processInvert(0.4 + 0.6 * Math.sin(Math.PI * t))));

                const f1 = tonicPlasma * whistleSweep * (1.0 + (t * dspState.pitchDepth * 0.5));
                p1 += (processFreq(f1, s1) / 44100) * Math.PI * 2;
                p2 += (processFreq(f1 * 1.5, s2) / 44100) * Math.PI * 2;

                const cosmicHiss = (seededRandom() * 2 - 1) * 0.04;
                const tone = (Math.sin(p1) * 0.6) + (Math.sin(p2) * 0.25) + cosmicHiss;
                const amp = tone * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv);
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        }
        else if (st.currentDataType === 'frb-repeater') {
            let p1 = 0;
            const tonicFRB = tonicFreq * octMultiplier;
            const s1 = {val: tonicFRB}, sVel = {val: 0};
            const burstsPerPhrase = Math.max(2, Math.round(4 * totalBars));

            for (let i = 0; i < audioDataSize; i++) {
                if (liveYield && i > 0 && (i & 0x3ffff) === 0) await this._yieldToEventLoop();
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                const t = i / audioDataSize;
                const burstCycle = (t * burstsPerPhrase) % 1.0;
                const burstEnv = Math.exp(-burstCycle * 14.0);
                const rawEnv = (telemetryData[i] = processSlew(processInvert(Math.max(0.01, burstEnv))));

                const dispersionRatio = 1.0 + (1.8 * Math.exp(-burstCycle * 8.0) * (dspState.pitchDepth > 0 ? dspState.pitchDepth : 0.5));
                p1 += (processFreq(tonicFRB * dispersionRatio, s1) / 44100) * Math.PI * 2;

                const radioStatic = (seededRandom() * 2 - 1) * 0.1 * burstEnv;
                const tone = (Math.sin(p1) * 0.85 + radioStatic) * burstEnv;
                const amp = tone * processVelocity(rawEnv, sVel) * processDensity(i, rawEnv);
                audioData[i] = applySVF(amp, getCutoffHz(rawEnv));
            }
        }
        else if ((st.currentDataType.startsWith('custom_') || getStockSamples(st.currentDataType)) && st.customSamples && st.customSamples.length > 0) {
            // Custom ingest: normalized [0,1] samples are stretched across the whole metric loop.
            const samples = st.customSamples;
            const last = samples.length - 1;
            let phase = 0;
            // Pulsars tile their single-rotation profile at the native period; all others stretch over the phrase.
            const repeat = getRepeatInfo(st.currentDataType, config && config.repeatMode);
            let tileCycles = repeat.repeatMode === 'native-period'
                ? tileCycleCount(audioDataSize / 44100, repeat.periodSec)
                : 1;
            // Playback archetype (when set): pulse-train tiles the 1,024-point table every periodMs across the loop;
            // event-sweep stretches once; wavetable loops the table as a single-cycle oscillator.
            const archetype = st.customArchetype || null;
            const isWavetable = archetype === ARCHETYPES.WAVETABLE;
            if (archetype) {
                const forcedStretch = config && config.repeatMode === 'phrase-stretch';
                tileCycles = (archetype === ARCHETYPES.PULSE && !forcedStretch)
                    ? tileCycleCount(audioDataSize / 44100, clampPeriodMs(st.customPeriodMs) / 1000)
                    : 1;
            }
            const wavetable = isWavetable ? toWavetable(samples) : null;
            st.repeatMode = repeat.repeatMode;
            st.tileCycles = tileCycles;
            const sFreq = {val: 40 * octMultiplier}, sVel = {val: 0};
            let wtPhase = 0;
            // Neutral audition gain whenever no dynamics module is shaping the sine (B == C parity)
            customNeutralGain = !isVelMapped && !isDensityMapped && !isFiltMapped;
            customLevelCal = true;
            if (densityGridActive) {
                // Same dataset envelope lookup as the per-sample `raw` below (processSlew/processInvert are identity here).
                const datasetEnvAt = (idx) => {
                    const p = tileCycles > 1
                        ? (((idx * tileCycles) / audioDataSize) % 1) * last
                        : (audioDataSize > 1 ? (idx / (audioDataSize - 1)) * last : 0);
                    const a0 = Math.floor(p);
                    const a1 = Math.min(last, a0 + 1);
                    return Math.max(0, Math.min(1, samples[a0] + (samples[a1] - samples[a0]) * (p - a0)));
                };
                const stepPeak = new Float32Array(stepCount);
                for (let idx = 0; idx < audioDataSize; idx++) {
                    const s = Math.min(stepCount - 1, Math.floor(idx / stepSamples));
                    const v = datasetEnvAt(idx);
                    if (v > stepPeak[s]) stepPeak[s] = v;
                }
                let minStepPeak = Infinity;
                let maxStepPeak = -Infinity;
                for (let s = 0; s < stepCount; s++) {
                    if (stepPeak[s] < minStepPeak) minStepPeak = stepPeak[s];
                    if (stepPeak[s] > maxStepPeak) maxStepPeak = stepPeak[s];
                }
                stepNormEnergies = new Float32Array(stepCount);
                const stepRange = maxStepPeak - minStepPeak;
                for (let s = 0; s < stepCount; s++) {
                    stepNormEnergies[s] = stepRange > 1e-4
                        ? Math.max(0, Math.min(1, (stepPeak[s] - minStepPeak) / stepRange))
                        : Math.max(0, Math.min(1, stepPeak[s]));
                }
            }
            if (isFiltMapped && config && config.filtDrawerCutoff) {
                // Mean power of the live filter response over the frequencies this dataset actually plays
                const probes = 64;
                let power = 0;
                for (let p = 0; p < probes; p++) {
                    const sv = samples[Math.min(last, Math.floor((p / probes) * samples.length))];
                    const hz = recipeValueToHz(Math.max(0, Math.min(1, sv)), st.customRecipe, tonicFreq) * octMultiplier;
                    const mag = biquadMagnitude(fMode, hz, config.filtDrawerCutoff, config.filtDrawerQ, 44100);
                    power += mag * mag;
                }
                const meanMag = Math.sqrt(power / probes);
                customFilterMakeup = Math.max(0.5, Math.min(2, 1 / Math.max(1e-3, meanMag)));
            }

            for (let i = 0; i < audioDataSize; i++) {
                if (liveYield && i > 0 && (i & 0x3ffff) === 0) await this._yieldToEventLoop();
                dspState.pitchDepth += (targetPDepth - dspState.pitchDepth) * paramSlewAlpha;
                dspState.filtCutoff += (targetFCutoff - dspState.filtCutoff) * paramSlewAlpha;
                dspState.filtDepth += (targetFDepth - dspState.filtDepth) * paramSlewAlpha;
                dspState.slewAttack += (targetSlewAttack - dspState.slewAttack) * paramSlewAlpha;
                dspState.slewDecay += (targetSlewDecay - dspState.slewDecay) * paramSlewAlpha;

                // Linear read across the sample vector: i in [0, audioDataSize-1] -> [0, last]
                const pos = tileCycles > 1
                    ? (((i * tileCycles) / audioDataSize) % 1) * last
                    : (audioDataSize > 1 ? (i / (audioDataSize - 1)) * last : 0);
                const i0 = Math.floor(pos);
                const i1 = Math.min(last, i0 + 1);
                const raw = samples[i0] + (samples[i1] - samples[i0]) * (pos - i0);
                const s = (telemetryData[i] = processSlew(processInvert(Math.max(0, Math.min(1, raw)))));

                // Native baseline = the inducted conditioning recipe (register + quantize), identical to the
                // Ingest Lab audition path; legacy records default to continuous 'sub' (30-120 Hz); the
                // 5-tier ladder (sub/bass/mid/treble/shimmer, legacy baritone/high aliased) is resolved in conditioning.js.
                const baseFreq = recipeValueToHz(s, st.customRecipe, tonicFreq);
                // Pitch mapping (register / detune / depth) modulates around that baseline; when pitch is
                // off or bypassed octMultiplier == 1 and the bend is 0, leaving baseFreq untouched.
                const bendFactor = isPitchMapped ? dspState.pitchDepth : 0;
                const freq = baseFreq * octMultiplier * Math.pow(2, (s - 0.5) * bendFactor * 2);
                phase += (processFreq(freq, sFreq) / 44100) * Math.PI * 2;

                if (isWavetable) {
                    // Single-cycle oscillator: the played note frequency (tonic x register) steps through the 1,024-point table.
                    wtPhase += (processFreq(tonicFreq * octMultiplier, sFreq) / 44100) * Math.PI * 2;
                    const wave = readWavetable(wavetable, wtPhase);
                    if (customNeutralGain) {
                        audioData[i] = wave;
                    } else {
                        const env = processVelocity(s, sVel);
                        const gate = processDensity(i, env);
                        audioData[i] = applySVF(wave, getCutoffHz(env)) * gate;
                    }
                } else if (customNeutralGain) {
                    // Scratchpad-parity continuous wave: pure sine, no dynamics shaping
                    audioData[i] = Math.sin(phase);
                } else {
                    const env = processVelocity(s, sVel);
                    const gate = processDensity(i, env);
                    audioData[i] = applySVF(Math.sin(phase), getCutoffHz(env)) * gate;
                }
            }
            // Saved Edit Prep gate (Silence Below Floor): conditioned values under GATE_LEVEL are silent, as in Vault [ ▶ PLAY ].
            if (st.customRecipe && st.customRecipe.gate) {
                for (let i = 0; i < audioDataSize; i++) {
                    if (liveYield && i > 0 && (i & 0x3ffff) === 0) await this._yieldToEventLoop();
                    if (telemetryData[i] < GATE_LEVEL) audioData[i] = 0;
                }
            }
        }
        else {
            // Terminal fallback (unknown dataType, or a custom_ id with no vault payload):
            // soft 55 Hz sub-sine drone so the engine never goes silent or replays stale audio.
            let phase = 0;
            const droneInc = (2 * Math.PI * 55) / 44100;
            for (let i = 0; i < audioDataSize; i++) {
                if (liveYield && i > 0 && (i & 0x3ffff) === 0) await this._yieldToEventLoop();
                phase += droneInc;
                telemetryData[i] = 0.5;
                audioData[i] = Math.sin(phase) * 0.5;
            }
        }
            if (envCapturePass) {
                // Pass 1 result: deterministic envelope buffer -> per-step normalized energies (same rule as the custom branch).
                const rawEnvBuf = new Float32Array(audioDataSize);
                for (let i = 0; i < audioDataSize; i++) rawEnvBuf[i] = Math.max(0, Math.min(1, telemetryData[i]));
                const stepPeak = new Float32Array(stepCount);
                for (let idx = 0; idx < audioDataSize; idx++) {
                    const s = Math.min(stepCount - 1, Math.floor(idx / stepSamples));
                    if (rawEnvBuf[idx] > stepPeak[s]) stepPeak[s] = rawEnvBuf[idx];
                }
                let minStepPeak = Infinity;
                let maxStepPeak = -Infinity;
                for (let s = 0; s < stepCount; s++) {
                    if (stepPeak[s] < minStepPeak) minStepPeak = stepPeak[s];
                    if (stepPeak[s] > maxStepPeak) maxStepPeak = stepPeak[s];
                }
                stepNormEnergies = new Float32Array(stepCount);
                const stepRange = maxStepPeak - minStepPeak;
                for (let s = 0; s < stepCount; s++) {
                    stepNormEnergies[s] = stepRange > 1e-4
                        ? Math.max(0, Math.min(1, (stepPeak[s] - minStepPeak) / stepRange))
                        : Math.max(0, Math.min(1, stepPeak[s]));
                }
                envCapturePass = false;
            }
        } // end deterministic two-pass stock render


        // Zone C1 EXCITER: non-harmonic modes REPLACE the HARMONIC signal with the telemetry-driven exciter source BEFORE Filter so Filter shapes the exciter output.
        // HARMONIC / invalid skips state creation and per-sample calls entirely (bit-identical bypass).
        // Non-harmonic exciters (pulse / chime / shard / contour) are rendered per-sample here, with pitch, velocity and rhythm
        // flowing through the same processFreq / processVelocity / processDensity stages used by the other modules.
        const exciterDspMode = (config && config.exciterMode && config.exciterMode !== 'harmonic' && EXCITER_MODES.includes(config.exciterMode))
            ? config.exciterMode : undefined;
        if (exciterDspMode) {
            const exciterState = createPhysicalExciterState(PCM_SR, exciterDspMode, undefined, { domain: config.exciterDomain });
            const exciterVel = { val: 0 };
            // Per-sample pitch path: Octave, Tune to Scale and Glide all flow through processFreq (clean state at the register).
            const exciterPitch = { val: tonicFreq * octMultiplier };
            for (let i = 0; i < audioDataSize; i++) {
                if (liveYield && i > 0 && (i & 0x3ffff) === 0) await this._yieldToEventLoop();
                const env = telemetryData[i] || 0;
                const sampleFreq = processFreq(tonicFreq * octMultiplier, exciterPitch);
                const rawExciter = renderExciterSample(exciterState, {
                    val: env,
                    freq: sampleFreq,
                    velGain: processVelocity(env, exciterVel)
                });
                // Rhythm gates the exciter output directly (dry = unity), so resting steps fall silent.
                const denseGain = processDensity(i, env);
                audioData[i] = Math.max(-1, Math.min(1, rawExciter * denseGain));
            }
        }

        // 05 FILTER DRY/WET: dry copy captured before VOCAL WAH (offline static filter is bypassed, so this is pre-filter).
        // Blend runs whenever the module is mapped and mix < 100 (with or without the Sound Shaper).
        const filterMix = (config && config.mapFilter) ? dspMixWet(config.filterMix) : 100;
        const filterDryBuf = (config && config.mapFilter && filterMix < 100) ? audioData.slice(0, audioDataSize) : null;
        if (config && config.mapFilter && config.filtSoundShaper) {
            applyVocalWahPCM(audioData, audioDataSize, config.filtDrawerCutoff || 2500, config.filtCutoffHigh || 3400, config.filtDrawerQ || 1.5, config.filtSoundShaper, config.filtType || 'lowpass', Number(config.tempo) || this.currentBpm || 120, 44100, Boolean(config.filtPipSnap));
        }
        if (filterDryBuf) dspMixBlend(audioData, filterDryBuf, audioDataSize, filterMix);

        let max = 0.001;
        for (let i = 0; i < audioDataSize; i++) {
            if (liveYield && i > 0 && (i & 0x3ffff) === 0) await this._yieldToEventLoop();
            if (Math.abs(audioData[i]) > max) max = Math.abs(audioData[i]);
        }
        for (let i = 0; i < audioDataSize; i++) {
            if (liveYield && i > 0 && (i & 0x3ffff) === 0) await this._yieldToEventLoop();
            audioData[i] = (audioData[i] / max) * 0.8;
        }
        if (customLevelCal) {
            // Filter-choke fix: custom_ tracks land on the same calibrated peak with Filter OFF or ON, so toggling
            // the Filter module never produces a ~10 dB level jump (previously only the all-off path was scaled).
            // Audition level parity: both Lab and Track render a per-channel peak of PREVIEW_BUFFER_PEAK (0.25).
            // applyStereoPan sends centre-panned audio through cos(pi/4) = 1/sqrt(2) per channel, so the pre-pan
            // buffer stage compensates by sqrt(2) while the pan module is not mapping (centre position).
            const panLawComp = (config && config.mapPan) ? 1 : Math.SQRT2;
            const rawScale = (PREVIEW_BUFFER_PEAK * panLawComp * customFilterMakeup) / 0.8;
            for (let i = 0; i < audioDataSize; i++) audioData[i] *= rawScale;
        }

        // Carry synthesis-scope locals for the post-shaper stage (snapshot only; the stage still runs inline here).
        st.postCarry = { customNeutralGain, customLevelCal, customFilterMakeup };
        // Pre-shaper snapshot (one-shot): taken after synthesis and BEFORE _renderTrackPostShaperPCM mutates audioData.
        // Only the wet render of a pre-shaper cache miss arms st.pitchPreShaperSig, so dry / other passes never capture.
        if (st.pitchPreShaperSig && config && config.mapPitch) {
            st.pitchPreShaperCache = { sig: st.pitchPreShaperSig, snap: this._snapshotPreShaperState(st) };
        }
        st.pitchPreShaperSig = null;

        await this._renderTrackPostShaperPCM(st, config, exciterDspMode);
    }

    /**
     * Post-synthesis stage of _renderTrackPCM: Sound Shaper pitch (VOCAL GLIDE), overdrive, delay (bypassed offline),
     * density, tilt, pan, reverb, EQ, compressor and loop tail-wrap, in the original order. Reads only st and config
     * plus the exciterDspMode flag; the synthesis-scope carries live on st.postCarry (set before the shaper).
     */
    async _renderTrackPostShaperPCM(st, config, exciterDspMode) {
        const audioDataSize = st.audioDataSize;
        const audioData = st.audioData;

        // 02 PITCH VOCAL GLIDE: in FX mode the live sourceNode.detune (_applyModuleShaperLive) owns the sweep, so the
        // offline warp is NOT baked into the played buffer (baking it too would double-apply the shaper). config.pitchShaper
        // is null when RAW (rackBypassed) is engaged, so RAW never reaches a sweep here either way.
        // DRY/WET harmonizer: when mix < 100 the unshifted dry copy is captured here and blended back after the shift.
        // The DRY/WET blend against the unshifted render is applied by generateTrackBuffer (_renderPitchDryPCM).

        // Overdrive wrapped in the Pre/Post RMS energy anchor (mono): drive / mix change texture, not loudness
        // mix <= 0.1% is a true bypass: skip the RMS-anchor wrapper so the PCM stays bit-identical to enabled = false
        if (config && config.enableOverdrive && Number(config.overdriveMix ?? 50) > 0.1) {
            // GRIT PULSE (shaper ON): offline uses ONE phase-0 drive/tone for the full loop (known limitation: the live
            // path sweeps per block; a per-block offline sweep needs stateful IIR changes in overdrive-engine.js).
            let odConfig = config;
            if (config.overdriveShaper) {
                const r = computeOverdriveGritPulse((config.overdriveDrive ?? 15) / 100, config.overdriveTone ?? 800,
                    config.overdriveShaper, 0, Number(config.tempo) || this.currentBpm || 120, (config.overdriveDriveMax ?? 85) / 100);
                odConfig = { ...config, overdriveDrive: r.targetDrive * 100, overdriveTone: r.targetTone };
            }
            this._applyRMSAnchor(audioData, null, (buf) => applyOverdrive(buf, audioDataSize, odConfig));
        }

        // Delay insert (post-Overdrive, pre-Pan): cyclic feedback delay rendered into the mono PCM.
        // The delay line wraps modulo the loop length, so echoes cross the metric loop boundary
        // seamlessly. Playback and WAV export both read this buffer, so they are identical.
        // The whole block (including its internal peak re-normalisation) sits inside the RMS anchor.
        if (!OFFLINE_DELAY_BYPASS && config && config.enableDelay && config.delayMix > 0.001) {
          // DUB THROW (shaper ON): phase-0 mix/feedback; feedback hard-clamped to 0.88 and delayTime never touched
          let dlyMix = config.delayMix;
          let dlyFb = Number(config.delayFeedback) || 0;
          if (config.delayShaper) {
            const rd = computeDelayDubThrow(config.delayMix, dlyFb, config.delayShaper, 0, Number(config.tempo) || this.currentBpm || 120);
            dlyMix = rd.targetMix;
            dlyFb = rd.targetFeedback;
          }
          this._applyRMSAnchor(audioData, null, (audioData) => {
            const N = audioDataSize;
            const bpmNow = Number(config.tempo) || this.currentBpm || 120;
            const D = Math.round((60 / bpmNow) * (config.delayBeats || 0.5) * 44100);
            const clampedFeedback = Math.min(dlyFb, DELAY_FB_CEILING);
            const fb = Math.max(0, clampedFeedback);
            const mix = Math.min(1, Math.max(0, dlyMix));
            if (D >= 1 && N > 1) {
                const dry = new Float32Array(audioData);
                const echo = new Float32Array(N);
                // y[i] = x[i] + fb * y[(i - D + N) % N] expanded as a cyclic echo series:
                // y = x + sum_k fb^k * x[(i - kD + N) % N] until the tail is inaudible
                let gain = fb;
                for (let k = 1; k <= 64 && gain > 0.001; k++, gain *= fb) {
                    const shift = (k * D) % N;
                    for (let i = 0; i < N; i++) {
                        let j = i - shift;
                        if (j < 0) j += N;
                        echo[i] += gain * dry[j];
                    }
                }
                // Equal-power crossfade (Quarter-Sine): the wet path carries ONLY the echo signal
                const mixTheta = mix * (Math.PI / 2);
                const gDry = Math.cos(mixTheta);
                const gWet = Math.sin(mixTheta);
                let wetPeak = 0.001;
                for (let i = 0; i < N; i++) {
                    const out = dry[i] * gDry + echo[i] * gWet;
                    audioData[i] = out;
                    if (Math.abs(out) > wetPeak) wetPeak = Math.abs(out);
                }
                for (let i = 0; i < N; i++) {
                    audioData[i] = (audioData[i] / wetPeak) * 0.8;
                }
            }
          });
        }

        // Kinetic gate VCA (live gateNode sits post-reverb / pre-pan): rhythmic 8th-note chop, pre-pan on mono PCM
        // 0% === module off: mix 0 or enabled=false skips the gate and the blend (dry = ungated signal, delta < 1e-6)
        const densityOn = Boolean(config && config.mapDensity);
        const densityMix = densityOn ? dspMixWet(config.densityMix) : 0;
        // Non-harmonic exciter tracks are already gated per-sample at the exciter stage (line ~4519); skip the redundant post-normalization gate to avoid double-gating.
        const densityGateActive = Boolean(config && config.kineticGate && densityOn && densityMix > 0) && !exciterDspMode;
        const densityDryBuf = (densityGateActive && densityMix < 100) ? audioData.slice(0, audioDataSize) : null;
        if (densityGateActive) {
            const bpmGate = Number(config.tempo) || this.currentBpm || 120;
            if (config.densityShaper) {
                const dm = config.densityShaper;
                applyShapedKineticGatePCM(audioData, audioDataSize, bpmGate, dm, (config.denseDepth ?? 75) / 100, (config.denseGate ?? 50) / 100);
            } else {
                applyKineticGatePCM(audioData, audioDataSize, bpmGate);
            }
        }
        if (densityDryBuf) {
          const wLin = densityMix / 100;
          for (let i = 0; i < audioDataSize; i++) audioData[i] = densityDryBuf[i] * (1 - wLin) + audioData[i] * wLin;
        }

        // 11 ARPEGGIATOR (FX only): scale-locked layer on the C0 conductor scale and C0 tempo. Pre-pan mono PCM.
        if (config && config.mapArpeggiator && config.arpParams && !config.isBypassed) {
          // Source blend: pre-arp snapshot only when timbre > 0 (no allocation at timbre 0).
          const arpBase = config.arpParams.timbre > 0 ? audioData.slice(0, audioDataSize) : null;
          applyArpeggiatorPCM(audioData, audioDataSize, {
            ...config.arpParams,
            scale: config.conductorScale || config.scale,
            bpm: Number(config.tempo) || this.currentBpm || 120,
          }, arpBase);
        }
        // C1 TILT (offline mirror of the live shelves): same coefficients, RAW bypasses. Pre-pan mono PCM.
        applyTiltPCM(audioData, Number(config && config.tilt != null ? config.tilt : 0), { bypass: Boolean(config && config.isBypassed) && !config.tiltC2Idle });

        this.applyStereoPan(st, config);

        // Render Reverb Engine (Dual Mode: Freeverb or OpenAIR IR Convolution), wrapped in the stereo RMS anchor
        if (!(config && config.skipReverb) && st.reverbState.enable && st.reverbState.wetRatio > 0.001) {
            await this._applyRMSAnchor(st.audioDataL, st.audioDataR, async (bufL, bufR) => {
                if ((st.reverbState.mode === 'ir' || st.reverbState.mode === 'conv') && st.reverbState.irEngine && st.reverbState.irEngine.isLoaded) {
                    // Render pure wet (wetRatio = 1 on copies), RMS-match to dry, then equal-power sum
                    const n = st.audioDataSize;
                    const wetL = new Float32Array(bufL.subarray(0, n));
                    const wetR = new Float32Array(bufR.subarray(0, n));
                    await st.reverbState.irEngine.renderConvolution(
                        wetL,
                        wetR,
                        n,
                        st.reverbState.irPreDelay,
                        1.0,
                        st.reverbState.irId || 'deep_space',
                        {
                            damp: st.reverbState.irDamp,
                            reverse: st.reverbState.irReverse,
                            decay: st.reverbState.decaySec,
                            size: st.reverbState.size,
                            lowCut: st.reverbState.lowCut,
                        }
                    );
                    let pDry = 0, pWet = 0;
                    for (let i = 0; i < n; i++) {
                        pDry += bufL[i] * bufL[i] + bufR[i] * bufR[i];
                        pWet += wetL[i] * wetL[i] + wetR[i] * wetR[i];
                    }
                    const wetMatch = pWet > 1e-12 ? Math.sqrt(pDry / pWet) : 0.0;
                    const irTheta = Math.max(0, Math.min(1, st.reverbState.wetRatio)) * (Math.PI / 2);
                    const irDry = Math.cos(irTheta);
                    const irWet = Math.sin(irTheta);
                    for (let i = 0; i < n; i++) {
                        bufL[i] = bufL[i] * irDry + wetL[i] * wetMatch * irWet;
                        bufR[i] = bufR[i] * irDry + wetR[i] * wetMatch * irWet;
                    }
                } else {
                    // 04 REVERB circuits (Room / Plate / Chamber): identical network to the live convolver IR.
                    applyReverb(
                        bufL, bufR, st.audioDataSize,
                        st.reverbState.enable, st.reverbState.decaySec,
                        st.reverbState.dampHz, st.reverbState.wetRatio,
                        st.reverbState.mode, st.reverbState.size ?? 35,
                        { preDelayMs: st.reverbState.irPreDelay, lowCutHz: st.reverbState.lowCut, diffusion: st.reverbState.diffusion, highDampHz: st.reverbState.highDamp, bloomEnv: this._reverbBloomEnvelope(st, config, st.audioDataSize), morph: this._reverbMorph(st, st.audioDataSize) }
                    );
                }
            });
        }

        // WYSIWYG 5-band EQ (post-Reverb, pre tail-wrap): same curve for live playback and WAV export
        this._applyPCMEq(st.audioDataL, st.audioDataR, st.audioDataSize, config);

        // Dynamics compressor (live dynComp sits post-EQ): dual-topology (expander/compressor) with full C2 params
        if (config && config.dynComp && config.dynCompParams) {
            applyDynCompPCM(st.audioDataL, st.audioDataR, st.audioDataSize, config.dynCompParams);
        }

        // Phrase Tail Wrapping for Seamless Loop
        const M = Math.min(1024, Math.floor(st.audioDataSize / 4));
        const headL = new Float32Array(M);
        const headR = new Float32Array(M);
        const tailL = new Float32Array(M);
        const tailR = new Float32Array(M);

        for (let i = 0; i < M; i++) {
            headL[i] = st.audioDataL[i];
            headR[i] = st.audioDataR[i];
            tailL[i] = st.audioDataL[st.audioDataSize - M + i];
            tailR[i] = st.audioDataR[st.audioDataSize - M + i];
        }

        for (let i = 0; i < M; i++) {
            const a = i / M;
            const wIn = Math.sin(0.5 * Math.PI * a);
            const wOut = Math.cos(0.5 * Math.PI * a);

            st.audioDataL[i] = headL[i] * wIn + tailL[i] * wOut;
            st.audioDataR[i] = headR[i] * wIn + tailR[i] * wOut;
        }

        const startValL = st.audioDataL[0];
        const startValR = st.audioDataR[0];

        for (let i = 0; i < M; i++) {
            const a = i / M;
            const wIn = Math.sin(0.5 * Math.PI * a);
            const wOut = Math.cos(0.5 * Math.PI * a);

            const tailIdx = st.audioDataSize - M + i;
            st.audioDataL[tailIdx] = tailL[i] * wOut + startValL * wIn;
            st.audioDataR[tailIdx] = tailR[i] * wOut + startValR * wIn;
        }
    }

    applyStereoPan(st, config) {
        if (st.audioDataL.length !== st.audioDataSize) {
            st.audioDataL = new Float32Array(st.audioDataSize);
            st.audioDataR = new Float32Array(st.audioDataSize);
        st.telemetryData = new Float32Array(st.audioDataSize);
        }

        const isPanMapped = config ? config.mapPan : true;
        // 08 PAN DRY/WET: dry = the centred stereo image (mono x cos/sin(pi/4)), i.e. mix 0 == centred L = R.
        const panMix = isPanMapped ? dspMixWet(config ? config.panMix : 100) : 100;
        const panDryL = panMix < 100 ? new Float32Array(st.audioDataSize) : null;
        const panDryR = panMix < 100 ? new Float32Array(st.audioDataSize) : null;
        const targetPanDepth = isPanMapped ? ((config ? config.panDepth : 100) / 100) : 0;
        const targetPanOffset = isPanMapped ? ((config ? config.panOffset : 0) / 100) : 0;
        const mode = ['data', 'widen', 'orbit'].includes(config ? config.panMode : 'data') ? (config ? config.panMode : 'data') : 'data';

        const paramSlewAlpha = 1 - Math.exp(-1 / (44100 * 0.02));

        const panShaper = config && config.panShaper && isPanMapped ? config.panShaper : null;
        const panBaseOffset = Math.max(-1, Math.min(1, targetPanOffset));
        const panBaseDepth = Math.max(0, Math.min(1, targetPanDepth));
        const panBpm = Number(config ? config.tempo : NaN) || this.currentBpm || 120;
        let shapedOffset = targetPanOffset;
        let shapedDepth = targetPanDepth;

        for (let i = 0; i < st.audioDataSize; i++) {
            if (panShaper && i % 32 === 0) {
                const r = computePanSpatialOrbit(panBaseOffset, panBaseDepth, panShaper, i / PCM_SR, panBpm);
                shapedOffset = r.targetOffset;
                shapedDepth = r.targetDepth;
            }
            const offsetGoal = panShaper ? shapedOffset : targetPanOffset;
            const depthGoal = panShaper ? shapedDepth : targetPanDepth;
            st.dspState.panDepth += (depthGoal - st.dspState.panDepth) * paramSlewAlpha;
            st.dspState.panOffset += (offsetGoal - st.dspState.panOffset) * paramSlewAlpha;

            const monoSample = st.audioData[i];
            let mod = 0;

            if (isPanMapped) {
                const t = i / st.audioDataSize;
                if (mode === 'orbit') mod = Math.sin(2 * Math.PI * t * st.totalBars);
                else if (mode === 'widen') mod = 0; // MID WIDEN is a spectral M/S post-pass (below), not a pan sweep
                else mod = (Math.abs(monoSample) * 2) - 1; // 'data': astrophysical flux steers placement
            }

            const panPos = Math.max(-1.0, Math.min(1.0, st.dspState.panOffset + (mod * st.dspState.panDepth)));
            const angle = (panPos + 1.0) * (Math.PI / 4);
            st.audioDataL[i] = monoSample * Math.cos(angle);
            st.audioDataR[i] = monoSample * Math.sin(angle);
            if (panDryL) {
                panDryL[i] = monoSample * Math.SQRT1_2;
                panDryR[i] = monoSample * Math.SQRT1_2;
            }
        }
        // RFC-017 MID WIDEN (offline): spectral M/S post-pass on the centred stereo image, width from the corridor.
        if (isPanMapped && mode === 'widen') {
            const span = midWidenParams(config ? config.panLeft : -50, config ? config.panRight : 50);
            applyMidWidenStereo(st.audioDataL, st.audioDataR, st.audioDataSize, PCM_SR, span.widthGain, span.centerBias);
        }
        // 08 PAN DRY/WET: out = dry * d + wet * w per channel (mix 100 skips this entirely).
        if (panDryL) {
            dspMixBlend(st.audioDataL, panDryL, st.audioDataSize, panMix);
            dspMixBlend(st.audioDataR, panDryR, st.audioDataSize, panMix);
        }

        // Spatial width + mono-maker are NOT applied per track: they run once on the true master bus
        // (MasterBusEngine live / processMasterBusOffline offline) for 1:1 live-vs-offline parity.

        // Global Anti-Alias & Highpass Filtering
        let hpfS1L = 0, hpfS2L = 0, hpfS1R = 0, hpfS2R = 0;
        let lpfS1L = 0, lpfS2L = 0, lpfS1R = 0, lpfS2R = 0;

        const gH = Math.tan(Math.PI * (25 / 44100));
        const kH = 1.414;
        const a1H = 1.0 / (1.0 + gH * (gH + kH));
        const a2H = gH * a1H;
        const a3H = gH * a2H;

        const gL = Math.tan(Math.PI * Math.min(0.48, 16000 / 44100));
        const kL = 1.414;
        const a1L = 1.0 / (1.0 + gL * (gL + kL));
        const a2L = gL * a1L;
        const a3L = gL * a2L;

        for (let i = 0; i < st.audioDataSize; i++) {
            let l = st.audioDataL[i];
            let r = st.audioDataR[i];

            const v3HL = l - hpfS2L;
            const v1HL = a1H * hpfS1L + a2H * v3HL;
            const v2HL = hpfS2L + a2H * hpfS1L + a3H * v3HL;
            hpfS1L = 2.0 * v1HL - hpfS1L;
            hpfS2L = 2.0 * v2HL - hpfS2L;
            l = l - kH * v1HL - v2HL;

            const v3HR = r - hpfS2R;
            const v1HR = a1H * hpfS1R + a2H * v3HR;
            const v2HR = hpfS2R + a2H * hpfS1R + a3H * v3HR;
            hpfS1R = 2.0 * v1HR - hpfS1R;
            hpfS2R = 2.0 * v2HR - hpfS2R;
            r = r - kH * v1HR - v2HR;

            const v3LL = l - lpfS2L;
            const v1LL = a1L * lpfS1L + a2L * v3LL;
            const v2LL = lpfS2L + a2L * lpfS1L + a3L * v3LL;
            lpfS1L = 2.0 * v1LL - lpfS1L;
            lpfS2L = 2.0 * v2LL - lpfS2L;
            l = v2LL;

            const v3LR = r - lpfS2R;
            const v1LR = a1L * lpfS1R + a2L * v3LR;
            const v2LR = lpfS2R + a2L * lpfS1R + a3L * v3LR;
            lpfS1R = 2.0 * v1LR - lpfS1R;
            lpfS2R = 2.0 * v2LR - lpfS2R;
            r = v2LR;

            st.audioDataL[i] = Math.max(-1.0, Math.min(1.0, l));
            st.audioDataR[i] = Math.max(-1.0, Math.min(1.0, r));
        }
    }

    setMasterLimiterMode(mode) {
        this.limiterMode = normalizeLimiterMode(mode);
        if (this.masterBus) this.masterBus.setParams({ limiterMode: this.limiterMode });
        else this._pendingMasterBusParams = { ...(this._pendingMasterBusParams || {}), limiterMode: this.limiterMode };
    }

    /** Live Master Bus Console parameters (EQ / COMP / Spatial / Limiter). Smoothed inside MasterBusEngine. */
    setMasterBusParams(params) {
        if (!params) return;
        const mapped = mapConsoleToMasterParams({ ...params, limiterMode: normalizeLimiterMode(params.limiterMode) });
        this.limiterMode = mapped.limiterMode;
        if (!this.masterBus) { this._pendingMasterBusParams = mapped; return; }
        this.masterBus.setParams(mapped);
    }

    /**
     * Zone C2 [ RAW ] is an insert-rack bypass only. The C3 Master Bus stays in the signal path in both states
     * (dry = 0 / wet = 1), so RAW and "all C2 modules muted" share identical master gain and EQ response.
     */
    setMasterBusRawBypass(rackBypassed) {
        this._masterBusRawBypass = rackBypassed === true;
        if (!this.audioCtx || !this.masterBusDryNode || !this.masterBusWetNode) return;
        const now = this.audioCtx.currentTime;
        this.masterBusDryNode.gain.setTargetAtTime(0, now, 0.01);
        this.masterBusWetNode.gain.setTargetAtTime(1, now, 0.01);
    }

    /** Real-time master meters for the C3 [ GR | OUT ] LED bar. Null before the audio context exists. */
    getMasterMeters() {
        if (!this.masterBus) return null;
        const levels = this.masterBus.getOutputLevels();
        const l = levels.left;
        const r = levels.right;
        return {
            grDb: this.masterBus.getGainReductionDb(),
            outPeakDb: Math.max(l.peakDb, r.peakDb),
            outRmsDb: Math.max(l.rmsDb, r.rmsDb),
            outLeftDb: l.peakDb,
            outRightDb: r.peakDb,
        };
    }

    setMasterVolume(valPercent) {
        this.masterVolVal = valPercent / 100;
        if (this.masterGainNode && this.audioCtx && !this._scrubbing && !this._presetTransitioning) {
            this.masterGainNode.gain.setValueAtTime(this.masterVolVal, this.audioCtx.currentTime);
        }
    }

    /* === [MODULE: SILENT TRANSPORT SCRUB] START === */

    /**
     * Leak-free preset swap. While playing: 20 ms gain ramp to zero (25 ms wait), stop every voice source and flush
     * delay / reverb tails, commit the new preset via `apply()`, wait for the new buffers to render,
     * then 60 ms master fade-in to the preset's masterVolume. When stopped, applies immediately.
     */
    async transitionPreset(apply) {
        const OUT_S = 0.020;
        const OUT_WAIT_MS = 25;
        const IN_S = 0.06;
        const gate = this.audioCtx && this.masterGainNode;
        if (!gate || !this.isPlaying) {
            this._presetPreviewActive = true;
            try {
                apply();
                this.waveformVersion++;
                await this._settleRenders();
            } finally {
                this._presetPreviewActive = false;
                this.waveformVersion++;
            }
            return;
        }
        if (this._presetTransitioning) {
            apply();
            return;
        }
        this._presetTransitioning = true;
        this._presetPreviewActive = true;
        try {
            const g = this.masterGainNode.gain;
            const t0 = this.audioCtx.currentTime;
            g.cancelScheduledValues(t0);
            g.setValueAtTime(g.value, t0);
            g.linearRampToValueAtTime(0, t0 + OUT_S);
            await new Promise((resolve) => setTimeout(resolve, OUT_WAIT_MS));

            // Flush: silence every stale source, stop CV timers and zero the delay / reverb wet paths so the
            // previous preset's echo and reverb tails die with the fade-out (no node teardown: graph stays wired).
            this._stopShaperModulator();
            const tNow = this.audioCtx.currentTime;
            for (const voice of this.trackVoices.values()) {
                this._stopVoiceSource(voice);
                if (voice.delayFeedback) { voice.delayFeedback.gain.cancelScheduledValues(tNow); voice.delayFeedback.gain.setValueAtTime(0, tNow); }
                if (voice.delayWet) { voice.delayWet.gain.cancelScheduledValues(tNow); voice.delayWet.gain.setValueAtTime(0, tNow); }
                if (voice.reverbGain) { voice.reverbGain.gain.cancelScheduledValues(tNow); voice.reverbGain.gain.setValueAtTime(0, tNow); }
            }
            this.activeAudioBuffer = null;
            this._pendingSeekSec = 0;
            // Park the transport: the store-driven buffer rebuild must not restart voices mid-swap; restarted cold below.
            this.isPlaying = false;

            // Apply the new preset. Bumping waveformVersion now invalidates the visualizer peak cache so it
            // paints the new track datapoints instantly; the PCM upgrade follows when regeneration completes.
            apply();
            this.waveformVersion++;
            // Yield one frame so the dropdown closes and the new preset title paints before the PCM rebuild blocks the thread.
            await new Promise(resolve => typeof requestAnimationFrame === 'function' ? requestAnimationFrame(resolve) : setTimeout(resolve, 0));

            await this._settleRenders();

            // Restart the loop on the regenerated buffers, then fade back in to the preset's master volume.
            // Cold restart from bar 0 (no stale loop phase or tails), unless the user stopped during the swap.
            if (useAppStore.getState().isPlaying) this.start(useAppStore.getState().tracks);
            const now = this.audioCtx.currentTime;
            g.cancelScheduledValues(now);
            g.setValueAtTime(0, now);
            g.linearRampToValueAtTime(this.masterVolVal, now + IN_S);
        } finally {
            // Recovery: a failed swap must never leave the transport silently parked while the store is playing.
            if (!this.isPlaying && this.audioCtx && useAppStore.getState().isPlaying) this.start(useAppStore.getState().tracks);
            this._presetPreviewActive = false;
            this._presetTransitioning = false;
            this.waveformVersion++;
        }
    }

    /** Lets the rAF-scheduled store regeneration start, then waits until every track render has finished. */
    async _settleRenders() {
        await new Promise((resolve) => setTimeout(resolve, 20));
        await this._waitForRegenerations(2000);
    }

    /** Resolves once every in-flight full or per-track render has completed (or the timeout elapses). */
    _waitForRegenerations(timeoutMs) {
        const deadline = performance.now() + timeoutMs;
        return new Promise((resolve) => {
            const check = () => {
                const busy = (this._regenPending || 0) + (this._cosmicPending || 0) > 0;
                if (!busy || performance.now() >= deadline) resolve();
                else setTimeout(check, 10);
            };
            check();
        });
    }

    /** Click-free 12ms fade-out of the master gain while the user drags the playhead. */
    beginScrub() {
        if (!this.audioCtx || !this.masterGainNode || this._scrubbing) return;
        const FADE = 0.012;
        const now = this.audioCtx.currentTime;
        const g = this.masterGainNode.gain;
        g.cancelScheduledValues(now);
        g.setValueAtTime(g.value, now);
        g.linearRampToValueAtTime(0, now + FADE);
        this._scrubbing = true;
        this._scrubFadeAt = now + FADE;
    }

    /**
     * Re-anchors every looping source at offsetSec once the fade-out has completed, then fades the
     * master gain back up over 12ms. When stopped, the offset is remembered for the next start().
     */
    commitSeek(offsetSec) {
        const phrase = this.phraseDurationSec || this.barDuration * (this.totalBars || 1) || 4;
        const offset = Number.isFinite(offsetSec) ? ((offsetSec % phrase) + phrase) % phrase : 0;
        this._pendingSeekSec = offset;

        if (!this.audioCtx || !this.masterGainNode) {
            this._scrubbing = false;
            return;
        }

        const FADE = 0.012;
        const now = this.audioCtx.currentTime;
        const t0 = Math.max(now, this._scrubFadeAt || 0); // silent point
        const g = this.masterGainNode.gain;

        if (this.isPlaying) {
            for (const voice of this.trackVoices.values()) {
                const old = voice.sourceNode;
                if (!old) continue;
                try { old.stop(t0); } catch (e) {}
                if (voice.pitchDrySource) {
                    try { voice.pitchDrySource.stop(t0); } catch (e) {}
                    try { voice.pitchDrySource.disconnect(); } catch (e) {}
                    voice.pitchDrySource = null;
                }
                if (!voice.buffer) { voice.sourceNode = null; continue; }
                const src = this.audioCtx.createBufferSource();
                src.buffer = voice.buffer;
                src.loop = true;
                if (this._lastGlobalConfig?.rackBypassed === true) {
                    if (src.playbackRate) src.playbackRate.value = 1.0;
                    if (src.detune) src.detune.value = 0;
                }
                src.connect(this._ensurePitchWetGain(voice) || this._sourceTarget(voice));
                const bufDur = voice.buffer.duration || phrase;
                const safeOff = offset % bufDur;
                src.start(t0, safeOff);
                voice.sourceNode = src;
                voice.pitchSyncStartTime = t0;
                voice.pitchSyncOffset = safeOff;
                this._applyPitchHarmonizer(voice, voice.pitchWet ?? 1);
                const trk = (this.activeTracks || []).find((t) => t.id === voice.trackId);
                if (trk && voice._route === 'live') this._startVoiceMod(voice, trk, t0, offset);
            }
            this.playStartTime = t0 - offset;
            this._pendingSeekSec = 0; // applied immediately while playing
        }

        g.cancelScheduledValues(now);
        g.setValueAtTime(this._scrubbing ? 0 : g.value, t0);
        g.linearRampToValueAtTime(this.masterVolVal, t0 + FADE);
        this._scrubbing = false;
    }

    /* === [MODULE: SILENT TRANSPORT SCRUB] END === */

    /* === [MODULE: MULTI-VOICE SYNCHRONIZED PLAYBACK] START === */

    /** Mute / solo aware list of tracks that should currently sound. */
    _getPlayableTracks(tracks) {
        const hasSolo = tracks.some((t) => this._isTrackSolo(t));
        return tracks.filter((t) => !this._isTrackMuted(t) && (!hasSolo || this._isTrackSolo(t)));
    }

    /**
     * Starts every playable track on its own looping AudioBufferSourceNode, all scheduled at one
     * shared AudioContext time so the voices stay sample-aligned.
     * @param {Array|Object} [tracks] defaults to the track list of the last generateCosmicData() call.
     */
    start(tracks) {
        this.initAudioContext();
        this._compositeDirty = true;

        let list = Array.isArray(tracks) ? tracks : (tracks ? [tracks] : this.activeTracks);
        if (!list || list.length === 0) {
            // Nothing registered yet: fall back to whichever strips already hold a buffer
            list = [...this.trackVoices.values()].map((v) => ({
                id: v.trackId,
                mixer: { volume: v.mixer.volume * 100, mute: v.mixer.mute, solo: v.mixer.solo }
            }));
        }
        this.activeTracks = list;
        this._suppressReconcile = true; // gains only: the teardown + spawn below owns the sources
        this.syncMixer(list);
        this._suppressReconcile = false;

        const playable = this._getPlayableTracks(list)
            .map((t) => this.trackVoices.get(t.id))
            .filter((v) => v && v.buffer);

        // Already playing exactly this voice set with the current buffers: gains were refreshed above
        // and same-length buffers were rewritten in place, so the loop hot-swaps without a restart.
        if (this.isPlaying) {
            const running = [...this.trackVoices.values()].filter((v) => v.sourceNode);
            const sameSet = running.length === playable.length
                && playable.every((v) => v.sourceNode && v.sourceNode.buffer === v.buffer);
            if (sameSet) {
                // Rebuild CV routing only when its structure (vector / destinations) changed
                const nowT = this.audioCtx.currentTime + 0.01;
                list.forEach((t) => {
                    const v = this.trackVoices.get(t.id);
                    if (!v || !v.sourceNode || !v.modNodes) return;
                    if (v.modNodes.signature === this._modSignature(t.modulationMatrix)) return;
                    const phrase = v.buffer.duration || this.phraseDurationSec || 1;
                    const pos = Math.max(0, nowT - this.playStartTime) % phrase;
                    this._startVoiceMod(v, t, nowT, pos);
                });
                return;
            }
            // Mute / solo changed the audible set mid-playback: route every strip, then start or stop
            // only the strips whose audibility changed. Strips that keep sounding keep their loop.
            for (const v of this.trackVoices.values()) this._routeVoice(v);
            this._reconcileSources();
            return;
        }

        this.masterGainNode.gain.setValueAtTime(this.masterVolVal, this.audioCtx.currentTime);

        // Tear down any running sources before re-triggering
        for (const voice of this.trackVoices.values()) this._stopVoiceSource(voice);

        // One shared start time keeps all voices phase-locked
        const startTime = this.audioCtx.currentTime + 0.05;

        // Route every strip (live channel strip vs bypass) before spawning its source
        for (const v of this.trackVoices.values()) this._routeVoice(v);
        playable.forEach((voice) => {
            const seek = this._pendingSeekSec || 0;
            const trk = list.find((t) => t.id === voice.trackId);
            this._spawnVoiceSource(voice, trk, startTime, seek);
        });

        this.activeAudioBuffer = playable.length > 0 ? playable[0].buffer : null;
        this.playStartTime = startTime - (this._pendingSeekSec || 0);
        this._pendingSeekSec = 0; // one-shot: later re-triggers restart from the loop head as before
        // Transport flag stays true even if every track is muted/empty, so unmuting re-triggers voices
        this.isPlaying = true;
        this._startShaperModulator();
    }

    stop() {
        this._stopShaperModulator();
        for (const voice of this.trackVoices.values()) this._stopVoiceSource(voice);
        this.sourceNode = null;
        this.activeAudioBuffer = null;
        this.isPlaying = false;
    }

    /* === [MODULE: MULTI-VOICE SYNCHRONIZED PLAYBACK] END === */
}
