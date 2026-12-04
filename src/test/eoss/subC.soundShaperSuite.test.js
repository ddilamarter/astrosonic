/**
 * Sub-C EOSS: RFC-010 Pass 2 Sound Shaper live/offline parity for OVERDRIVE, DELAY, PAN, RHYTHM and PITCH.
 * Shaper ON: finite, non-clipping PCM that differs from the static render. Shaper OFF: bit-identical to static.
 */
import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import { useAppStore } from '../../store/useAppStore.js';
import { installAudioStub, removeAudioStub, createEossSynth, makeTrack, renderStereo } from '../utils/eossHarness.js';
import {
  computeOverdriveGritPulse, computeDelayDubThrow, computePanSpatialOrbit,
  computeDensityRatchetPulse, computePitchVocalGlide, getFreeWaveBarLabel,
} from '../../dsp/soundShaperEngine.js';

const SHAPER = (over = {}) => ({ enabled: true, preset: '4/4', stepDiv: '1/4', steps: [1, 1, 1, 1, 1, 1, 1, 1], contour: 'swell', rate: 0.5, depth: 1, ...over });
const SHAPER_OFF = (over = {}) => ({ ...SHAPER(), enabled: false, ...over });
const CHANNEL_MODULES = {
  overdrive: { enabled: true, mode: 'silicon', drive: 60, tone: 900, warmth: 5, mix: 60 },
  delay: { enabled: true, time: '1/8', feedback: 40, mix: 40 },
  pan: { enabled: true, mode: 'transit', depth: 80, offset: 0 },
  density: { enabled: true, grid: 8, depth: 80, gate: 50, thresh: 0 },
  pitch: { enabled: true, register: 0, depth: 60, snap: 0, glide: 80, glideMode: 'glide', coarse: 0, fine: 0 },
};
const MODULE_NAMES = Object.keys(CHANNEL_MODULES);

const countNonFinite = (ch) => { let bad = 0; for (let i = 0; i < ch.length; i++) if (!Number.isFinite(ch[i])) bad++; return bad; };
const peakOf = (ch) => { let p = 0; for (let i = 0; i < ch.length; i++) p = Math.max(p, Math.abs(ch[i])); return p; };
const diffOf = (a, b) => { let d = 0; for (let i = 0; i < a.length; i++) d = Math.max(d, Math.abs(a[i] - b[i])); return d; };

