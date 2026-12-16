/**
 * Sub-C EOSS: live SynthEngine Master Bus full-chain contract. Drives the real live graph through a
 * recording AudioContext and asserts edge-by-edge that no track / sum / reverb / legacy-EQ path bypasses
 * masterBusEngine, that Master EQ / COMP / SPATIAL / LIMITER updates reach the nodes feeding masterGainNode,
 * and that [ RAW ] keeps the C3 bus active (dry = 0 / wet = 1, same as FX).
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createEossSynth, makeTrack, removeAudioStub } from '../utils/eossHarness.js';
import { RecordingCtx, edgesFrom, edgesTo, reachableFrom } from '../utils/recordingAudioGraph.js';
import { computeAutoMakeupCancelDb } from '../../dsp/MasterBusEngine.js';

function liveSynth() {
  const { synth } = createEossSynth();
  synth.initAudioContext();
  return synth;
}

function liveVoice(synth) {
  const voice = synth.createTrackChannelStrip('eoss-master-track', makeTrack({ id: 'eoss-master-track' }));
  voice.audible = true;
  synth._routeVoice(voice);
  return voice;
}

const snapBus = (bus) => ({
  low: bus.eqLow.gain.value,
  thresh: bus.comp.threshold.value,
  makeup: bus.makeup.gain.value,
  width: bus.width.gain.value,
  ceilCurveMax: Math.max(...bus.shaper.curve),
  spatialWet: bus.spatialWet.gain.value,
  limiterWet: bus.limiterWet.gain.value,
});

describe('Sub-C EOSS: live SynthEngine Master Bus full-chain contract', () => {
  beforeEach(() => { vi.stubGlobal('AudioContext', RecordingCtx); });
  afterEach(() => removeAudioStub());

  it('no direct track / masterSum / reverb / legacy-EQ edge bypasses masterBusEngine into masterGainNode or destination', () => {
    const synth = liveSynth();
    const voice = liveVoice(synth);
    const out = synth.masterGainNode;
    const sum = synth.masterSumNode;
    const eqLast = synth.eqNodes[synth.eqNodes.length - 1];
    for (const n of [sum, voice.gainNode, synth.reverbOutputNode, eqLast]) {
      expect(edgesFrom(n)).not.toContain(out);
      expect(edgesFrom(n)).not.toContain(synth.audioCtx.destination);
    }
    expect(new Set(edgesFrom(sum))).toEqual(new Set([synth.masterBus.input, synth.masterBusDryNode]));
    expect(edgesFrom(voice.gainNode)).toContain(sum);
    expect(edgesFrom(synth.masterBus.output)).toContain(synth.masterBusWetNode);
    expect(new Set(edgesTo(out))).toEqual(new Set([synth.masterBusWetNode, synth.masterBusDryNode]));
    expect(edgesTo(synth.audioCtx.destination)).toEqual([synth.monitorPadNode]);
    expect(reachableFrom(sum).has(synth.masterBus.comp)).toBe(true);
    expect(reachableFrom(sum).has(out)).toBe(true);
  });

  it('Master EQ / COMP / SPATIAL / LIMITER updates change the live nodes that reach masterGainNode', () => {
    const synth = liveSynth();
    liveVoice(synth);
    synth.setMasterBusRawBypass(false);
    const bus = synth.masterBus;

    synth.setMasterBusParams({ low: -6, thresh: -36, makeup: 0, width: 1, ceil: -0.1, spatialEnabled: true, limiterEnabled: true });
    const a = snapBus(bus);
    synth.setMasterBusParams({ low: 6, thresh: 0, makeup: 12, width: 0, ceil: -6, spatialEnabled: true, limiterEnabled: true });
    const b = snapBus(bus);

    expect(a.low).toBe(-6);
    expect(b.low).toBe(6);
    expect(b.thresh).not.toBe(a.thresh);
    expect(a.makeup).toBeCloseTo(1, 6);
    expect(b.makeup).toBeCloseTo(Math.pow(10, 12 / 20), 4);
    expect(a.width).toBe(1);
    expect(b.width).toBe(0);
    expect(b.ceilCurveMax).toBeLessThan(a.ceilCurveMax);
    expect(b.ceilCurveMax).toBeCloseTo(Math.pow(10, -6 / 20), 2);

    const reach = reachableFrom(synth.masterSumNode);
    for (const node of [bus.eqLow, bus.comp, bus.makeup, bus.width, bus.shaper, bus.spatialWet, bus.limiterWet]) {
      expect(reach.has(node)).toBe(true);
    }

    synth.setMasterBusParams({ spatialEnabled: false, limiterEnabled: false });
    const c = snapBus(bus);
    expect(c.spatialWet).toBe(0);
    expect(c.limiterWet).toBe(0);
    expect(synth.masterBusWetNode.gain.value).toBe(1);
  });

  it('[ RAW ] (rackBypassed = true) keeps Zone C3 MasterBusEngine active: dry = 0, wet = 1 (same as FX)', () => {
    const synth = liveSynth();
    liveVoice(synth);

    synth.setMasterBusRawBypass(true);
    expect(synth.masterBusDryNode.gain.value).toBe(0);
    expect(synth.masterBusWetNode.gain.value).toBe(1);
    expect(reachableFrom(synth.masterSumNode).has(synth.masterBus.comp)).toBe(true);
    expect(edgesFrom(synth.masterBus.output)).toContain(synth.masterBusWetNode);

    synth.setMasterBusRawBypass(false);
    expect(synth.masterBusDryNode.gain.value).toBe(0);
    expect(synth.masterBusWetNode.gain.value).toBe(1);
  });

  it('pre-init Master Bus params and RAW / FX state are honored when the AudioContext is created later', () => {
    const { synth } = createEossSynth();
    synth.setMasterBusRawBypass(false);
    synth.setMasterBusParams({ low: 6, ceil: -6, thresh: -30 });
    synth.initAudioContext();
    expect(synth.masterBusWetNode.gain.value).toBe(1);
    expect(synth.masterBusDryNode.gain.value).toBe(0);
    expect(synth.masterBus.params.lowShelfDb).toBe(6);
    expect(synth.masterBus.params.ceilingDb).toBe(-6);
    expect(synth.masterBus.params.thresholdDb).toBe(-30);
  });

  it('lowering THRESHOLD (-40 vs 0 dB) at makeup 0 reduces post-compressor gain; MAKEUP restores it', () => {
    const synth = liveSynth();
    liveVoice(synth);
    synth.setMasterBusRawBypass(false);
    const bus = synth.masterBus;
    const postCompDb = () => 20 * Math.log10(bus.autoMakeupCancel.gain.value * bus.makeup.gain.value);

    synth.setMasterBusParams({ thresh: 0, makeup: 0, ratio: 2 });
    const unityDb = postCompDb();
    synth.setMasterBusParams({ thresh: -40, makeup: 0, ratio: 2 });
    const pulledDb = postCompDb();
    expect(computeAutoMakeupCancelDb({ thresholdDb: 0, ratio: 2 })).toBe(0);
    expect(computeAutoMakeupCancelDb({ thresholdDb: -40, ratio: 2 })).toBeCloseTo(-15, 6);
    expect(unityDb).toBeCloseTo(0, 4);
    expect(pulledDb).toBeLessThan(unityDb);
    expect(pulledDb).toBeCloseTo(-15, 4);

    synth.setMasterBusParams({ thresh: -40, makeup: 12, ratio: 2 });
    expect(postCompDb()).toBeGreaterThan(pulledDb);
    expect(postCompDb()).toBeCloseTo(-15 + 12, 4);

    synth.setMasterBusParams({ compEnabled: false, thresh: -40, makeup: 12, ratio: 2 });
    expect(bus.autoMakeupCancel.gain.value).toBeCloseTo(1, 6);
    expect(bus.makeup.gain.value).toBeCloseTo(1, 6);
  });
});
