/**
 * Sub-C EOSS: Dynamics (C2-03 velocity) full-chain behavior.
 * Enabling Dynamics must change crest factor / RMS in FX ACTIVE and revert to baseline in RAW.
 */
import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import { useAppStore } from '../../store/useAppStore.js';
import { measureRmsDb, measureCrestFactorDb, measureResidualDb } from '../utils/dspAnalyzer.js';
import {
  installAudioStub, removeAudioStub, createEossSynth, makeTrack, renderStereo
} from '../utils/eossHarness.js';

const DYNAMICS_ON = { enabled: true, mode: 'expander', depth: 100, floor: 0, drive: 50, smooth: 10 };
const DYNAMICS_OFF = { enabled: false, mode: 'expander', depth: 100, floor: 0, drive: 50, smooth: 10 };
const ZERO_DRIVE_EXPANDER = { enabled: true, mode: 'expander', floor: 0, depth: 100, drive: 0, smooth: 10 };
const ZERO_DRIVE_COMPRESSOR = { enabled: true, mode: 'compressor', floor: 0, depth: 100, drive: 0, smooth: 10 };
const ZERO_DRIVE_OFF = { ...ZERO_DRIVE_EXPANDER, enabled: false };
const MIN_DELTA_DB = 0.05;
const MIN_CREST_DELTA_DB = 1.5;

const countNonFinite = (channel) => {
  let bad = 0;
  for (let i = 0; i < channel.length; i++) if (!Number.isFinite(channel[i])) bad++;
  return bad;
};