describe('Sub-C EOSS Sound Shaper Pass 2 (OVERDRIVE / DELAY / PAN / RHYTHM / PITCH) parity', () => {
  beforeAll(() => { installAudioStub(); });
  afterAll(() => { removeAudioStub(); useAppStore.setState({ rackBypassed: false }); });
  afterEach(() => { useAppStore.setState({ rackBypassed: false }); });

  it.each(MODULE_NAMES)('%s: shaper ON renders finite, non-clipping PCM', async (name) => {
    const { synth } = createEossSynth();
    const base = CHANNEL_MODULES[name];
    const onTrack = makeTrack({ id: `on-${name}`, mappingModules: { [name]: { ...base, soundShaper: SHAPER() } } });
    const [onL, onR] = await renderStereo(synth, onTrack, { rackBypassed: false });
    expect(countNonFinite(onL)).toBe(0);
    expect(countNonFinite(onR)).toBe(0);
    expect(peakOf(onL)).toBeLessThanOrEqual(1.0);
    expect(peakOf(onR)).toBeLessThanOrEqual(1.0);
  });

  // Offline sweep parity: PAN sweeps per 32-sample block across the loop, so it must audibly differ from static.
  // OVERDRIVE is a phase-0 approximation offline (documented limitation), so it is excluded here.
  it('pan: shaper ON differs from static across the loop', async () => {
    const { synth } = createEossSynth();
    const base = CHANNEL_MODULES.pan;
    const onTrack = makeTrack({ id: 'on-pan', mappingModules: { pan: { ...base, soundShaper: SHAPER() } } });
    const staticTrack = makeTrack({ id: 'st-pan', mappingModules: { pan: { ...base } } });
    const [onL] = await renderStereo(synth, onTrack, { rackBypassed: false });
    const [stL] = await renderStereo(synth, staticTrack, { rackBypassed: false });
    expect(diffOf(onL, stL)).toBeGreaterThan(1e-6);
  });

  // PITCH VOCAL GLIDE is live-only in FX mode (sourceNode.detune owns the sweep); the offline PCM must NOT be swept.
  it('pitch: shaper ON offline PCM equals static (sweep applied once, on live detune only)', async () => {
    const { synth } = createEossSynth();
    const base = CHANNEL_MODULES.pitch;
    const onTrack = makeTrack({ id: 'on-pitch', mappingModules: { pitch: { ...base, soundShaper: SHAPER() } } });
    const staticTrack = makeTrack({ id: 'st-pitch', mappingModules: { pitch: { ...base } } });
    const [onL] = await renderStereo(synth, onTrack, { rackBypassed: false });
    const [stL] = await renderStereo(synth, staticTrack, { rackBypassed: false });
    expect(diffOf(onL, stL)).toBeLessThan(1e-6);
  });

  it.each(MODULE_NAMES)('%s: shaper OFF is bit-identical to the static render', async (name) => {
    const { synth } = createEossSynth();
    const base = CHANNEL_MODULES[name];
    const offTrack = makeTrack({ id: `off-${name}`, mappingModules: { [name]: { ...base, soundShaper: SHAPER_OFF() } } });
    const staticTrack = makeTrack({ id: `sx-${name}`, mappingModules: { [name]: { ...base } } });
    const [offL] = await renderStereo(synth, offTrack, { rackBypassed: false });
    const [stL] = await renderStereo(synth, staticTrack, { rackBypassed: false });
    expect(diffOf(offL, stL)).toBe(0);
  });

  it('evaluators: feedback never exceeds 0.88 and FREE WAVE snaps to a bar label', () => {
    const fb = computeDelayDubThrow(0.5, 0.8, SHAPER(), 0.7, 120);
    expect(fb.targetFeedback).toBeLessThanOrEqual(0.88);
    expect(getFreeWaveBarLabel(0.5)).toBe('1 BAR'); // floor(0.5 * 5.999) = 2 -> '1 BAR'
    expect(getFreeWaveBarLabel(0)).toBe('4 BARS');
    expect(getFreeWaveBarLabel(1)).toBe('1/8 BAR');
  });

  it('evaluators: pitch step mode snaps to the 5th/octave ladder and stays inside +/-2400 cents', () => {
    const steps = new Set([-2400, -1200, -700, 0, 700, 1200, 2400]);
    for (let t = 0; t < 4; t += 0.13) {
      const r = computePitchVocalGlide(0.6, 80, SHAPER(), t, 120, 'step');
      expect(steps.has(r.detuneCents)).toBe(true);
      const g = computePitchVocalGlide(0.6, 80, SHAPER(), t, 120, 'glide');
      expect(Math.abs(g.detuneCents)).toBeLessThanOrEqual(2400);
    }
  });

  it('evaluators: overdrive, pan, density stay finite and in range over a phrase', () => {
    for (let t = 0; t < 8; t += 0.21) {
      const od = computeOverdriveGritPulse(0.6, 900, SHAPER(), t, 120);
      const pn = computePanSpatialOrbit(0, 0.8, SHAPER(), t, 120);
      const dn = computeDensityRatchetPulse(0.8, 0.5, SHAPER(), t, 120);
      for (const v of [od.needle1Norm, od.needle2Norm, pn.needle1Norm, pn.needle2Norm, dn.needle1Norm, dn.needle2Norm]) {
        expect(Number.isFinite(v)).toBe(true);
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
    }
  });
});
