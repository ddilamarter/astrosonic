/**
 * Sub-C EOSS: RFC-010 Sound Shaper on 05 FILTER (VOCAL WAH) offline PCM parity.
 * Shaper ON must produce a time-varying spectral centroid; Shaper OFF must match the static path exactly.
 */
import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import { useAppStore } from '../../store/useAppStore.js';
import { installAudioStub, removeAudioStub, createEossSynth, makeTrack, renderStereo } from '../utils/eossHarness.js';

const SHAPER_ON = { enabled: true, preset: '4/4', stepDiv: '1/4', steps: [1, 0, 1, 0, 1, 0, 1, 0], contour: 'pluck', rate: 0.35, depth: 0.65 };
const FILTER_BASE = { enabled: true, mode: 'lowpass', cutoff: 800, resonance: 2 };

const countNonFinite = (channel) => {
  let bad = 0;
  for (let i = 0; i < channel.length; i++) if (!Number.isFinite(channel[i])) bad++;
  return bad;
};

// Zero-crossing-rate centroid proxy per window (dependency-free, sample-rate aware).
const windowCentroidHz = (buf, windows = 16, sr = 44100) => {
  const out = [];
  const w = Math.floor(buf.length / windows);
  for (let k = 0; k < windows; k++) {
    let crossings = 0;
    for (let j = k * w + 1; j < (k + 1) * w; j++) if ((buf[j - 1] < 0) !== (buf[j] < 0)) crossings++;
    out.push(crossings / (2 * (w / sr)));
  }
  return out;
};

const windowSpreadHz = (centroids) => {
  const mean = centroids.reduce((s, c) => s + c, 0) / centroids.length;
  return Math.sqrt(centroids.reduce((s, c) => s + (c - mean) ** 2, 0) / centroids.length);
};

describe('Sub-C EOSS 05 FILTER Sound Shaper (VOCAL WAH) offline parity', () => {
  beforeAll(() => {
    installAudioStub();
  });

  afterAll(() => {
    removeAudioStub();
    useAppStore.setState({ rackBypassed: false });
  });

  afterEach(() => {
    useAppStore.setState({ rackBypassed: false });
  });

  it('Shaper ON: renders finite, non-clipping PCM with time-varying spectral centroid', async () => {
    const { synth } = createEossSynth();
    const track = makeTrack({ id: 'wah-on', mappingModules: { filter: { ...FILTER_BASE, soundShaper: SHAPER_ON } } });
    const [l] = await renderStereo(synth, track, { rackBypassed: false });
    expect(countNonFinite(l)).toBe(0);
    let peak = 0;
    for (let i = 0; i < l.length; i++) peak = Math.max(peak, Math.abs(l[i]));
    expect(peak).toBeLessThanOrEqual(1.0);
    const centroids = windowCentroidHz(l);
    const sd = windowSpreadHz(centroids);
    expect(sd).toBeGreaterThan(1.5);
  });

  it('Shaper OFF: matches the static filter output bit-for-bit', async () => {
    const { synth } = createEossSynth();
    const staticTrack = makeTrack({ id: 'wah-static', mappingModules: { filter: { ...FILTER_BASE } } });
    const offTrack = makeTrack({ id: 'wah-off', mappingModules: { filter: { ...FILTER_BASE, soundShaper: { ...SHAPER_ON, enabled: false } } } });
    const [sl] = await renderStereo(synth, staticTrack, { rackBypassed: false });
    const [ol] = await renderStereo(synth, offTrack, { rackBypassed: false });
    expect(ol.length).toBe(sl.length);
    let maxDiff = 0;
    for (let i = 0; i < sl.length; i++) maxDiff = Math.max(maxDiff, Math.abs(sl[i] - ol[i]));
    expect(maxDiff).toBe(0);
  });
});
