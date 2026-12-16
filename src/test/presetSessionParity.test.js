/**
 * Session-vs-preset parity: every factory preset must hydrate to the same store state and the same
 * offline PCM whether it is loaded from its source .astrosonic via loadSessionState or via applyGlobalPreset.
 * Source sessions live outside the repo; the suite is skipped (not failed) when that folder is absent (CI).
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { useAppStore } from '../store/useAppStore.js';
import { FACTORY_GLOBAL_PRESETS } from '../constants/factoryPresets.js';
import { installAudioStub, removeAudioStub, createEossSynth, renderStereo } from './utils/eossHarness.js';

const SESSION_DIR = 'C:\\Users\\Test\\Documents\\Astro Business and Ops Docs\\12-7 preset candidates';
const SESSION_DIR_EXISTS = existsSync(SESSION_DIR);
const PRESET_KEYS = Object.keys(FACTORY_GLOBAL_PRESETS);
const PCM_TOLERANCE = 1e-6;

// Preset display names are "NN <original filename>", so the source session is recovered from the name.
const sessionPathFor = (key) => join(SESSION_DIR, `${FACTORY_GLOBAL_PRESETS[key].name.replace(/^\d+ /, '')}.astrosonic`);

const pickTrack = (t) => ({
  id: t.id,
  dataType: t.dataType,
  mixer: t.mixer,
  exciterMode: t.exciterMode,
  modulationMatrix: t.modulationMatrix,
  mappingModules: t.mappingModules,
  dataSculpting: t.dataSculpting,
});

const pickState = (s) => ({
  globalTransport: { bpm: s.bpm, totalBars: s.totalBars, scale: s.scale, masterVolume: s.masterVolume },
  masterBus: s.masterBus,
  masterLimiterMode: s.masterLimiterMode,
  spatial: s.spatial,
  eq: s.eq,
  visualizerSource: s.visualizerSource,
  selectedTrackId: s.selectedTrackId,
  currentDataType: s.currentDataType,
  tracks: s.tracks.map(pickTrack),
});

const maxAbsDiff = (a, b) => {
  if (a.length !== b.length) return Infinity;
  let m = 0;
  for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i]));
  return m;
};

describe.skipIf(!SESSION_DIR_EXISTS)('Session-vs-preset hydration parity (26 candidates)', () => {
  beforeAll(() => installAudioStub());
  afterAll(() => removeAudioStub());

  it('ships exactly 26 factory presets and 26 source sessions', () => {
    const sessions = readdirSync(SESSION_DIR).filter((f) => f.endsWith('.astrosonic'));
    expect(PRESET_KEYS.length).toBe(26);
    expect(sessions.length).toBe(26);
  });

  it.each(PRESET_KEYS)('%s: loadSessionState and applyGlobalPreset produce identical state and PCM', async (key) => {
    const raw = JSON.parse(readFileSync(sessionPathFor(key), 'utf8'));
    const gt = raw.globalTransport;

    useAppStore.getState().loadSessionState(raw);
    const fromSession = useAppStore.getState();
    const sessionState = pickState(fromSession);
    const sessionTracks = fromSession.tracks;

    useAppStore.getState().applyGlobalPreset(key);
    const fromPreset = useAppStore.getState();
    expect(fromPreset.globalPresetKey).toBe(key);
    expect(pickState(fromPreset)).toEqual(sessionState);

    for (const track of sessionTracks) {
      const opts = { scale: gt.scale, bpm: gt.bpm, bars: gt.totalBars };
      const a = createEossSynth({ bpm: gt.bpm, bars: gt.totalBars });
      const b = createEossSynth({ bpm: gt.bpm, bars: gt.totalBars });
      const [aL, aR] = await renderStereo(a.synth, track, opts);
      const [bL, bR] = await renderStereo(b.synth, fromPreset.tracks.find((t) => t.id === track.id), opts);
      expect(maxAbsDiff(aL, bL), `${key} track ${track.id} L`).toBeLessThan(PCM_TOLERANCE);
      expect(maxAbsDiff(aR, bR), `${key} track ${track.id} R`).toBeLessThan(PCM_TOLERANCE);
    }
  }, 120000);
});
