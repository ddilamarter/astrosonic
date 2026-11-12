/**
 * ScratchpadSynth: isolated audition player for the Ingest Lab sandbox.
 *
 * Owns its own lazily-created AudioContext and a dedicated `previewGainNode` wired straight to
 * that context's destination. It never touches SynthEngine's masterSumNode / masterGainNode /
 * analyser / EQ chain, so previews cannot interfere with the main transport or the master bus.
 * (synth-engine.js keeps its context private per instance, so a separate context is the only
 * way to guarantee zero coupling.)
 */

import { conditionedValueToHz, toWavetable, readWavetable } from './conditioning.js';
import { renderRawLoopBuffer } from './raw-renderer.js';

export const PREVIEW_TIMBRES = Object.freeze(['sine', 'bell', 'click']);

const LOOP_SECONDS = 4;
// Mathematical parity (Track vs Lab): the Track chain attenuates its buffer by
//   trackFader (0.8) x masterFader (0.8) x monitorPad (0.2) = 0.128
// The audition slider (0.5) is folded in so that, at equal buffer peaks,
//   bufferPeak x PEAK_GAIN x 0.5 === bufferPeak x 0.128  =>  PEAK_GAIN = 0.256
export const PEAK_GAIN = 0.256;
// Normalised peak of every preview loop and of the track neutral buffer (per channel, post pan-law).
export const PREVIEW_BUFFER_PEAK = 0.25;
const DEFAULT_PREVIEW_VOLUME = 0.5; // 50% amplitude (-6 dB baseline)
const VOLUME_RAMP_SECONDS = 0.02;
const RAMP_SECONDS = 0.015;
const EDGE_FADE_SECONDS = 0.005;
const TWO_PI = Math.PI * 2;

/** End-to-end output peak of the audition at a 0..1 volume (matches a neutral track at default faders). */
/**
 * Loop length (seconds) of one transport pass, identical to synth-engine's audioDataSize derivation:
 * totalBars * (60 / bpm) * 4. Passing this as `loopSeconds` makes the audition step through the
 * conditioned points at the same rate the track engine stretches them across its loop.
 */
export function loopSecondsForBars(totalBars, bpm) {
  const bars = Number(totalBars);
  const tempo = Number(bpm);
  if (!(bars > 0) || !(tempo > 0)) return LOOP_SECONDS;
  return bars * (60 / tempo) * 4;
}

/** End-to-end output peak of the audition at a 0..1 volume (matches a neutral track at default faders). */
export function previewOutputPeak(volume = DEFAULT_PREVIEW_VOLUME) {
  const v = Number(volume);
  return PREVIEW_BUFFER_PEAK * PEAK_GAIN * Math.min(1, Math.max(0, Number.isFinite(v) ? v : DEFAULT_PREVIEW_VOLUME));
}

/** Strict neutral recipe for State A (RAW): no register shift, no quantization, no conditioning. */
export const RAW_PREVIEW_RECIPE = Object.freeze({
  register: 'mid',
  quantize: 'continuous',
  detrend: false,
  smoothing: 0,
  contrast: 1,
  sigma: 0,
  deltaMode: false
});

/**
 * Resolves audition parameters. auditionMode 'A' (RAW) forces the neutral recipe and a pure sine,
 * ignoring the supplied timbre/recipe; anything else (B / MASTERED) passes the user's values through.
 * Only the C0 conductor tonic (tonicFreq / loopSeconds) is preserved in RAW.
 */
export function resolvePreviewParams(opts = {}) {
  if (opts.auditionMode === 'A') {
    return { ...opts, timbre: 'sine', recipe: { ...RAW_PREVIEW_RECIPE } };
  }
  return { ...opts, timbre: opts.timbre || 'sine' };
}

// Linear read of a normalised curve at fractional position t in [0, 1).
function sampleCurve(data, t) {
  const n = data.length;
  const pos = t * (n - 1);
  const i = Math.floor(pos);
  const f = pos - i;
  const a = data[i];
  const b = data[Math.min(n - 1, i + 1)];
  return a + (b - a) * f;
}

