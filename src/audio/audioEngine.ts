/**
 * audioEngine.ts
 * Multi-Track Web Audio API Graph Implementation
 * 
 * Signal Flow per Track:
 * [AudioBufferSourceNode] -> [WaveShaperNode] -> [DynamicsCompressorNode] 
 * -> [BiquadFilterNode (Low)] -> [BiquadFilterNode (Mid)] -> [BiquadFilterNode (High)]
 * -> [StereoPannerNode] -> [GainNode] -> [Master Bus GainNode] -> [AnalyserNode] -> [Destination]
 */

import type { Track } from '../store/useAudioStore';

/**
 * AudioTrackGraph Class
 * Manages the complete Web Audio node chain for a single track
 */
export class AudioTrackGraph {
  trackId: string;
  audioContext: AudioContext;
  sourceNode: AudioBufferSourceNode | null = null;
  waveShaperNode: WaveShaperNode;
  compressorNode: DynamicsCompressorNode;
  eqLowNode: BiquadFilterNode;
  eqMidNode: BiquadFilterNode;
  eqHighNode: BiquadFilterNode;
  stereoPannerNode: StereoPannerNode;
  gainNode: GainNode;
  isSourceActive: boolean = false;
  startTime: number = 0;
  startOffset: number = 0;

  constructor(trackId: string, audioContext: AudioContext) {
    this.trackId = trackId;
    this.audioContext = audioContext;
    this.waveShaperNode = audioContext.createWaveShaper();
    this.compressorNode = audioContext.createDynamicsCompressor();
    this.eqLowNode = audioContext.createBiquadFilter();
    this.eqMidNode = audioContext.createBiquadFilter();
    this.eqHighNode = audioContext.createBiquadFilter();
    this.stereoPannerNode = audioContext.createStereoPanner();
    this.gainNode = audioContext.createGain();

    this.updateOverdriveTransferCurve(false, 50);
    this.compressorNode.threshold.value = -24;
    this.compressorNode.knee.value = 30;
    this.compressorNode.ratio.value = 4;
    this.compressorNode.attack.value = 0.003;
    this.compressorNode.release.value = 0.25;

    this.eqLowNode.type = 'lowshelf';
    this.eqLowNode.frequency.value = 200;
    this.eqLowNode.gain.value = 0;
    this.eqMidNode.type = 'peaking';
    this.eqMidNode.frequency.value = 1000;
    this.eqMidNode.Q.value = 1.0;
    this.eqMidNode.gain.value = 0;
    this.eqHighNode.type = 'highshelf';
    this.eqHighNode.frequency.value = 4000;
    this.eqHighNode.gain.value = 0;

    this.stereoPannerNode.pan.value = 0;
    this.gainNode.gain.value = 0.8;

    this.waveShaperNode.connect(this.compressorNode);
    this.compressorNode.connect(this.eqLowNode);
    this.eqLowNode.connect(this.eqMidNode);
    this.eqMidNode.connect(this.eqHighNode);
    this.eqHighNode.connect(this.stereoPannerNode);
    this.stereoPannerNode.connect(this.gainNode);
  }

  connectToMaster(masterGainNode: GainNode): void {
    this.gainNode.connect(masterGainNode);
  }

  disconnectFromMaster(): void {
    this.gainNode.disconnect();
  }

  updateOverdriveTransferCurve(enabled: boolean, drive: number): void {
    const samples = 256;
    const curve = new Float32Array(samples);
    if (!enabled) {
      for (let i = 0; i < samples; i++) {
        curve[i] = (i * 2 / samples) - 1;
      }
    } else {
      const amount = Math.max(1, drive / 10);
      for (let i = 0; i < samples; i++) {
        const x = (i * 2 / samples) - 1;
        curve[i] = Math.tanh(x * amount);
      }
    }
    this.waveShaperNode.curve = curve;
  }

  updateEQ(low: number, mid: number, high: number): void {
    const now = this.audioContext.currentTime;
    const rampTime = 0.05;
    this.eqLowNode.gain.linearRampToValueAtTime(low, now + rampTime);
    this.eqMidNode.gain.linearRampToValueAtTime(mid, now + rampTime);
    this.eqHighNode.gain.linearRampToValueAtTime(high, now + rampTime);
  }

  updateCompressor(enabled: boolean, ratio: number): void {
    this.compressorNode.ratio.value = enabled ? ratio : 1;
  }

  updatePan(pan: number): void {
    const now = this.audioContext.currentTime;
    this.stereoPannerNode.pan.linearRampToValueAtTime(pan, now + 0.05);
  }

  updateGain(gain: number): void {
    const now = this.audioContext.currentTime;
    this.gainNode.gain.linearRampToValueAtTime(gain, now + 0.05);
  }

  mute(): void {
    const now = this.audioContext.currentTime;
    this.gainNode.gain.linearRampToValueAtTime(0, now + 0.05);
  }

