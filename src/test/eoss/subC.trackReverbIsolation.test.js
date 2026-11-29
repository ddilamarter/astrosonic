/**
 * TD-012 Sub-C EOSS: 04 REVERB is isolated per track / voice.
 * Each voice's enable state and wet send come from its OWN mappingModules.reverb. The selected track's bus
 * update never flips other voices, no voice is force-enabled, and RAW only gates the live send (config untouched).
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { installAudioStub, removeAudioStub, createEossSynth, makeTrack } from '../utils/eossHarness.js';
import { resolveTrackReverbParams } from '../../dsp/synth-engine.js';

const REV_ON = { enabled: true, mix: 60, mode: 'freeverb', preset: 'station', decay: 2, damping: 6000, preDelay: 0 };
const REV_OFF = { ...REV_ON, enabled: false };
const WET_60 = Math.pow(0.6, 1.35);

const buildPair = () => {
  const { synth } = createEossSynth();
  synth.initAudioContext();
  const a = makeTrack({ id: 'rv-iso-a', mappingModules: { reverb: { ...REV_ON } } });
  const b = makeTrack({ id: 'rv-iso-b', mappingModules: { reverb: { ...REV_OFF } } });
  const voiceA = synth.createTrackChannelStrip(a.id, a);
  const voiceB = synth.createTrackChannelStrip(b.id, b);
  return { synth, a, b, voiceA, voiceB };
};

describe('TD-012: 04 REVERB live state is isolated per track / voice', () => {
  beforeAll(() => installAudioStub());
  afterAll(() => removeAudioStub());

  it('each voice keeps its own enabled state (no force-enable across voices)', () => {
    const { voiceA, voiceB } = buildPair();
    expect(voiceA.reverbEnabled).toBe(true);
    expect(voiceB.reverbEnabled).toBe(false);
    expect(voiceB.reverbGain.gain.value).toBe(0);
    expect(voiceA.reverbGain.gain.value).toBeCloseTo(WET_60, 4);
  });

  it('the selected-track bus update never enables or wets a disabled voice', () => {
    const { synth, voiceB } = buildPair();
    synth.updateLiveReverb({ enabled: true, mix: 60, decay: 2, damping: 6000, preDelay: 0 });
    expect(voiceB.reverbEnabled).toBe(false);
    expect(voiceB.reverbGain.gain.value).toBe(0);
  });

  it('updateLiveTrackReverb toggles only the targeted track', () => {
    const { synth, a, b, voiceA, voiceB } = buildPair();
    synth.updateLiveTrackReverb(a.id, makeTrack({ id: a.id, mappingModules: { reverb: { ...REV_OFF } } }), { rackBypassed: false });
    expect(voiceA.reverbEnabled).toBe(false);
    expect(voiceA.reverbGain.gain.value).toBe(0);
    synth.updateLiveTrackReverb(b.id, makeTrack({ id: b.id, mappingModules: { reverb: { ...REV_ON } } }), { rackBypassed: false });
    expect(voiceB.reverbEnabled).toBe(true);
    expect(voiceB.reverbGain.gain.value).toBeCloseTo(WET_60, 4);
    expect(voiceA.reverbEnabled).toBe(false);
  });

  it('RAW bypass gates the live send without mutating the track reverb config', () => {
    const { synth, a, voiceA } = buildPair();
    synth.updateLiveTrackReverb(a.id, a, { rackBypassed: true });
    expect(voiceA.reverbEnabled).toBe(false);
    expect(voiceA.reverbGain.gain.value).toBe(0);
    expect(a.mappingModules.reverb.enabled).toBe(true);
  });

  it('resolveTrackReverbParams maps each track module independently and honours RAW', () => {
    const a = makeTrack({ id: 'map-a', mappingModules: { reverb: { ...REV_ON, mix: 80 } } });
    const b = makeTrack({ id: 'map-b', mappingModules: { reverb: { ...REV_OFF, mix: 20 } } });
    expect(resolveTrackReverbParams(a, { rackBypassed: false }).enabled).toBe(true);
    expect(resolveTrackReverbParams(b, { rackBypassed: false }).enabled).toBe(false);
    expect(resolveTrackReverbParams(a, { rackBypassed: false }).mix).toBe(80);
    expect(resolveTrackReverbParams(b, { rackBypassed: false }).mix).toBe(20);
    expect(resolveTrackReverbParams(a, { rackBypassed: true }).enabled).toBe(false);
  });
});