/** Renders one loop of preview audio from normalised [0, 1] data. Pure; returns Float32Array. */
export function renderPreviewLoop(data, timbre, sampleRate, recipe, tonicFreq = null, loopSeconds = LOOP_SECONDS, cycles = 1) {
  const len = Math.floor(loopSeconds * sampleRate);
  const reps = Number(cycles) > 1 ? Number(cycles) : 1;
  // cycles > 1 tiles the data (native-period pulse train); 1 stretches it across the loop (identical to before).
  const readAt = (i) => sampleCurve(data, reps > 1 ? ((i * reps) / len) % 1 : i / len);
  const out = new Float32Array(len);
  if (!data || data.length < 2) return out;

  if (timbre === 'click') {
    // Pulsar Click: 64 evenly spaced pings; each one's pitch follows the data under it.
    const clicks = 64;
    const spacing = Math.floor(len / clicks);
    const decay = Math.floor(0.045 * sampleRate);
    for (let c = 0; c < clicks; c++) {
      const start = c * spacing;
      const v = sampleCurve(data, reps > 1 ? ((c / clicks) * reps) % 1 : c / clicks);
      const freq = conditionedValueToHz(v, recipe, tonicFreq);
      const amp = 0.35 + 0.65 * v;
      for (let k = 0; k < decay && start + k < len; k++) {
        const env = Math.exp(-6 * (k / decay));
        out[start + k] += Math.sin(TWO_PI * freq * (k / sampleRate)) * env * amp;
      }
    }
  } else if (timbre === 'bell') {
    // Harmonic Bell: inharmonic partials over a data-driven fundamental (110 .. 440 Hz).
    const ratios = [1, 2.76, 5.4];
    const weights = [1, 0.5, 0.25];
    const phases = [0, 0, 0];
    for (let i = 0; i < len; i++) {
      const v = readAt(i);
      const f0 = conditionedValueToHz(v, recipe, tonicFreq);
      let s = 0;
      for (let h = 0; h < ratios.length; h++) {
        phases[h] += (TWO_PI * f0 * ratios[h]) / sampleRate;
        phases[h] %= TWO_PI;
        s += Math.sin(phases[h]) * weights[h];
      }
      out[i] = (s / 1.75) * (0.4 + 0.6 * v);
    }
  } else {
    // Pure Sub-Sine: single oscillator, 40 .. 160 Hz.
    let phase = 0;
    for (let i = 0; i < len; i++) {
      const v = readAt(i);
      const f = conditionedValueToHz(v, recipe, tonicFreq);
      phase += (TWO_PI * f) / sampleRate;
      phase %= TWO_PI;
      out[i] = Math.sin(phase);
    }
  }

  // Short fades at the loop seam keep the wrap click-free.
  const edge = Math.min(Math.floor(EDGE_FADE_SECONDS * sampleRate), len >> 1);
  for (let i = 0; i < edge; i++) {
    const g = Math.sin(0.5 * Math.PI * (i / edge)); // sine-shaped 5 ms taper (matches synth-engine seam curve)
    out[i] *= g;
    out[len - 1 - i] *= g;
  }

  // Normalise to the shared preview buffer peak (0.25) so timbres audition at comparable loudness
  // and match the track neutral buffer level (see PEAK_GAIN for the destination chain).
  let peak = 0;
  for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(out[i]));
  if (peak > 0) for (let i = 0; i < len; i++) out[i] = (out[i] / peak) * PREVIEW_BUFFER_PEAK;
  return out;
}

/** Renders one loop of a single-cycle wavetable oscillator (1,024-pt table) at the given note frequency. Pure. */
export function renderWavetableLoop(data, sampleRate, loopSeconds = LOOP_SECONDS, freq = 110) {
  const len = Math.floor(loopSeconds * sampleRate);
  const out = new Float32Array(len);
  if (!data || data.length < 2) return out;
  const table = toWavetable(data);
  const f = Number(freq) > 0 ? Number(freq) : 110;
  // Round to a whole number of cycles so the loop seam is phase-continuous.
  const cycles = Math.max(1, Math.round(f * loopSeconds));
  for (let i = 0; i < len; i++) out[i] = readWavetable(table, ((i * cycles) / len) * TWO_PI);
  const edge = Math.min(Math.floor(EDGE_FADE_SECONDS * sampleRate), len >> 1);
  for (let i = 0; i < edge; i++) {
    const g = Math.sin(0.5 * Math.PI * (i / edge));
    out[i] *= g;
    out[len - 1 - i] *= g;
  }
  let peak = 0;
  for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(out[i]));
  if (peak > 0) for (let i = 0; i < len; i++) out[i] = (out[i] / peak) * PREVIEW_BUFFER_PEAK;
  return out;
}

export class ScratchpadSynthPlayer {
  constructor() {
    this.audioCtx = null;
    this.previewGainNode = null;
    this.source = null;
    this.sourceGain = null; // per-source envelope node (enables overlapping 15ms micro-crossfades)
    this.startTime = 0;
    this.playing = false;
    this.loopSeconds = LOOP_SECONDS; // length of the active loop; follows the transport bar length
    this.currentVolume = DEFAULT_PREVIEW_VOLUME; // normalised 0..1, persists across loops / re-triggers
  }

