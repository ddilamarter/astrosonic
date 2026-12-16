/**
 * Shared full-chain harness for Sub-C EOSS suites.
 * Drives the real SynthEngine.generateTrackBuffer path through an offline AudioContext double.
 */
import { vi } from 'vitest';
import { SynthEngine } from '../../dsp/synth-engine.js';
import { loopSecondsForBars } from '../../dsp/scratchpad-synth.js';
import { useAppStore } from '../../store/useAppStore.js';

export const EOSS_SR = 44100;
export const EOSS_BPM = 120;
export const EOSS_BARS = 4;
export const EOSS_SCALE = 'cMinorPent';
// The 8 faceplate C2 modules (mirrors C2_STRIP_MODULE_KEYS in blueprintManifest.js). 03 VELOCITY and 07 EQ are retired from the faceplate.
export const C2_MODULE_KEYS = Object.freeze([
  'pitch', 'reverb', 'filter', 'overdrive', 'pan', 'density', 'delay', 'arpeggiator'
]);

/** Deterministic offline AudioContext double. Param setters write .value so gain state is observable. */
export class OfflineAudioContextStub {
  constructor(options = {}) {
    this.sampleRate = options.sampleRate || EOSS_SR;
    this.currentTime = 0;
    this.state = 'running';
    this.destination = { maxChannelCount: 2, connect() {}, disconnect() {} };
  }
  _param(v = 0) {
    const p = {
      value: v,
      setValueAtTime(x) { p.value = x; },
      setTargetAtTime(x) { p.value = x; },
      linearRampToValueAtTime(x) { p.value = x; },
      cancelScheduledValues() {}
    };
    return p;
  }
  _node(extra = {}) { return { connect() {}, disconnect() {}, ...extra }; }
  createBuffer(channels, length, sampleRate) {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return { numberOfChannels: channels, length, sampleRate, duration: length / sampleRate, getChannelData: (ch) => data[ch], copyToChannel() {} };
  }
  createGain() { return this._node({ gain: this._param(1) }); }
  createBiquadFilter() { return this._node({ type: 'lowpass', frequency: this._param(1000), Q: this._param(0.7), gain: this._param(0) }); }
  createConvolver() { return this._node({ buffer: null, normalize: false }); }
  createDelay() { return this._node({ delayTime: this._param(0) }); }
  createPanner() { return this._node({ pan: this._param(0) }); }
  createStereoPanner() { return this._node({ pan: this._param(0) }); }
  createDynamicsCompressor() { return this._node({ threshold: this._param(-24), knee: this._param(30), ratio: this._param(12), attack: this._param(0.003), release: this._param(0.25) }); }
  createAnalyser() { return this._node({ fftSize: 2048, smoothingTimeConstant: 0.5 }); }
  createOscillator() { return this._node({ frequency: this._param(440), detune: this._param(0), type: 'sine', start() {}, stop() {} }); }
  createBufferSource() { return this._node({ buffer: null, playbackRate: this._param(1), detune: this._param(0), start() {}, stop() {} }); }
  createWaveShaper() { return this._node({ curve: null, oversample: '4x' }); }
  createChannelSplitter() { return this._node(); }
  createChannelMerger() { return this._node(); }
  resume() { return Promise.resolve(); }
  close() { return Promise.resolve(); }
}

export const installAudioStub = () => vi.stubGlobal('AudioContext', OfflineAudioContextStub);
export const removeAudioStub = () => vi.unstubAllGlobals();

/** Builds a SynthEngine sized to the transport loop (default: canonical 4-bar / 120 BPM). Requires the AudioContext stub first. */
export function createEossSynth({ bpm = EOSS_BPM, bars = EOSS_BARS } = {}) {
  const loopSeconds = loopSecondsForBars(bars, bpm);
  const synth = new SynthEngine();
  // Round, matching useAppStore.computeMetricBar().bufferSamples (the live transport buffer length).
  synth.audioDataSize = Math.round(loopSeconds * EOSS_SR);
  synth.currentBpm = bpm;
  synth.totalBars = bars;
  synth.barDuration = loopSeconds / bars;
  synth.phraseDurationSec = loopSeconds;
  return { synth, loopSeconds };
}

/** Track factory. Pitch is enabled by default (matches the parity baseline). */
export function makeTrack({ id = 'eoss-track', dataType = 'psr-vela', mappingModules = {}, modulationMatrix = null } = {}) {
  const track = {
    id,
    dataType,
    color: '#00e5ff',
    mixerVolume: 0.7,
    mute: false,
    solo: false,
    mappingModules: {
      pitch: { enabled: true, register: 0, depth: 50, snap: 0, glide: 0, coarse: 0, fine: 0 },
      ...mappingModules
    }
  };
  if (modulationMatrix) track.modulationMatrix = modulationMatrix;
  return track;
}

/** Renders a track through generateTrackBuffer and returns [left, right] channel data. */
export async function renderStereo(synth, track, { rackBypassed = false, scale = EOSS_SCALE, bpm = EOSS_BPM, bars = EOSS_BARS } = {}) {
  useAppStore.setState({ rackBypassed });
  const buffer = await synth.generateTrackBuffer(track, {
    rackBypassed,
    scale,
    tempo: bpm,
    timeStretch: bars,
    selectedTrackId: track.id
  });
  return [buffer.getChannelData(0), buffer.getChannelData(1)];
}

/** AudioContext double that captures the Float32 buffer StagingAudio.startRaw hands to its BufferSource. */
export class CapturingCtx {
  constructor() {
    this.sampleRate = EOSS_SR;
    this.currentTime = 0;
    this.state = 'running';
    this.captured = null;
    this.destination = {};
  }
  createGain() { return { gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} }, connect() {}, disconnect() {} }; }
  createBuffer(channels, length, sampleRate) {
    const ctx = this;
    const data = new Float32Array(length);
    return { sampleRate, length, getChannelData: () => data, copyToChannel(src) { ctx.captured = Float32Array.from(src); } };
  }
  createBufferSource() { return { connect() {}, disconnect() {}, start() {}, stop() {}, loop: false, buffer: null }; }
  resume() { return Promise.resolve(); }
}