  unmute(targetGain: number): void {
    const now = this.audioContext.currentTime;
    this.gainNode.gain.linearRampToValueAtTime(targetGain, now + 0.05);
  }

  playBuffer(audioBuffer: AudioBuffer, loop: boolean = true): void {
    this.stop();
    this.sourceNode = this.audioContext.createBufferSource();
    this.sourceNode.buffer = audioBuffer;
    this.sourceNode.loop = loop;
    this.sourceNode.connect(this.waveShaperNode);
    this.startTime = this.audioContext.currentTime;
    this.startOffset = 0;
    this.sourceNode.start(0, this.startOffset);
    this.isSourceActive = true;
  }

  stop(): void {
    if (this.sourceNode && this.isSourceActive) {
      try {
        this.sourceNode.stop();
        this.sourceNode.disconnect();
      } catch (e) {}
      this.sourceNode = null;
      this.isSourceActive = false;
    }
  }

  dispose(): void {
    this.stop();
    this.waveShaperNode.disconnect();
    this.compressorNode.disconnect();
    this.eqLowNode.disconnect();
    this.eqMidNode.disconnect();
    this.eqHighNode.disconnect();
    this.stereoPannerNode.disconnect();
    this.gainNode.disconnect();
  }

  applyTrackSettings(track: Track): void {
    this.updateGain(track.gain);
    this.updatePan(track.pan);
    this.updateEQ(track.effects.eq.low, track.effects.eq.mid, track.effects.eq.high);
    this.updateCompressor(track.effects.compressor.enabled, track.effects.compressor.ratio);
    this.updateOverdriveTransferCurve(track.effects.overdrive, track.effects.drive);
    if (track.isMuted) {
      this.mute();
    } else {
      this.unmute(track.gain);
    }
  }
}

/**
 * AudioEngine Class
 * Orchestrates multiple AudioTrackGraphs and manages the master bus
 */
export class AudioEngine {
  audioContext: AudioContext;
  masterGainNode: GainNode;
  analyserNode: AnalyserNode;
  trackGraphs: Map<string, AudioTrackGraph> = new Map();
  masterVolume: number = 0.8;

  constructor() {
    const AudioContextClass = (window.AudioContext || (window as any).webkitAudioContext) as typeof AudioContext;
    this.audioContext = new AudioContextClass({ sampleRate: 44100 });
    this.masterGainNode = this.audioContext.createGain();
    this.masterGainNode.gain.value = this.masterVolume;
    this.analyserNode = this.audioContext.createAnalyser();
    this.analyserNode.fftSize = 2048;
    this.analyserNode.smoothingTimeConstant = 0.8;
    this.masterGainNode.connect(this.analyserNode);
    this.analyserNode.connect(this.audioContext.destination);
  }

  async resume(): Promise<void> {
    if (this.audioContext.state === 'suspended') {
      await this.audioContext.resume();
    }
  }

  createTrack(trackId: string): AudioTrackGraph {
    const trackGraph = new AudioTrackGraph(trackId, this.audioContext);
    trackGraph.connectToMaster(this.masterGainNode);
    this.trackGraphs.set(trackId, trackGraph);
    return trackGraph;
  }

  getTrack(trackId: string): AudioTrackGraph | undefined {
    return this.trackGraphs.get(trackId);
  }

  removeTrack(trackId: string): void {
    const trackGraph = this.trackGraphs.get(trackId);
    if (trackGraph) {
      trackGraph.dispose();
      this.trackGraphs.delete(trackId);
    }
  }

  setMasterVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    const now = this.audioContext.currentTime;
    this.masterGainNode.gain.linearRampToValueAtTime(this.masterVolume, now + 0.05);
  }

  applySoloMuteLogic(tracks: Track[]): void {
    const hasSoloed = tracks.some(t => t.isSoloed);
    for (const track of tracks) {
      const trackGraph = this.trackGraphs.get(track.id);
      if (!trackGraph) continue;
      if (hasSoloed) {
        if (track.isSoloed) {
          trackGraph.unmute(track.gain);
        } else {
          trackGraph.mute();
        }
      } else {
        if (track.isMuted) {
          trackGraph.mute();
        } else {
          trackGraph.unmute(track.gain);
        }
      }
    }
  }

  stopAll(): void {
    for (const trackGraph of this.trackGraphs.values()) {
      trackGraph.stop();
    }
  }

  dispose(): void {
    this.stopAll();
    for (const trackGraph of this.trackGraphs.values()) {
      trackGraph.dispose();
    }
    this.trackGraphs.clear();
    this.masterGainNode.disconnect();
    this.analyserNode.disconnect();
    if (this.audioContext.state !== 'closed') {
      this.audioContext.close();
    }
  }

  getAnalyser(): AnalyserNode {
    return this.analyserNode;
  }

  getContext(): AudioContext {
    return this.audioContext;
  }

  getCurrentTime(): number {
    return this.audioContext.currentTime;
  }
}