  /** Real-time audition volume (0..1). Ramps the active source gain over 20ms; stored for later previews. */
  setPreviewVolume(volume) {
    const v = Number(volume);
    this.currentVolume = Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : DEFAULT_PREVIEW_VOLUME;
    if (!this.playing || !this.audioCtx || !this.sourceGain) return;
    const now = this.audioCtx.currentTime;
    const g = this.sourceGain.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(PEAK_GAIN * this.currentVolume, now + VOLUME_RAMP_SECONDS);
  }

  _ensureContext() {
    if (!this.audioCtx) {
      const Ctx = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
      if (!Ctx) return false;
      // Create AudioContext with 44100 Hz sample rate (matching main SynthEngine for acoustic parity)
      this.audioCtx = new Ctx({ sampleRate: 44100 });
      this.previewGainNode = this.audioCtx.createGain();
      // Static bus gain; the audible envelope lives on each per-source gain node.
      this.previewGainNode.gain.value = 1;
      // Direct to the hardware destination: bypasses every master-bus node by construction.
      this.previewGainNode.connect(this.audioCtx.destination);
    }
    if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
    return true;
  }

  get isPlaying() {
    return this.playing;
  }

  /** options: { timbre = 'sine', recipe: { register, quantize } }. A bare string is accepted as the timbre. */
  playPreview(float32Array, options = {}) {
    if (!float32Array || float32Array.length < 2) return;
    if (!this._ensureContext()) return;

    const rawOpts = typeof options === 'string' ? { timbre: options } : (options || {});
    // State A (RAW) mutes all Ingest DSP: neutral recipe + pure sine; State B uses the user's settings.
    const opts = resolvePreviewParams(rawOpts);
    const timbre = opts.timbre;

    const ctx = this.audioCtx;
    const requested = Number(opts.loopSeconds);
    this.loopSeconds = requested > 0 ? requested : LOOP_SECONDS;

    let samples;
    if (opts.auditionMode === 'A') {
      // RAW path: delegate to shared pure L3 renderer (no timbre harmonics, no Ingest DSP)
      samples = renderRawLoopBuffer({
        samples: float32Array,
        archetype: opts.archetype || 'event-sweep',
        periodMs: opts.periodMs || 89.3,
        tonicFreq: opts.tonicFreq,
        octMultiplier: 1,
        loopSeconds: this.loopSeconds,
        sampleRate: ctx.sampleRate
      });
    } else {
      // MASTERED path: legacy preview loop with timbre harmonics + Ingest DSP
      samples = opts.archetype === 'wavetable'
        ? renderWavetableLoop(float32Array, ctx.sampleRate, this.loopSeconds, opts.tonicFreq)
        : renderPreviewLoop(float32Array, timbre, ctx.sampleRate, opts.recipe, opts.tonicFreq, this.loopSeconds, opts.cycles);
    }

    const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
    buffer.getChannelData(0).set(samples);

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const srcGain = ctx.createGain();
    srcGain.gain.value = 0;
    src.connect(srcGain);
    srcGain.connect(this.previewGainNode);

    const now = ctx.currentTime;

    // Micro-crossfade: fade the active source out while the new one fades in (same 15ms window).
    this._fadeOutActive(now);

    const g = srcGain.gain;
    g.setValueAtTime(0, now);
    g.linearRampToValueAtTime(PEAK_GAIN * this.currentVolume, now + RAMP_SECONDS);

    src.start(now);
    this.source = src;
    this.sourceGain = srcGain;
    this.startTime = now;
    this.playing = true;
  }

  stopPreview() {
    if (!this.audioCtx) return;
    this.playing = false;
    this._fadeOutActive(this.audioCtx.currentTime);
  }

  // 15ms linear ramp-down on the active source, then stop + disconnect once the ramp has completed.
  _fadeOutActive(now) {
    const src = this.source;
    const srcGain = this.sourceGain;
    this.source = null;
    this.sourceGain = null;
    if (!src) return;
    if (srcGain) {
      const g = srcGain.gain;
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(0.0001, now + RAMP_SECONDS);
    }
    try { src.stop(now + RAMP_SECONDS + 0.005); } catch { /* already stopped */ }
    src.onended = () => {
      try { src.disconnect(); } catch { /* noop */ }
      if (srcGain) { try { srcGain.disconnect(); } catch { /* noop */ } }
    };
  }

  /** Normalised loop phase 0..1 (0 when idle) for locking canvas playhead animation. */
  getCurrentPhase() {
    if (!this.playing || !this.audioCtx) return 0;
    const elapsed = this.audioCtx.currentTime - this.startTime;
    const phase = (elapsed % this.loopSeconds) / this.loopSeconds;
    return phase < 0 ? 0 : phase;
  }

}

export const ScratchpadSynth = new ScratchpadSynthPlayer();
export default ScratchpadSynth;

