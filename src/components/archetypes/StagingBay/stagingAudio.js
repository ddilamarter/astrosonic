// Lightweight Web Audio synth for the StagingBay: oscillator -> gate gain -> voice gain -> master gain.
import { BEAT_SEC, BAR_SEC, GATE_LEVEL, valueToHz, valueToHzRange } from './sanitizerDsp.js';
import { renderRawLoopBuffer } from '../../../dsp/raw-renderer.js';

const FADE_SEC = 0.12;
const TICK_MS = 40;
// DSP MONITOR crossfade between the PREPARED and RAW bus gains (live toggle while playing).
const MONITOR_XFADE_SEC = 0.015;

/** Pure RAW buffer generator shared with Main Deck [ RAW ] (no AudioContext dependency). */
export function renderStagingRawAudition(renderParams) {
  return renderRawLoopBuffer(renderParams);
}

// Last Vault RAW audition PCM (DEV probe source for TD-001 parity). Set only by playRawSource.
let lastVaultProbe = null;
export function getVaultProbeBuffer() {
  return lastVaultProbe;
}

export class StagingAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.voices = new Set();
    this.timer = null;
    this.volume = 70;
    this.preparedBus = null;
    this.rawBus = null;
    this.rawSource = null;
    this.monitor = 'prepared';
  }

  ensure() {
    if (typeof window === 'undefined') return false;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.levelFor(this.volume);
      this.master.connect(this.ctx.destination);
      this.preparedBus = this.ctx.createGain();
      this.rawBus = this.ctx.createGain();
      this.preparedBus.gain.value = 1;
      this.rawBus.gain.value = 0;
      this.preparedBus.connect(this.master);
      this.rawBus.connect(this.master);
    }
    if (this.ctx.state === 'suspended' && this.ctx.resume) this.ctx.resume();
    return true;
  }

  levelFor(pct) {
    const v = Math.min(100, Math.max(0, pct)) / 100;
    return v * v * 0.25;
  }

  setVolume(pct) {
    this.volume = pct;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.levelFor(pct), this.ctx.currentTime, 0.02);
    }
  }

  nextBeat() {
    const t = this.ctx.currentTime;
    return Math.ceil(t / BEAT_SEC) * BEAT_SEC;
  }

  /**
   * Start a looping voice. getState() -> { data, octave, bars, silent } is polled live
   * so prep tweaks and dead-channel selection are audible immediately.
   * Existing voices crossfade out. beatSync delays the start to the next beat.
   */
  start(getState, { beatSync = false } = {}) {
    if (!this.ensure()) return null;
    const now = this.ctx.currentTime;
    const startAt = beatSync ? this.nextBeat() : now;
    this.stopAll(startAt);

    const { osc, gate, voiceGain } = this.createSandboxVoice(startAt);
    this.setMonitor('prepared');

    const voice = { osc, gate, voiceGain, startAt, getState };
    this.voices.add(voice);
    this.applyState(voice, now);
    if (!this.timer) this.timer = setInterval(() => this.tick(), TICK_MS);
    return voice;
  }

  // [SANDBOX-FALLBACK-BEGIN] Isolated sanitizer voice (no-vault sandbox + PREPARED monitor). The only oscillator
  // permitted under src/components by the EOSS single-engine gate. RAW audition never reaches this path.
  createSandboxVoice(startAt) {
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    const gate = this.ctx.createGain();
    const voiceGain = this.ctx.createGain();
    gate.gain.value = 0;
    voiceGain.gain.setValueAtTime(0, startAt);
    voiceGain.gain.linearRampToValueAtTime(1, startAt + FADE_SEC);
    osc.connect(gate);
    gate.connect(voiceGain);
    voiceGain.connect(this.preparedBus);
    osc.frequency.value = 220;
    osc.start(startAt);
    return { osc, gate, voiceGain };
  }
  // [SANDBOX-FALLBACK-END]

  applyState(voice, now) {
    const st = voice.getState();
    if (!st || !st.data || st.data.length === 0) {
      voice.gate.gain.setTargetAtTime(0, now, 0.01);
      return;
    }
    const elapsed = Math.max(0, now - voice.startAt);
    const loopSec = BAR_SEC * (st.bars || 1);
    const pos = (elapsed % loopSec) / loopSec;
    const value = st.data[Math.min(st.data.length - 1, Math.floor(pos * st.data.length))];
    const hasRange = Number.isFinite(st.floorHz) && Number.isFinite(st.ceilHz) && st.floorHz > 0 && st.ceilHz > st.floorHz;
    const hz = hasRange ? valueToHzRange(value, st.floorHz, st.ceilHz) : valueToHz(value, st.octave);
    voice.osc.frequency.setTargetAtTime(hz, now, 0.01);
    const gated = st.gate && value < GATE_LEVEL;
    voice.gate.gain.setTargetAtTime(st.silent || gated ? 0 : 1, now, 0.01);
  }

  tick() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.voices.forEach((voice) => this.applyState(voice, now));
  }

  stopVoice(voice, at) {
    if (!voice || !this.ctx || !this.voices.has(voice)) return;
    const t = Math.max(at ?? this.ctx.currentTime, this.ctx.currentTime);
    this.voices.delete(voice);
    try {
      voice.voiceGain.gain.cancelScheduledValues(t);
      voice.voiceGain.gain.setValueAtTime(voice.voiceGain.gain.value, t);
      voice.voiceGain.gain.linearRampToValueAtTime(0, t + FADE_SEC);
      voice.osc.stop(t + FADE_SEC + 0.05);
    } catch (e) {
      /* oscillator already stopped */
    }
    if (this.voices.size === 0 && this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  stopAll(at) {
    Array.from(this.voices).forEach((v) => this.stopVoice(v, at));
    this.stopRaw();
  }

  /**
   * RAW audition: loops the exact buffer produced by renderStagingRawAudition(renderParams).
   * renderParams must come from resolveRawAuditionParams (same resolver as Main Deck [ RAW ]).
   */
  startRaw(renderParams) {
    if (!this.ensure()) return null;
    this.stopAll(this.ctx.currentTime);
    const src = this.playRawSource(renderParams);
    this.setMonitor('raw');
    return src;
  }

  // Loops the RAW buffer into the RAW bus without stopping other voices (used by startRaw and startMonitor).
  playRawSource(renderParams) {
    const pcm = renderStagingRawAudition(renderParams);
    lastVaultProbe = { samples: pcm, sampleRate: renderParams.sampleRate };
    const buf = this.ctx.createBuffer(1, pcm.length, renderParams.sampleRate);
    buf.copyToChannel(pcm, 0);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(this.rawBus);
    src.start(this.ctx.currentTime);
    this.rawSource = src;
    return src;
  }

  /**
   * DSP MONITOR session: the prepared voice and (optional) RAW loop run together; only the bus gains differ.
   * Toggling the monitor afterwards calls setMonitor() and crossfades on the fly, with no STOP -> PLAY.
   */
  startMonitor(getState, { rawParams = null, beatSync = false, mode = 'prepared' } = {}) {
    const voice = this.start(getState, { beatSync });
    if (!voice) return null;
    if (rawParams) this.playRawSource(rawParams);
    this.setMonitor(mode);
    return voice;
  }

  /** Crossfades the audible output to 'raw' or 'prepared' over MONITOR_XFADE_SEC. RAW falls back to prepared if no RAW loop exists. */
  setMonitor(mode) {
    if (!this.ctx || !this.preparedBus || !this.rawBus) return;
    const wantRaw = mode === 'raw' && !!this.rawSource;
    const t = this.ctx.currentTime;
    const rampTo = (param, target) => {
      param.cancelScheduledValues(t);
      param.setValueAtTime(param.value, t);
      param.linearRampToValueAtTime(target, t + MONITOR_XFADE_SEC);
    };
    rampTo(this.preparedBus.gain, wantRaw ? 0 : 1);
    rampTo(this.rawBus.gain, wantRaw ? 1 : 0);
    this.monitor = wantRaw ? 'raw' : 'prepared';
  }

  stopRaw() {
    if (!this.rawSource) return;
    try {
      this.rawSource.stop();
    } catch (e) {
      /* already stopped */
    }
    this.rawSource.disconnect();
    this.rawSource = null;
  }

  dispose() {
    this.stopAll();
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (this.ctx && this.ctx.close) this.ctx.close().catch(() => {});
    this.ctx = null;
    this.master = null;
  }
}
