/**
 * Sub-C EOSS: 04 REVERB strict mute gate and no-side-effect window open.
 * reverb.enabled === false must force wet reverb to 0 (live + offline), regardless of mix or window state.
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { useAppStore } from '../../store/useAppStore.js';
import { installAudioStub, removeAudioStub, createEossSynth, makeTrack } from '../utils/eossHarness.js';

const reverbTrack = (enabled, mix = 100) => makeTrack({
  id: 'reverb-gate',
  mappingModules: {
    reverb: { enabled, mode: 'conv', irId: 'observatory', preDelay: 0, decay: 1.4, size: 35, lowCut: 150, mix }
  }
});

const fakeParam = (value = 0) => ({
  value,
  calls: [],
  cancelScheduledValues() {},
  setValueAtTime(v) { this.value = v; },
  setTargetAtTime(v) { this.calls.push(v); this.value = v; }
});

const stubLiveGraph = (synth, dry, wet) => {
  synth.audioCtx = { currentTime: 0 };
  synth.dryGainNode = { gain: fakeParam(dry) };
  synth.wetGainNode = { gain: fakeParam(wet) };
  synth.reverbNode = { buffer: null };
  synth._buildReverbIR = () => ({});
};

describe('Sub-C EOSS: 04 REVERB strict mute gate', () => {
  beforeAll(() => installAudioStub());
  afterAll(() => removeAudioStub());
  beforeEach(() => {
    useAppStore.setState({ rackBypassed: false });
  });

  it('live path: enabled false forces wet 0 and dry 1 even at mix 100', () => {
    const { synth } = createEossSynth();
    stubLiveGraph(synth, 0, 1);
    synth.updateLiveReverb({ enabled: false, mix: 100, decay: 1.4, damping: 6000, preDelay: 0 });
    expect(synth.wetGainNode.gain.value).toBe(0);
    expect(synth.dryGainNode.gain.value).toBe(1);
  });

  it('live path: enabled true drives wet to mix/100 and dry to the complement', () => {
    const { synth } = createEossSynth();
    stubLiveGraph(synth, 1, 0);
    synth.updateLiveReverb({ enabled: true, mix: 40, decay: 1.4, damping: 6000, preDelay: 0 });
    expect(synth.wetGainNode.gain.calls.at(-1)).toBeCloseTo(Math.pow(0.4, 1.35), 4);
    expect(synth.dryGainNode.gain.calls.at(-1)).toBeCloseTo(1 - Math.pow(0.4, 1.35), 4);
  });

  it('offline path: enableReverb follows reverb.enabled and ignores mix', () => {
    const { synth } = createEossSynth();
    expect(synth._buildTrackConfig(reverbTrack(false, 100), { rackBypassed: false }).enableReverb).toBe(false);
    expect(synth._buildTrackConfig(reverbTrack(true, 100), { rackBypassed: false }).enableReverb).toBe(true);
  });

  it('config snapshot: disabled track reverb is not overridden by global s.reverb.enabled', () => {
    const track = reverbTrack(false, 25);
    useAppStore.setState({ tracks: [track], selectedTrackId: track.id, reverb: { ...useAppStore.getState().reverb, enabled: true } });
    expect(useAppStore.getState().getConfigSnapshot().enableReverb).toBe(false);
  });

  it('window open/close never mutates reverb.enabled', () => {
    const track = reverbTrack(false, 25);
    useAppStore.setState({ tracks: [track], selectedTrackId: track.id });
    useAppStore.getState().toggleFloatingLab('REVERB');
    expect(useAppStore.getState().floatingLabs.REVERB.open).toBe(true);
    expect(useAppStore.getState().tracks[0].mappingModules.reverb.enabled).toBe(false);
    useAppStore.getState().toggleFloatingLab('REVERB');
    expect(useAppStore.getState().tracks[0].mappingModules.reverb.enabled).toBe(false);
  });
});
