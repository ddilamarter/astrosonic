/**
 * Sub-C EOSS: 04 REVERB at DRY/WET 0% stays silent even with RVB modulation active.
 * The reverb-wet attenuverter (CV -> voice.reverbGain.gain) must be hard-closed while the send is closed.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { installAudioStub, removeAudioStub, createEossSynth, makeTrack } from '../utils/eossHarness.js';

const REV = { enabled: true, mix: 60, mode: 'freeverb', preset: 'station', decay: 2, damping: 6000, preDelay: 0 };
const RVB_MOD = { telemetry: { polarity: 'normal', targets: [{ dest: 'RVB Wet', depth: 100, muted: false }] } };

const buildVoice = (id, reverb) => {
  const { synth } = createEossSynth();
  synth.initAudioContext();
  const track = makeTrack({ id, mappingModules: { reverb }, modulationMatrix: RVB_MOD });
  const voice = synth.createTrackChannelStrip(id, track);
  synth._startVoiceMod(voice, track, 0, 0);
  return { synth, track, voice };
};
const rvbAtt = (voice) => voice.modNodes.bySource.telemetry['RVB Wet'];

describe('Sub-C EOSS: 04 REVERB at DRY/WET 0% with RVB modulation active', () => {
  beforeAll(() => installAudioStub());
  afterAll(() => removeAudioStub());

  it('enabled at mix 0%: build-time RVB Wet CV is closed and the send stays at 0', () => {
    const { voice } = buildVoice('rvb-zero-build', { ...REV, mix: 0 });
    expect(voice.reverbEnabled).toBe(true);
    expect(rvbAtt(voice).gain.value).toBe(0);
    expect(voice.reverbGain.gain.value).toBe(0);
  });

  it('hot-plug RVB depth at mix 0% never opens the send', () => {
    const { synth, voice } = buildVoice('rvb-zero-hot', { ...REV, mix: 0 });
    synth.updateLiveModDepth('rvb-zero-hot', 'RVB Wet', 100, 'telemetry');
    expect(rvbAtt(voice).gain.value).toBe(0);
    expect(voice.reverbGain.gain.value).toBe(0);
  });

  it('disabling 04 REVERB closes an already-live RVB modulation attenuverter', () => {
    const { synth, track, voice } = buildVoice('rvb-zero-off', { ...REV, mix: 60 });
    expect(rvbAtt(voice).gain.value).toBeCloseTo(1, 4);
    synth.updateLiveTrackReverb(track.id, { ...track, mappingModules: { reverb: { ...REV, enabled: false, mix: 60 } } }, { rackBypassed: false });
    expect(voice.reverbEnabled).toBe(false);
    expect(rvbAtt(voice).gain.value).toBe(0);
    expect(voice.reverbGain.gain.value).toBe(0);
  });

  it('dragging DRY/WET 60% -> 0% -> 60% closes then re-opens the RVB modulation send', () => {
    const { synth, track, voice } = buildVoice('rvb-zero-drag', { ...REV, mix: 60 });
    const withMix = (mix) => ({ ...track, mappingModules: { reverb: { ...REV, mix } } });
    synth.updateLiveTrackReverb(track.id, withMix(0), { rackBypassed: false });
    expect(rvbAtt(voice).gain.value).toBe(0);
    expect(voice.reverbGain.gain.value).toBe(0);
    synth.updateLiveTrackReverb(track.id, withMix(60), { rackBypassed: false });
    expect(rvbAtt(voice).gain.value).toBeCloseTo(1, 4);
  });
});
