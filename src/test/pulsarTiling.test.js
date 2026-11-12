import { describe, it, expect } from 'vitest';
import {
  getRepeatInfo,
  tileCycleCount,
  tilePulseTrain,
  getStockSamples,
  PULSAR_NATIVE_PERIODS_SEC
} from '../data/telemetryLoader.js';
import { renderPreviewLoop, loopSecondsForBars } from '../dsp/scratchpad-synth.js';

const LOOP = loopSecondsForBars(4, 118); // ~8.135 s

describe('Pulsar native-period tiling', () => {
  it('uses native-period for pulsars and phrase-stretch for GW / flares / transits', () => {
    expect(getRepeatInfo('psr-vela')).toEqual({ repeatMode: 'native-period', periodSec: 0.0893 });
    expect(getRepeatInfo('psr-crab').repeatMode).toBe('native-period');
    expect(getRepeatInfo('gw-150914').repeatMode).toBe('phrase-stretch');
    expect(getRepeatInfo('sol-halloween03').repeatMode).toBe('phrase-stretch');
    expect(getRepeatInfo('exo-kepler186f').repeatMode).toBe('phrase-stretch');
    expect(getRepeatInfo('mag-sgr1806').repeatMode).toBe('phrase-stretch');
    expect(getRepeatInfo('custom_abc').repeatMode).toBe('phrase-stretch');
    expect(getRepeatInfo('psr-vela', 'phrase-stretch').repeatMode).toBe('phrase-stretch');
  });

  it('tiles Vela (~11.2 Hz) and Crab (~29.85 Hz) across the loop', () => {
    const vela = tileCycleCount(LOOP, PULSAR_NATIVE_PERIODS_SEC['psr-vela']);
    const crab = tileCycleCount(LOOP, PULSAR_NATIVE_PERIODS_SEC['psr-crab']);
    expect(vela / LOOP).toBeGreaterThan(11.0);
    expect(vela / LOOP).toBeLessThan(11.4);
    expect(crab / LOOP).toBeGreaterThan(29.7);
    expect(crab / LOOP).toBeLessThan(30.0);
  });

  it('tilePulseTrain repeats the 1,024-point profile `cycles` times', () => {
    const profile = getStockSamples('psr-vela');
    expect(profile.length).toBe(1024);
    const cycles = 91;
    const length = 91 * 1000;
    const out = tilePulseTrain(profile, length, cycles);
    expect(out.length).toBe(length);
    for (let c = 0; c < cycles; c += 13) {
      expect(out[c * 1000]).toBeCloseTo(profile[0], 6);
      expect(out[c * 1000 + 500]).toBeCloseTo(out[500], 6);
    }
  });

  it('preview render with cycles > 1 repeats; cycles = 1 stays a single stretch', () => {
    const data = new Float32Array([0, 1, 0, 1, 0, 1, 0, 1]);
    const sr = 8000;
    // 'click' timbre restarts its phase on every ping, so tiled quarters must be sample-identical.
    const tiled = renderPreviewLoop(data, 'click', sr, { register: 'mid', quantize: 'continuous' }, null, 1, 4);
    const q = Math.floor(tiled.length / 4);
    const seg = (k) => tiled.slice(k * q + 200, k * q + 400);
    const a = seg(1), b = seg(2);
    let maxDiff = 0;
    for (let i = 0; i < a.length; i++) maxDiff = Math.max(maxDiff, Math.abs(a[i] - b[i]));
    expect(maxDiff).toBeLessThan(0.05);
  });
});
