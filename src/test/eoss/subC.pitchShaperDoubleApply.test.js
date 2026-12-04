/**
 * 02 PITCH + FREE WAVE Sound Shaper, FX mode: asserts the shaper sweep is applied exactly once.
 * The live sourceNode.detune owns the VOCAL GLIDE sweep in FX mode; the offline PCM must NOT carry a second copy.
 * RAW (rackBypassed) keeps the live detune at 0.
 */
import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import { useAppStore, createSoundShaper } from '../../store/useAppStore.js';
import { RecordingCtx } from '../utils/recordingAudioGraph.js';
import { createEossSynth, makeTrack, renderStereo, removeAudioStub } from '../utils/eossHarness.js';
import { resolveTrackFlags } from '../../dsp/synth-engine.js';

const FREE_WAVE = { ...createSoundShaper(), enabled: true, preset: 'free', rate: 0.2, depth: 1, phraseSync: false };
const PITCH = (shaperOn) => ({
  pitch: { enabled: true, register: 1, depth: 60, glide: 0, glideMode: 'glide', mix: 100, soundShaper: { ...FREE_WAVE, enabled: shaperOn } },
});
const TRACK_ID = 'eoss-pitch-double';

const maxAbsDiff = (a, b) => {
  let m = 0;
  for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i]));
  return m;
};

/** Builds a live voice (FX or RAW per rackBypassed) and sweeps the shaper across modulator ticks. Returns max |detune|. */
function sweepLiveDetune(rackBypassed) {
  const { synth } = createEossSynth();
  synth.initAudioContext();
  const track = makeTrack({ id: TRACK_ID, mappingModules: PITCH(true) });
  const voice = synth.createTrackChannelStrip(TRACK_ID, track);
  synth._syncModuleShaperState(voice, track, resolveTrackFlags(track, { rackBypassed }));
  voice.audible = true;
  synth._routeVoice(voice);
  voice.sourceNode = synth.audioCtx.createBufferSource();
  synth.trackVoices.set(TRACK_ID, voice);
  synth.isPlaying = true;
  let maxAbs = 0;
  for (let i = 1; i <= 8; i++) {
    synth.audioCtx.currentTime = i * 0.37;
    synth._applyModuleShaperLive(voice, synth.getShaperClockSec());
    maxAbs = Math.max(maxAbs, Math.abs(voice.sourceNode.detune.value));
  }
  synth.isPlaying = false;
  return maxAbs;
}

describe('02 PITCH FREE WAVE double-apply guard (FX mode)', () => {
  beforeAll(() => { vi.stubGlobal('AudioContext', RecordingCtx); });
  afterAll(() => { removeAudioStub(); useAppStore.setState({ rackBypassed: false }); });
  afterEach(() => { useAppStore.setState({ rackBypassed: false }); });

  it('offline buffer carries no baked sweep: FX shaper ON equals shaper OFF (sweep applied once, live only)', async () => {
    const { synth: shaped } = createEossSynth();
    const [wet] = await renderStereo(shaped, makeTrack({ id: TRACK_ID, mappingModules: PITCH(true) }), { rackBypassed: false });
    const { synth: ref } = createEossSynth();
    const [unswept] = await renderStereo(ref, makeTrack({ id: TRACK_ID, mappingModules: PITCH(false) }), { rackBypassed: false });
    expect(maxAbsDiff(wet, unswept)).toBeLessThan(1e-6);
  });

  it('live voice: sourceNode.detune is driven non-zero across modulator ticks in FX mode', () => {
    expect(sweepLiveDetune(false)).toBeGreaterThan(1);
  });

  it('double application is prevented: sweep lives on live detune only (offline flat, live driven, bounded to +/-2400 cents)', async () => {
    const { synth: shaped } = createEossSynth();
    const [wet] = await renderStereo(shaped, makeTrack({ id: TRACK_ID, mappingModules: PITCH(true) }), { rackBypassed: false });
    const { synth: ref } = createEossSynth();
    const [unswept] = await renderStereo(ref, makeTrack({ id: TRACK_ID, mappingModules: PITCH(false) }), { rackBypassed: false });
    const offlineBaked = maxAbsDiff(wet, unswept) > 1e-6;
    const liveMax = sweepLiveDetune(false);
    expect(offlineBaked).toBe(false);
    expect(liveMax).toBeGreaterThan(1);
    expect(liveMax).toBeLessThanOrEqual(2400);
  });

  it('RAW (rackBypassed) keeps sourceNode.detune at 0 across modulator ticks', () => {
    expect(sweepLiveDetune(true)).toBe(0);
  });
});
