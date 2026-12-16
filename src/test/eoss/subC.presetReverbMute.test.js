/**
 * Sub-C EOSS: 04 REVERB mute must silence reverb on every factory preset, not only Event Horizon 808.
 * Regression guard for the Celestial Bird reverb leak: offline send flag + live wet/dry relay + engine state.
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { useAppStore } from '../../store/useAppStore.js';
import { installAudioStub, removeAudioStub, createEossSynth, makeTrack, renderStereo, EOSS_BPM, EOSS_BARS, EOSS_SCALE } from '../utils/eossHarness.js';

const maxAbsDiff = (a, b) => {
  let m = 0;
  for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i]));
  return m;
};

const PRESET_KEYS = Object.freeze(['01-battlefield-crackle', '05-celestial-bluebird']);

const fakeParam = (value = 0) => ({
  value,
  calls: [],
  cancelScheduledValues() {},
  setValueAtTime(v) { this.value = v; },
  setTargetAtTime(v) { this.calls.push(v); this.value = v; }
});

const stubLiveReverbGraph = (synth) => {
  synth.audioCtx = { currentTime: 0 };
  synth.dryGainNode = { gain: fakeParam(1) };
  synth.wetGainNode = { gain: fakeParam(0) };
  synth.reverbNode = { buffer: null };
  synth._buildReverbIR = () => ({});
};

const selectedTrack = () => {
  const s = useAppStore.getState();
  return s.tracks.find((t) => t.id === s.selectedTrackId) || s.tracks[0];
};

describe('Sub-C EOSS: 04 REVERB mute silences every factory preset', () => {
  beforeAll(() => installAudioStub());
  afterAll(() => {
    removeAudioStub();
    useAppStore.setState({ rackBypassed: false });
  });
  beforeEach(() => {
    useAppStore.setState({ rackBypassed: false });
  });

  it.each(PRESET_KEYS)('%s: reverb is live on load, and muting 04 REVERB zeroes the offline and live send', (key) => {
    useAppStore.getState().applyGlobalPreset(key);
    const { synth } = createEossSynth();

    const loaded = selectedTrack();
    expect(loaded.mappingModules.reverb.enabled).toBe(true);
    expect(synth._buildTrackConfig(loaded, { rackBypassed: false }).enableReverb).toBe(true);

    useAppStore.getState().toggleTrackModulePower(loaded.id, 'reverb');
    const muted = selectedTrack();
    expect(muted.mappingModules.reverb.enabled).toBe(false);
    expect(synth._buildTrackConfig(muted, { rackBypassed: false }).enableReverb).toBe(false);

    stubLiveReverbGraph(synth);
    synth.updateLiveReverb({
      enabled: muted.mappingModules.reverb.enabled,
      mix: muted.mappingModules.reverb.mix,
      decay: muted.mappingModules.reverb.decay,
      damping: 6000,
      preDelay: 0
    });
    expect(synth.reverbState.enable).toBe(false);
    expect(synth.wetGainNode.gain.value).toBe(0);
    expect(synth.dryGainNode.gain.value).toBe(1);
  });

  it('Celestial Bluebird: muted reverb ignores its nebula IR and stays silent when the RAW rack is toggled off', () => {
    useAppStore.getState().applyGlobalPreset('05-celestial-bluebird');
    const { synth } = createEossSynth();
    useAppStore.getState().toggleTrackModulePower(selectedTrack().id, 'reverb');
    const muted = selectedTrack();
    expect(muted.mappingModules.reverb.irId).toBe('nebula');
    expect(synth._buildTrackConfig(muted, { rackBypassed: false }).enableReverb).toBe(false);
    expect(synth._buildTrackConfig(muted, { rackBypassed: true }).enableReverb).toBe(false);
  });
});

describe('Sub-C EOSS: 04 REVERB pre-baked tail is removed on mute (regen, no bleed)', () => {
  beforeAll(() => installAudioStub());
  afterAll(() => {
    removeAudioStub();
    useAppStore.setState({ rackBypassed: false });
  });

  it('reverb.enabled true bakes a tail; after mute + regenerateTrackBuffer, voice.buffer matches a clean dry render (delta < 1e-6)', async () => {
    const REV_WET = { reverb: { enabled: true, mix: 60, mode: 'freeverb', preset: 'station', decay: 2, damping: 6000, preDelay: 0 } };
    const REV_DRY = { reverb: { ...REV_WET.reverb, enabled: false } };
    const cfg = { rackBypassed: false, scale: EOSS_SCALE, tempo: EOSS_BPM, timeStretch: EOSS_BARS, selectedTrackId: 'rv-bleed' };

    const { synth } = createEossSynth();
    // Offline bake path: regenerateTrackBuffer is live-only (skipReverb), so the baked tail is rendered via generateTrackBuffer.
    const [wetL] = await renderStereo(synth, makeTrack({ id: 'rv-bleed', mappingModules: REV_WET }), { rackBypassed: false });
    await synth.regenerateTrackBuffer(makeTrack({ id: 'rv-bleed', mappingModules: REV_WET }), cfg);

    synth.updateLiveParam('rv-bleed', 'reverb', 'enabled', false);
    expect(synth.trackVoices.get('rv-bleed').reverbGain.gain.value).toBe(0);
    await synth.regenerateTrackBuffer(makeTrack({ id: 'rv-bleed', mappingModules: REV_DRY }), cfg);
    const mutedL = synth.trackVoices.get('rv-bleed').buffer.getChannelData(0);

    const { synth: clean } = createEossSynth();
    const [dryL] = await renderStereo(clean, makeTrack({ id: 'rv-bleed', mappingModules: REV_DRY }), { rackBypassed: false });

    expect(maxAbsDiff(wetL, dryL)).toBeGreaterThan(1e-4);
    expect(maxAbsDiff(mutedL, dryL)).toBeLessThan(1e-6);
  });
});