describe('Sub-C EOSS Dynamics (velocity) full chain', () => {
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

  it('FX ACTIVE: Dynamics ON renders only finite samples on both channels, non-silent', async () => {
    const { synth } = createEossSynth();
    const [onL, onR] = await renderStereo(synth, makeTrack({ id: 'dyn-on-finite', mappingModules: { velocity: DYNAMICS_ON } }), { rackBypassed: false });
    expect(countNonFinite(onL)).toBe(0);
    expect(countNonFinite(onR)).toBe(0);
    expect(Number.isFinite(measureRmsDb(onL))).toBe(true);
    expect(Number.isFinite(measureCrestFactorDb(onL))).toBe(true);
    expect(measureRmsDb(onL)).toBeGreaterThan(-60);
  });

  it('FX ACTIVE: Dynamics ON changes crest factor or RMS vs Dynamics OFF', async () => {
    const { synth: offSynth } = createEossSynth();
    const [offL] = await renderStereo(offSynth, makeTrack({ id: 'dyn-off', mappingModules: { velocity: DYNAMICS_OFF } }), { rackBypassed: false });

    const { synth: onSynth } = createEossSynth();
    const [onL] = await renderStereo(onSynth, makeTrack({ id: 'dyn-on', mappingModules: { velocity: DYNAMICS_ON } }), { rackBypassed: false });

    const crestDelta = Math.abs(measureCrestFactorDb(onL) - measureCrestFactorDb(offL));
    const rmsDelta = Math.abs(measureRmsDb(onL) - measureRmsDb(offL));
    expect(Math.max(crestDelta, rmsDelta)).toBeGreaterThan(MIN_DELTA_DB);
  });

  it('RAW: Dynamics ON reverts to the Dynamics OFF RAW baseline (no processing leaks through)', async () => {
    const { synth: baseSynth } = createEossSynth();
    const [baseL] = await renderStereo(baseSynth, makeTrack({ id: 'dyn-raw-base', mappingModules: { velocity: DYNAMICS_OFF } }), { rackBypassed: true });

    const { synth: rawSynth } = createEossSynth();
    const [rawL] = await renderStereo(rawSynth, makeTrack({ id: 'dyn-raw-on', mappingModules: { velocity: DYNAMICS_ON } }), { rackBypassed: true });

    expect(Math.abs(measureRmsDb(rawL) - measureRmsDb(baseL))).toBeLessThan(0.1);
    expect(Math.abs(measureCrestFactorDb(rawL) - measureCrestFactorDb(baseL))).toBeLessThan(0.1);
  });

  it.each([
    ['expander', ZERO_DRIVE_EXPANDER],
    ['compressor', ZERO_DRIVE_COMPRESSOR]
  ])('ZERO DRIVE %s: FX ACTIVE renders only finite samples on both channels', async (_mode, onParams) => {
    const { synth } = createEossSynth();
    const [onL, onR] = await renderStereo(synth, makeTrack({ id: `dyn0-finite-${_mode}`, mappingModules: { velocity: onParams } }), { rackBypassed: false });
    expect(countNonFinite(onL)).toBe(0);
    expect(countNonFinite(onR)).toBe(0);
    expect(Number.isFinite(measureRmsDb(onL))).toBe(true);
    expect(measureRmsDb(onL)).toBeGreaterThan(-60);
  });

  it('ZERO DRIVE compressor: FX ACTIVE shapes transients (crest factor delta > 1.5 dB) vs Dynamics OFF', async () => {
    const { synth: offSynth } = createEossSynth();
    const [offL] = await renderStereo(offSynth, makeTrack({ id: 'dyn0-off-comp', mappingModules: { velocity: ZERO_DRIVE_OFF } }), { rackBypassed: false });

    const { synth: onSynth } = createEossSynth();
    const [onL] = await renderStereo(onSynth, makeTrack({ id: 'dyn0-on-comp', mappingModules: { velocity: ZERO_DRIVE_COMPRESSOR } }), { rackBypassed: false });

    const crestDelta = Math.abs(measureCrestFactorDb(onL) - measureCrestFactorDb(offL));
    expect(crestDelta).toBeGreaterThan(MIN_CREST_DELTA_DB);
  });

  // Expander threshold sits below the psr-vela peak ceiling and gates inter-pulse sustain (drive 0, depth 100, floor 0).
  it('ZERO DRIVE expander: FX ACTIVE shapes transients (crest factor delta > 1.5 dB) vs Dynamics OFF', async () => {
    const { synth: offSynth } = createEossSynth();
    const [offL] = await renderStereo(offSynth, makeTrack({ id: 'dyn0-off-exp', mappingModules: { velocity: ZERO_DRIVE_OFF } }), { rackBypassed: false });

    const { synth: onSynth } = createEossSynth();
    const [onL] = await renderStereo(onSynth, makeTrack({ id: 'dyn0-on-exp', mappingModules: { velocity: ZERO_DRIVE_EXPANDER } }), { rackBypassed: false });

    expect(countNonFinite(onL)).toBe(0);
    const crestDelta = measureCrestFactorDb(onL) - measureCrestFactorDb(offL);
    console.info(`[EOSS diag] ZERO DRIVE expander crest delta=${crestDelta.toFixed(6)} dB (target > ${MIN_CREST_DELTA_DB} dB)`);
    expect(crestDelta).toBeGreaterThan(MIN_CREST_DELTA_DB);
  });

  it.each([
    ['expander', ZERO_DRIVE_EXPANDER],
    ['compressor', ZERO_DRIVE_COMPRESSOR]
  ])('ZERO DRIVE %s: RAW bypass restores exact baseline parity (residual < -100 dB)', async (_mode, onParams) => {
    const { synth: baseSynth } = createEossSynth();
    const [baseL, baseR] = await renderStereo(baseSynth, makeTrack({ id: `dyn0-raw-base-${_mode}`, mappingModules: { velocity: ZERO_DRIVE_OFF } }), { rackBypassed: true });

    const { synth: rawSynth } = createEossSynth();
    const [rawL, rawR] = await renderStereo(rawSynth, makeTrack({ id: `dyn0-raw-on-${_mode}`, mappingModules: { velocity: onParams } }), { rackBypassed: true });

    expect(measureResidualDb(rawL, baseL)).toBeLessThan(-100);
    expect(measureResidualDb(rawR, baseR)).toBeLessThan(-100);
  });

  it('round trip: FX ACTIVE Dynamics ON -> RAW -> FX ACTIVE restores the processed signal', async () => {
    const { synth } = createEossSynth();
    const track = makeTrack({ id: 'dyn-roundtrip', mappingModules: { velocity: DYNAMICS_ON } });
    const [fxFirst] = await renderStereo(synth, track, { rackBypassed: false });
    await renderStereo(synth, track, { rackBypassed: true });
    const [fxAgain] = await renderStereo(synth, track, { rackBypassed: false });

    expect(Math.abs(measureRmsDb(fxAgain) - measureRmsDb(fxFirst))).toBeLessThan(0.1);
    expect(Math.abs(measureCrestFactorDb(fxAgain) - measureCrestFactorDb(fxFirst))).toBeLessThan(0.1);
  });
});
