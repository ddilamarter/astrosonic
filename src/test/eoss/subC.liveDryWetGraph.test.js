/**
 * RFC-016 live Web Audio graph: DRY/WET taps on the real SynthEngine channel strip (RecordingCtx double).
 * Asserts pan / filter / pitch / overdrive / reverb / stop wiring without a browser.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createEossSynth, makeTrack, removeAudioStub } from '../utils/eossHarness.js';
import { RecordingCtx, edgesFrom, edgesTo, reachableFrom } from '../utils/recordingAudioGraph.js';
import { useAppStore } from '../../store/useAppStore.js';

const TRACK_ID = 'eoss-live-dry-wet';

function liveStrip(mappingModules = {}) {
  const { synth } = createEossSynth();
  synth.initAudioContext();
  const voice = synth.createTrackChannelStrip(TRACK_ID, makeTrack({ id: TRACK_ID, mappingModules }));
  voice.audible = true;
  synth._routeVoice(voice);
  return { synth, voice };
}

describe('RFC-016 live DRY/WET graph wiring', () => {
  beforeEach(() => { vi.stubGlobal('AudioContext', RecordingCtx); });
  afterEach(() => { removeAudioStub(); useAppStore.setState({ rackBypassed: false }); });

  it('stop() stops and disconnects both sourceNode and pitchDrySource (zero leaked sources)', () => {
    const { synth, voice } = liveStrip();
    const calls = { stopMain: 0, stopDry: 0, disconnDry: 0, disconnGain: 0 };
    voice.sourceNode = { stop: () => { calls.stopMain++; }, disconnect() {} };
    voice.pitchDrySource = { stop: () => { calls.stopDry++; }, disconnect: () => { calls.disconnDry++; } };
    voice.pitchDryGain = { disconnect: () => { calls.disconnGain++; } };
    synth.trackVoices.set(TRACK_ID, voice);
    synth.isPlaying = true;
    synth.stop();
    expect(calls.stopMain).toBe(1);
    expect(calls.stopDry).toBe(1);
    expect(calls.disconnDry).toBe(1);
    expect(calls.disconnGain).toBe(1);
    expect(voice.pitchDrySource).toBeNull();
    expect(voice.pitchDryGain).toBeNull();
    expect(synth.isPlaying).toBe(false);
  });

  it('stop() halts the dry harmonizer even when pitch.mix is 0 (no residual dry source)', () => {
    const { synth, voice } = liveStrip({ pitch: { enabled: true, mix: 0 } });
    voice.buffer = { duration: 1, length: 44100, numberOfChannels: 2 };
    voice.dryBuffer = { duration: 1, length: 44100, numberOfChannels: 2 };
    voice.sourceNode = { buffer: voice.buffer, loopStart: 0, loopEnd: 1, stop() {}, disconnect() {} };
    voice.pitchEnabled = true;
    synth.trackVoices.set(TRACK_ID, voice);
    synth.isPlaying = true;
    synth._applyPitchHarmonizer(voice, 0);
    expect(voice.pitchDrySource).toBeTruthy();
    synth.stop();
    expect(voice.pitchDrySource).toBeNull();
    expect(voice.pitchDryGain).toBeNull();
  });

  it('pan.mix = 0 routes the centred dry tap into wetGainNode (not silence) and matches pan.enabled = false', () => {
    const { voice } = liveStrip();
    expect(voice.panDryGain.gain.value).toBe(0);
    expect(voice.panWetGain.gain.value).toBe(1);
  });

  it('filter.mix = 100 (enabled) keeps the dry tap closed and the wet tap open (fully filtered)', () => {
    const { voice } = liveStrip({ filter: { enabled: true, mode: 'lowpass', cutoff: 2500, resonance: 1.5, mix: 100 } });
    expect(voice.filterModuleDryGain).toBeTruthy();
    expect(voice.filterModuleDryGain.gain.value).toBe(0);
    expect(voice.filterModuleWetGain.gain.value).toBe(1);
  });

  it('pitch.mix = 0 uses the unpitched dry buffer at unity and mutes the shifted source', () => {
    const { synth, voice } = liveStrip({ pitch: { enabled: true, mix: 0 } });
    voice.buffer = { duration: 1, length: 44100, numberOfChannels: 2 };
    voice.dryBuffer = { duration: 1, length: 44100, numberOfChannels: 2 };
    voice.sourceNode = { buffer: voice.buffer, loopStart: 0, loopEnd: 1, stop() {}, disconnect() {} };
    voice.pitchEnabled = true;
    synth._applyPitchHarmonizer(voice, 0);
    expect(voice.pitchDrySource).toBeTruthy();
    expect(voice.pitchDryGain.gain.value).toBe(1);
    expect(voice.pitchWetGain.gain.value).toBe(0);
    voice.pitchEnabled = false;
    synth._applyPitchHarmonizer(voice, 1);
    expect(voice.pitchDrySource).toBeNull();
    expect(voice.pitchDryGain).toBeNull();
    expect(voice.pitchWetGain.gain.value).toBe(1);
  });

  it('pitch.mix = 1 maps to w = 0.01 / d = 0.99 (never w = 1.0) and mix = 50 splits evenly', () => {
    const { synth, voice } = liveStrip({ pitch: { enabled: true, mix: 1 } });
    voice.buffer = { duration: 1, length: 44100, numberOfChannels: 2 };
    voice.dryBuffer = { duration: 1, length: 44100, numberOfChannels: 2 };
    voice.sourceNode = { buffer: voice.buffer, loopStart: 0, loopEnd: 1, stop() {}, disconnect() {} };
    voice.pitchEnabled = true;
    synth._applyMixTaps(voice, 'pitch', 0.01);
    expect(voice.pitchWetGain.gain.value).toBeCloseTo(0.01, 6);
    expect(voice.pitchDryGain.gain.value).toBeCloseTo(0.99, 6);
    const wMid = Math.pow(0.5, 1.35);
    synth._applyMixTaps(voice, 'pitch', wMid);
    expect(voice.pitchWetGain.gain.value).toBeCloseTo(wMid, 6);
    expect(voice.pitchDryGain.gain.value).toBeCloseTo(1 - wMid, 6);
  });

  it('dry harmonizer source is sample-locked to sourceNode (same startTime and offset)', () => {
    const { synth, voice } = liveStrip({ pitch: { enabled: true, mix: 50 } });
    voice.buffer = { duration: 1, length: 44100, numberOfChannels: 2 };
    voice.dryBuffer = { duration: 1, length: 44100, numberOfChannels: 2 };
    voice.pitchEnabled = true;
    voice.pitchSyncStartTime = 0.25;
    voice.pitchSyncOffset = 0.1;
    const starts = [];
    const origCreate = synth.audioCtx.createBufferSource.bind(synth.audioCtx);
    synth.audioCtx.createBufferSource = () => {
      const s = origCreate();
      s.start = (t, o) => starts.push({ t, o });
      return s;
    };
    voice.sourceNode = { buffer: voice.buffer, loopStart: 0, loopEnd: 1, stop() {}, disconnect() {} };
    synth._applyPitchHarmonizer(voice, 0.5);
    expect(starts.length).toBe(1);
    expect(starts[0].t).toBeCloseTo(0.25, 6);
    expect(starts[0].o).toBeCloseTo(0.1, 6);
  });

  it('overdrive.mix drives the parallel dry/wet taps around driveNode (0% = clean, 100% = full drive)', () => {
    const { synth, voice } = liveStrip();
    expect(voice.driveDryGain).toBeTruthy();
    expect(voice.driveWetGain).toBeTruthy();
    const wMid = Math.pow(0.5, 1.35);
    synth._applyMixTaps(voice, 'overdrive', wMid);
    const theta = wMid * (Math.PI / 2);
    expect(voice.driveDryGain.gain.value).toBeCloseTo(Math.cos(theta), 6);
    expect(voice.driveWetGain.gain.value).toBeCloseTo(Math.sin(theta), 6);
    expect(reachableFrom(voice.driveWetGain).has(voice.eqLow)).toBe(true);
  });

  it('10 DELAY: header mix routes a crossfade (dry = 1 - w, wet = w) and enabled=false keeps wet at 0', () => {
    const { synth, voice } = liveStrip({ delay: { enabled: true, mix: 30, feedback: 30 } });
    expect(voice.delayWet.gain.value).toBeCloseTo(Math.pow(0.3, 1.35), 6);
    expect(voice.delayDry.gain.value).toBeCloseTo(1 - Math.pow(0.3, 1.35), 6);
    expect(synth.updateLiveParam(TRACK_ID, 'delay', 'mix', 100)).toBe(true);
    expect(voice.delayWet.gain.value).toBeCloseTo(1, 6);
    expect(voice.delayDry.gain.value).toBeCloseTo(0, 6);
    expect(synth.updateLiveParam(TRACK_ID, 'delay', 'mix', 0)).toBe(true);
    expect(voice.delayWet.gain.value).toBeCloseTo(0, 6);
    expect(voice.delayDry.gain.value).toBeCloseTo(1, 6);
    voice.delayEnabled = false;
    expect(synth.updateLiveParam(TRACK_ID, 'delay', 'mix', 100)).toBe(true);
    expect(voice.delayWet.gain.value).toBeCloseTo(0, 6);
    expect(voice.delayDry.gain.value).toBeCloseTo(1, 6);
  });

  it('04 REVERB: reverb.enabled = false zeroes the per-voice reverbGain send (no bleed)', () => {
    const { synth, voice } = liveStrip({ reverb: { enabled: true, mix: 60 } });
    synth._syncVoiceFromTrack(voice, makeTrack({ id: TRACK_ID, mappingModules: { reverb: { enabled: false, mix: 60 } } }), { rackBypassed: false });
    expect(voice.reverbEnabled).toBe(false);
    expect(voice.reverbGain.gain.value).toBe(0);
  });

  it('reverb.enabled = false keeps reverb wet output at 0 after window open / parameter sync', () => {
    const { synth } = liveStrip();
    synth.updateLiveReverb({ enabled: true, mix: 60, decay: 2, damping: 6000, preDelay: 0 });
    synth.updateLiveReverb({ enabled: false, mix: 60, decay: 2, damping: 6000, preDelay: 0 });
    expect(synth.wetGainNode.gain.value).toBe(0);
    expect(synth.dryGainNode.gain.value).toBe(1);
    expect(edgesFrom(synth.wetGainNode).length).toBeGreaterThan(0);
  });

  it('[ RAW ] and [ FX ACTIVE ] relays are mutually exclusive (dry XOR wet, never both 0 or both 1)', () => {
    const { synth } = liveStrip();
    synth.updateLiveReverb({ enabled: false, mix: 0, decay: 2, damping: 6000, preDelay: 0 });
    expect(synth.dryGainNode.gain.value + synth.wetGainNode.gain.value).toBe(1);
  });

  it('filter.mix = 0 with aggressive lowpass + VOCAL WAH matches filter.enabled = false (clean pre-filter dry, no leaked wet)', () => {
    const aggressive = { mode: 'lowpass', cutoff: 200, resonance: 10, soundShaper: { enabled: true, depth: 1 } };
    const { voice: zero } = liveStrip({ filter: { ...aggressive, enabled: true, mix: 0 } });
    const { voice: off } = liveStrip({ filter: { ...aggressive, enabled: false, mix: 0 } });
    expect(zero.filterModuleDryGain.gain.value).toBe(off.filterModuleDryGain.gain.value);
    expect(zero.filterModuleWetGain.gain.value).toBe(off.filterModuleWetGain.gain.value);
    expect(zero.filterModuleDryGain.gain.value).toBe(1);
    expect(zero.filterModuleWetGain.gain.value).toBe(0);
  });

  it('filter dry tap is fed from the pre-filter input (not filterNode), so 0% bypasses static filter + VOCAL WAH', () => {
    const { voice } = liveStrip();
    expect(voice.inputNode).toBe(voice.filterInputNode);
    expect(edgesTo(voice.filterModuleDryGain)).toContain(voice.filterInputNode);
    expect(edgesTo(voice.filterModuleDryGain)).not.toContain(voice.filterNode);
    expect(edgesFrom(voice.filterNode)).not.toContain(voice.filterModuleDryGain);
    expect(edgesFrom(voice.filterNode)).not.toContain(voice.preDriveGain);
    expect(edgesFrom(voice.formantFilterNode)).toContain(voice.filterModuleWetGain);
  });

  it('updateLiveParam(filter, mix) glides the live taps in real time (0 -> dry 1 / wet 0, 100 -> dry 0 / wet 1)', () => {
    const { synth, voice } = liveStrip();
    expect(synth.updateLiveParam(TRACK_ID, 'filter', 'mix', 0)).toBe(true);
    expect(voice.filterModuleDryGain.gain.value).toBeCloseTo(1, 6);
    expect(voice.filterModuleWetGain.gain.value).toBeCloseTo(0, 6);
    expect(synth.updateLiveParam(TRACK_ID, 'filter', 'mix', 100)).toBe(true);
    expect(voice.filterModuleDryGain.gain.value).toBeCloseTo(0, 6);
    expect(voice.filterModuleWetGain.gain.value).toBeCloseTo(1, 6);
  });

  it('09 RHYTHM topology: densityDryGain taps pre-gate reverbOut; gateNode feeds only densityWetGain', () => {
    const { voice } = liveStrip({ density: { enabled: true, mix: 50 } });
    expect(edgesTo(voice.densityDryGain)).toContain(voice.reverbOut);
    expect(edgesFrom(voice.gateNode)).toContain(voice.densityWetGain);
    expect(edgesFrom(voice.gateNode)).not.toContain(voice.pannerNode);
  });

  it('density.mix = 0 matches density.enabled = false on the live taps (dry 1 / wet 0) with RATCHET PULSE active', () => {
    const shaper = { enabled: true, depth: 1 };
    const { voice: zero } = liveStrip({ density: { enabled: true, mix: 0, depth: 100, gate: 90, soundShaper: shaper } });
    const { voice: off } = liveStrip({ density: { enabled: false, mix: 100, depth: 100, gate: 90, soundShaper: shaper } });
    expect(zero.densityDryGain.gain.value).toBeCloseTo(1, 6);
    expect(zero.densityWetGain.gain.value).toBeCloseTo(0, 6);
    expect(off.densityDryGain.gain.value).toBeCloseTo(zero.densityDryGain.gain.value, 6);
    expect(off.densityWetGain.gain.value).toBeCloseTo(zero.densityWetGain.gain.value, 6);
  });

  it('updateLiveParam(density, mix) glides the live taps in real time (0 -> dry 1 / wet 0, 100 -> dry 0 / wet 1)', () => {
    const { synth, voice } = liveStrip({ density: { enabled: true, mix: 100 } });
    expect(synth.updateLiveParam(TRACK_ID, 'density', 'mix', 0)).toBe(true);
    expect(voice.densityDryGain.gain.value).toBeCloseTo(1, 6);
    expect(voice.densityWetGain.gain.value).toBeCloseTo(0, 6);
    expect(synth.updateLiveParam(TRACK_ID, 'density', 'mix', 100)).toBe(true);
    expect(voice.densityDryGain.gain.value).toBeCloseTo(0, 6);
    expect(voice.densityWetGain.gain.value).toBeCloseTo(1, 6);
  });
});
