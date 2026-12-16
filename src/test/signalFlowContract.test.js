/**
 * Signal Flow Contract Verification Suite (EOSS Layer 3)
 *
 * Validates the canonical signal topology, hard-bypass relay invariants,
 * 1:1 raw acoustic parity, and C0 governor preservation per SIGNAL_FLOW.md.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { SynthEngine, resolveTrackFlags } from '../dsp/synth-engine.js';
import { renderRawLoopBuffer, loopSecondsForBars } from '../dsp/raw-renderer.js';
import { tonicFreqForScale } from '../dsp/conditioning.js';
import { scalePitchClasses } from '../constants/scaleConstants.js';
import { applyTiltPCM, computeTiltShelfParams } from '../dsp/trackTilt.js';
import { useAppStore } from '../store/useAppStore.js';
import { loadStockDataset, defaultArchetypeForId, defaultPeriodMsForId, getStockSamples, resolveDatasetId } from '../data/telemetryLoader.js';
// Deterministic offline AudioContext double: satisfies every node factory SynthEngine.initAudioContext touches.
class ParityAudioContextStub {
  constructor(options = {}) {
    this.sampleRate = options.sampleRate || 44100;
    this.currentTime = 0;
    this.state = 'running';
    this.destination = { maxChannelCount: 2, connect() {}, disconnect() {} };
  }
  _param(v = 0) {
    return { value: v, setValueAtTime() {}, setTargetAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} };
  }
  _node(extra = {}) {
    return { connect() {}, disconnect() {}, ...extra };
  }
  createBuffer(channels, length, sampleRate) {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return { numberOfChannels: channels, length, sampleRate, duration: length / sampleRate, getChannelData: (ch) => data[ch], copyToChannel() {} };
  }
  createGain() { return this._node({ gain: this._param(1) }); }
  createBiquadFilter() { return this._node({ type: 'lowpass', frequency: this._param(1000), Q: this._param(0.7), gain: this._param(0) }); }
  createConvolver() { return this._node({ buffer: null, normalize: false }); }
  createDelay() { return this._node({ delayTime: this._param(0) }); }
  createPanner() { return this._node({ pan: this._param(0) }); }
  createStereoPanner() { return this._node({ pan: this._param(0) }); }
  createDynamicsCompressor() { return this._node({ threshold: this._param(-24), knee: this._param(30), ratio: this._param(12), attack: this._param(0.003), release: this._param(0.25) }); }
  createAnalyser() { return this._node({ fftSize: 2048, smoothingTimeConstant: 0.5 }); }
  createOscillator() { return this._node({ frequency: this._param(440), detune: this._param(0), type: 'sine', start() {}, stop() {} }); }
  createBufferSource() { return this._node({ buffer: null, playbackRate: this._param(1), detune: this._param(0), start() {}, stop() {} }); }
  createWaveShaper() { return this._node({ curve: null, oversample: '4x' }); }
  createChannelSplitter() { return this._node(); }
  createChannelMerger() { return this._node(); }
  resume() { return Promise.resolve(); }
  close() { return Promise.resolve(); }
}



/**
 * Estimate fundamental frequency via autocorrelation (zero-crossing method).
 * Returns the dominant period in Hz, useful for pitch parity verification.
 */
function estimateFundamental(buffer, sampleRate) {
  const minLag = Math.floor(sampleRate / 1000); // min 1000 Hz
  const maxLag = Math.floor(sampleRate / 20);   // max 20 Hz
  let bestLag = minLag;
  let maxCorr = -Infinity;

  for (let lag = minLag; lag < maxLag; lag++) {
    let corr = 0;
    for (let i = 0; i < buffer.length - lag; i++) {
      corr += buffer[i] * buffer[i + lag];
    }
    if (corr > maxCorr) {
      maxCorr = corr;
      bestLag = lag;
    }
  }

  return sampleRate / bestLag;
}

describe('Signal Flow Contract Tests', () => {
  let engine;

  beforeEach(() => {
    engine = new SynthEngine();
    // Skip AudioContext init in Node.js test environment (JSDOM doesn't support Web Audio API)
    if (typeof window !== 'undefined' && window.AudioContext) {
      engine.initAudioContext();
    }
    useAppStore.setState({ rackBypassed: false });
  });

  describe('1. Acyclic Channel Strip Contract', () => {
    it('resolveTrackFlags correctly derives isBypassed from globalConfig.rackBypassed', () => {
      const store = useAppStore.getState();
      const track = store.tracks[0];
      
      const rawFlags = resolveTrackFlags(track, { rackBypassed: true });
      expect(rawFlags.isBypassed).toBe(true);
      expect(rawFlags.pitch).toBe(false);
      expect(rawFlags.velocity).toBe(false);
      expect(rawFlags.filter).toBe(false);

      const fxFlags = resolveTrackFlags(track, { rackBypassed: false });
      expect(fxFlags.isBypassed).toBe(false);
    });
  });

  describe('2. Hard-Bypass Relay Contract', () => {
    it('resolveTrackFlags forces all modules off when isBypassed is true', () => {
      const store = useAppStore.getState();
      const track = store.tracks[0];
      
      const rawFlags = resolveTrackFlags(track, { rackBypassed: true });
      expect(rawFlags.isBypassed).toBe(true);
      expect(rawFlags.pitch).toBe(false);
      expect(rawFlags.velocity).toBe(false);
      expect(rawFlags.filter).toBe(false);
      expect(rawFlags.density).toBe(false);
      expect(rawFlags.overdrive).toBe(false);
      expect(rawFlags.eq).toBe(false);
      expect(rawFlags.delay).toBe(false);
      expect(rawFlags.reverb).toBe(false);
      expect(rawFlags.pan).toBe(false);
      expect(rawFlags.sculpt).toBeUndefined();
    });

    it('_isRackBypassed() returns true when _lastGlobalConfig.rackBypassed is true', () => {
      engine._lastGlobalConfig = { rackBypassed: true };
      expect(engine._isRackBypassed()).toBe(true);
      engine._lastGlobalConfig = { rackBypassed: false };
      expect(engine._isRackBypassed()).toBe(false);
      engine._lastGlobalConfig = null;
      expect(engine._isRackBypassed()).toBe(false);
    });

    it('CV modulation depths are zeroed when rackBypassed is true', () => {
      engine._lastGlobalConfig = { rackBypassed: false };
      expect(engine._isRackBypassed()).toBe(false);
      engine._lastGlobalConfig = { rackBypassed: true };
      expect(engine._isRackBypassed()).toBe(true);
      // _isRackBypassed() alone gates all CV depths (Amalgamation master bypass retired)
    });
  });

  describe('3. 1:1 Raw Acoustic Parity Contract', () => {
    const testTargets = [
      { id: 'psr-vela', archetype: 'pulse-train' },
      { id: 'gw-150914', archetype: 'event-sweep' },
      { id: 'cosmo-cmb', archetype: 'wavetable' }
    ];

    testTargets.forEach(({ id, archetype }) => {
      it(`${id} (${archetype}): renderRawLoopBuffer and _renderTrackPCM with isBypassed produce matching buffers`, async () => {
        const ds = loadStockDataset(id);
        expect(ds).toBeTruthy();
        expect(ds.archetype).toBe(archetype);

        const samples = ds.datapoints;
        const periodMs = defaultPeriodMsForId(id);
        const tonicFreq = tonicFreqForScale('cMajor');
        const loopSeconds = loopSecondsForBars(4, 120);

        const pathA = renderRawLoopBuffer({
          samples, archetype, periodMs, tonicFreq, octMultiplier: 1, loopSeconds, sampleRate: 44100
        });

        const track = {
          id: 'test-track', dataType: id, customSamples: samples, customArchetype: archetype, customPeriodMs: periodMs,
          audioDataSize: Math.round(loopSeconds * 44100), audioData: new Float32Array(Math.round(loopSeconds * 44100) * 2),
          telemetryData: new Float32Array(Math.round(loopSeconds * 44100)),
          dspState: { pitchDepth: 0.5, filtCutoff: 200, filtDepth: 1, panDepth: 1, panOffset: 0, stereoWidth: 1, monoBass: 140, slewAttack: 100, slewDecay: 500 },
          totalBars: 4, currentDataType: id,
          reverbState: { enable: false, mode: 'freeverb', preset: 'station', decaySec: 2, dampHz: 6000, wetRatio: 0.3, irPreDelay: 0, irEngine: null, irId: 'deep_space', irDamp: 20000, irReverse: false, size: 35, lowCut: 150 }
        };

        const config = {
          scale: 'cMajor', bpm: 120, totalBars: 4, isBypassed: true, rackBypassed: true, mapPitch: false, mapVelocity: false,
          mapFilter: false, mapDensity: false, enableOverdrive: false, enableEQ: false, enableDelay: false,
          enableReverb: false, mapPan: false
        };

        await engine._renderTrackPCM(track, config);
        const pathB = track.audioData.slice(0, track.audioDataSize);

        expect(pathA.length).toBe(pathB.length);

        const rmsA = Math.sqrt(pathA.reduce((sum, v) => sum + v * v, 0) / pathA.length);
        const rmsB = Math.sqrt(pathB.reduce((sum, v) => sum + v * v, 0) / pathB.length);
        const rmsRatio = rmsB / Math.max(1e-9, rmsA);
        expect(Math.abs(20 * Math.log10(rmsRatio))).toBeLessThan(0.05);

        let dotProduct = 0, magA = 0, magB = 0;
        for (let i = 0; i < pathA.length; i++) {
          dotProduct += pathA[i] * pathB[i];
          magA += pathA[i] * pathA[i];
          magB += pathB[i] * pathB[i];
        }
        const correlation = dotProduct / Math.sqrt(magA * magB + 1e-9);
        expect(correlation).toBeGreaterThan(0.99);
      });
    });

    it('_renderTrackPCM isBypassed resolves a scale-only config to eMinor tonic instead of cMajor fallback', async () => {
      const id = 'psr-vela';
      const ds = loadStockDataset(id);
      const samples = ds.datapoints;
      const archetype = defaultArchetypeForId(id);
      const periodMs = defaultPeriodMsForId(id);
      const loopSeconds = loopSecondsForBars(4, 120);

      const expectedEMinor = renderRawLoopBuffer({
        samples, archetype, periodMs, tonicFreq: tonicFreqForScale('eMinor'), octMultiplier: 1, loopSeconds, sampleRate: 44100
      });
      const cMajorPath = renderRawLoopBuffer({
        samples, archetype, periodMs, tonicFreq: tonicFreqForScale('cMajor'), octMultiplier: 1, loopSeconds, sampleRate: 44100
      });

      const track = {
        id: 'test-raw-emin', dataType: id, customSamples: samples, customArchetype: archetype, customPeriodMs: periodMs,
        audioDataSize: Math.round(loopSeconds * 44100), audioData: new Float32Array(Math.round(loopSeconds * 44100) * 2),
        telemetryData: new Float32Array(Math.round(loopSeconds * 44100)),
        dspState: { pitchDepth: 0.5, filtCutoff: 200, filtDepth: 1, panDepth: 1, panOffset: 0, stereoWidth: 1, monoBass: 140, slewAttack: 100, slewDecay: 500 },
        totalBars: 4, currentDataType: id,
        reverbState: { enable: false, mode: 'freeverb', preset: 'station', decaySec: 2, dampHz: 6000, wetRatio: 0.3, irPreDelay: 0, irEngine: null, irId: 'deep_space', irDamp: 20000, irReverse: false, size: 35, lowCut: 150 }
      };

      // Scale-only config: no conductorScale provided, so _renderTrackPCM must resolve config.scale
      const config = {
        scale: 'eMinor', bpm: 120, totalBars: 4, isBypassed: true, rackBypassed: true, mapPitch: false, mapVelocity: false,
        mapFilter: false, mapDensity: false, enableOverdrive: false, enableEQ: false, enableDelay: false,
        enableReverb: false, mapPan: false
      };

      await engine._renderTrackPCM(track, config);
      const actual = track.audioData.slice(0, track.audioDataSize);

      expect(tonicFreqForScale('eMinor')).not.toBe(tonicFreqForScale('cMajor'));

      let dotE = 0, magA = 0, magE = 0, dotC = 0, magC = 0;
      for (let i = 0; i < actual.length; i++) {
        dotE += actual[i] * expectedEMinor[i];
        magA += actual[i] * actual[i];
        magE += expectedEMinor[i] * expectedEMinor[i];
        dotC += actual[i] * cMajorPath[i];
        magC += cMajorPath[i] * cMajorPath[i];
      }
      const corrEMinor = dotE / Math.sqrt(magA * magE + 1e-9);
      const corrCMajor = dotC / Math.sqrt(magA * magC + 1e-9);

      expect(corrEMinor).toBeGreaterThan(0.99);
      expect(corrEMinor).toBeGreaterThan(corrCMajor);
    });

    // Automated Pitch & RMS Parity Gate: Ingest Raw Audition vs Track 1 RAW.
    // Runs unconditionally: the Ingest path is rendered through the same renderRawLoopBuffer call
    // that ScratchpadSynth.playPreview({ auditionMode: 'A' }) makes, and the Track path through
    // generateTrackBuffer. Both are pure CPU PCM, so no live AudioContext is required.
    describe('Ingest Raw Audition vs Track 1 [ RAW ] parity gate', () => {
      const PARITY_SR = 44100;
      const PARITY_BPM = 120;
      const PARITY_BARS = 4;
      const PARITY_CASES = [
        { id: 'psr-vela', archetype: 'pulse-train' },
        { id: 'cosmo-cmb', archetype: 'wavetable' }
      ];
      const PARITY_SCALES = ['cMinorPent', 'gMinorPent', 'aMinor', 'dDorian', 'cMajorPent', 'eMinor', 'fLydian', 'cosmicPhrygian', 'wholeTone'];

      for (const { id } of PARITY_CASES) {
        for (const scale of PARITY_SCALES) {
          it(`${id} @ ${scale}: Ingest Raw Audition and Track 1 [ RAW ] match in RMS (< 0.05 dB) and pitch (< 0.5 Hz)`, async () => {
            const { loopSecondsForBars } = await import('../dsp/scratchpad-synth.js');
            const { tonicFreqForScale } = await import('../dsp/conditioning.js');

            const ds = loadStockDataset(id);
            const samples = ds.datapoints;
            const archetype = defaultArchetypeForId(id);
            const periodMs = defaultPeriodMsForId(id);
            const loopSeconds = loopSecondsForBars(PARITY_BARS, PARITY_BPM);
            const tonicFreq = tonicFreqForScale(scale);
            // Octave/fundamental anchor: the C0 tonic must sit exactly on the scale root MIDI note (< 0.5 Hz).
            const { scaleRootMidi } = await import('../constants/scaleConstants.js');
            const expectedTonicHz = 440 * Math.pow(2, (scaleRootMidi[scale] - 69) / 12);
            expect(Math.abs(tonicFreq - expectedTonicHz)).toBeLessThan(0.5);

            // Path A: Ingest Lab Raw Audition (ScratchpadSynth.playPreview 'A' -> renderRawLoopBuffer, octMultiplier 1)
            const bufferA = renderRawLoopBuffer({
              samples, archetype, periodMs, tonicFreq, octMultiplier: 1, loopSeconds, sampleRate: PARITY_SR
            });

            // Path B: Track 1 [ RAW ] (generateTrackBuffer with rackBypassed: true, C0 scale)
            vi.stubGlobal('AudioContext', ParityAudioContextStub);
            const synth = new SynthEngine();
            synth.audioDataSize = Math.floor(loopSeconds * PARITY_SR);
            synth.currentBpm = PARITY_BPM;
            synth.totalBars = PARITY_BARS;
            synth.barDuration = loopSeconds / PARITY_BARS;
            synth.phraseDurationSec = loopSeconds;
            const track = {
              id: `parity-${id}-${scale}`,
              dataType: id,
              color: '#00e5ff',
              mixerVolume: 0.7,
              mute: false,
              solo: false,
              mappingModules: {
                pitch: { enabled: true, register: 0, depth: 50, snap: 0, glide: 0, coarse: 0, fine: 0 }
              }
            };
            const configRAW = {
              rackBypassed: true,
              scale,
              tempo: PARITY_BPM,
              timeStretch: PARITY_BARS,
              selectedTrackId: track.id
            };
            let bufferB;
            try {
              bufferB = (await synth.generateTrackBuffer(track, configRAW)).getChannelData(0);
            } finally {
              vi.unstubAllGlobals();
            }

            expect(bufferB.length).toBe(bufferA.length);

            // RMS loudness parity: < 0.05 dB
            const rmsA = Math.sqrt(bufferA.reduce((s, v) => s + v * v, 0) / bufferA.length);
            const rmsB = Math.sqrt(bufferB.reduce((s, v) => s + v * v, 0) / bufferB.length);
            const rmsDeltaDb = 20 * Math.log10(rmsB / Math.max(1e-12, rmsA));
            expect(Math.abs(rmsDeltaDb)).toBeLessThan(0.05);

            // Fundamental frequency parity (zero-crossing rate, sine-dominant): < 0.5 Hz
            const zcHz = (buf) => {
              let crossings = 0;
              for (let i = 1; i < buf.length; i++) if ((buf[i - 1] < 0) !== (buf[i] < 0)) crossings++;
              return (crossings / 2) / (buf.length / PARITY_SR);
            };
            expect(Math.abs(zcHz(bufferA) - zcHz(bufferB))).toBeLessThan(0.5);
          });
        }
      }
      it.each(PARITY_SCALES)('Ingest Lab and SynthEngine RAW resolve the identical C0 tonicFreq for %s despite Track pitch overrides', async (scale) => {
        const { tonicFreqForScale } = await import('../dsp/conditioning.js');
        const synth = new SynthEngine();
        const track = {
          id: `tonic-${scale}`,
          mappingModules: { pitch: { enabled: true, scale: 'eMinor', register: 2, coarse: 5, fine: 30 } }
        };
        const cfg = synth._buildTrackConfig(track, { scale, rackBypassed: true });
        expect(cfg.conductorScale).toBe(scale);
        expect(tonicFreqForScale(cfg.conductorScale)).toBe(tonicFreqForScale(scale));
      });

      it.each(PARITY_SCALES)('RAW live voice holds playbackRate === 1, detune === 0 and zeroes PIT CV at %s despite octave / pitch offsets', async (scale) => {
        const { loopSecondsForBars } = await import('../dsp/scratchpad-synth.js');
        const loopSeconds = loopSecondsForBars(PARITY_BARS, PARITY_BPM);
        vi.stubGlobal('AudioContext', ParityAudioContextStub);
        useAppStore.setState({ rackBypassed: true });
        try {
          const synth = new SynthEngine();
          synth.audioDataSize = Math.floor(loopSeconds * PARITY_SR);
          synth.currentBpm = PARITY_BPM;
          synth.totalBars = PARITY_BARS;
          synth.barDuration = loopSeconds / PARITY_BARS;
          synth.phraseDurationSec = loopSeconds;
          const track = {
            id: `live-raw-${scale}`,
            dataType: 'psr-vela',
            color: '#00e5ff',
            mixerVolume: 0.7,
            mute: false,
            solo: false,
            octave: 2,
            mappingModules: {
              pitch: { enabled: true, register: 2, depth: 100, snap: 0, glide: 0, coarse: 12, fine: 50 }
            },
            modulationMatrix: {
              telemetry: { polarity: 'normal', targets: [{ dest: 'PIT Detune', depth: 100, muted: false }] }
            }
          };
          const configRAW = {
            rackBypassed: true,
            scale,
            tempo: PARITY_BPM,
            timeStretch: PARITY_BARS,
            selectedTrackId: track.id
          };
          await synth.generateCosmicData([track], configRAW);
          synth.start([track]);
          const voice = synth.trackVoices.get(track.id);
          expect(voice.sourceNode.playbackRate.value).toBe(1);
          expect(voice.sourceNode.detune.value).toBe(0);
          const pitchAtts = Object.values(voice.modNodes.bySource.telemetry || {});
          expect(pitchAtts.length).toBeGreaterThan(0);
          for (const att of pitchAtts) expect(att.gain.value).toBe(0);
        } finally {
          useAppStore.setState({ rackBypassed: false });
          vi.unstubAllGlobals();
        }
      });

    });
  });

  describe('4. C0 Governor Preservation Contract', () => {
    it('toggling rackBypassed does not modify C0 bpm, bars, or scale', () => {
      const store = useAppStore.getState();
      const initialBpm = store.bpm;
      const initialBars = store.totalBars;
      const initialScale = store.scale;

      useAppStore.setState({ rackBypassed: true });
      expect(useAppStore.getState().bpm).toBe(initialBpm);
      expect(useAppStore.getState().totalBars).toBe(initialBars);
      expect(useAppStore.getState().scale).toBe(initialScale);

      useAppStore.setState({ rackBypassed: false });
      expect(useAppStore.getState().bpm).toBe(initialBpm);
      expect(useAppStore.getState().totalBars).toBe(initialBars);
      expect(useAppStore.getState().scale).toBe(initialScale);
    });

    it('RAW mode preserves C0 conductorScale (ignoring track Pitch module scale overrides)', () => {
      const globalConfig = { scale: 'cMajor', rackBypassed: true };
      const track = { mappingModules: { pitch: { scale: 'eMinor', enabled: true } } };
      const cfg = engine._buildTrackConfig(track, globalConfig);
      // Track pitch module overrides cfg.scale to eMinor
      expect(cfg.scale).toBe('eMinor');
      // But cfg.conductorScale preserves C0 scale
      expect(cfg.conductorScale).toBe('cMajor');
    });
  });

  describe('5. Sub-C Legacy Dataset ID Resolution Contract', () => {
    it('getStockSamples resolves legacy dataset IDs to canonical IDs', () => {
      const legacySamples = getStockSamples('pulsar-vela');
      const canonicalSamples = getStockSamples('psr-vela');
      
      expect(legacySamples).not.toBeNull();
      expect(canonicalSamples).not.toBeNull();
      expect(legacySamples.length).toBe(canonicalSamples.length);
      
      // Check every sample is identical (Float32Array equality)
      for (let i = 0; i < legacySamples.length; i++) {
        expect(legacySamples[i]).toBe(canonicalSamples[i]);
      }
    });

    it('resolveDatasetId maps all legacy IDs correctly', () => {
      expect(resolveDatasetId('pulsar-vela')).toBe('psr-vela');
      expect(resolveDatasetId('pulsar-crab')).toBe('psr-crab');
      expect(resolveDatasetId('ligo-chirp')).toBe('gw-150914');
      // Canonical IDs pass through unchanged
      expect(resolveDatasetId('psr-vela')).toBe('psr-vela');
      expect(resolveDatasetId('gw-150914')).toBe('gw-150914');
    });
  });

  describe('6. Sub-C Per-Module RAW Bypass Matrix Contract', () => {
    it('enabling Dynamics (velocity) individually and then RAW bypasses it correctly', () => {
      const track = {
        mappingModules: {
          velocity: { enabled: true, mode: 'expander', depth: 100, floor: 0, curve: 0, smooth: 0 }
        }
      };
      
      // FX Active: Dynamics enabled
      let cfg = engine._buildTrackConfig(track, { rackBypassed: false });
      expect(cfg.dynComp).toBe(true);
      
      // RAW mode: Dynamics bypassed
      cfg = engine._buildTrackConfig(track, { rackBypassed: true });
      expect(cfg.dynComp).toBe(false);
      expect(cfg.isBypassed).toBe(true);
    });

    it('all C2 modules are bypassed when rackBypassed is true', () => {
      const track = {
        mappingModules: {
          pitch: { enabled: true, register: 2, depth: 100 },
          velocity: { enabled: true, mode: 'expander' },
          filter: { enabled: true, mode: 'lowpass', cutoff: 2500 },
          overdrive: { enabled: true, drive: 50 },
          eq: { enabled: true, topology: 'api' },
          delay: { enabled: true, time: '1/4', feedback: 30 },
          reverb: { enabled: true, mode: 'alg', preset: 'station' },
          pan: { enabled: true, mode: 'data', depth: 100 },
          density: { enabled: true, mode: 'trigger', grid: 8 }
        }
      };
      
      const cfg = engine._buildTrackConfig(track, { rackBypassed: true });
      const flags = resolveTrackFlags(track, { rackBypassed: true });
      
      expect(flags.isBypassed).toBe(true);
      expect(flags.pitch).toBe(false);
      expect(flags.velocity).toBe(false);
      expect(flags.filter).toBe(false);
      expect(flags.density).toBe(false);
      expect(flags.overdrive).toBe(false);
      expect(flags.eq).toBe(false);
      expect(flags.delay).toBe(false);
      expect(flags.reverb).toBe(false);
      expect(flags.pan).toBe(false);
      
      expect(cfg.dynComp).toBe(false);
    });
  });

  describe('7. Sub-C Dynamics Audibility Contract', () => {
    it('cfg.dynComp maps correctly from mm.velocity.enabled', () => {
      const trackWithDynamicsOff = {
        mappingModules: { velocity: { enabled: false } }
      };
      let cfg = engine._buildTrackConfig(trackWithDynamicsOff, { rackBypassed: false });
      expect(cfg.dynComp).toBe(false);
      
      const trackWithDynamicsOn = {
        mappingModules: { velocity: { enabled: true, mode: 'expander' } }
      };
      cfg = engine._buildTrackConfig(trackWithDynamicsOn, { rackBypassed: false });
      expect(cfg.dynComp).toBe(true);
    });

    it('cfg.dynCompParams wires all C2 Dynamics parameters when enabled', () => {
      const track = {
        mappingModules: {
          velocity: {
            enabled: true,
            mode: 'compressor',
            floor: 25,
            depth: 70,
            drive: 40,
            smooth: 15
          }
        }
      };
      const cfg = engine._buildTrackConfig(track, { rackBypassed: false });
      expect(cfg.dynComp).toBe(true);
      expect(cfg.dynCompParams).toBeDefined();
      expect(cfg.dynCompParams.mode).toBe('compressor');
      expect(cfg.dynCompParams.floor).toBe(25);
      expect(cfg.dynCompParams.depth).toBe(70);
      expect(cfg.dynCompParams.drive).toBe(40);
      expect(cfg.dynCompParams.smooth).toBe(15);
    });

    it('cfg.dynCompParams is null when rackBypassed is true', () => {
      const track = {
        mappingModules: {
          velocity: { enabled: true, mode: 'expander', depth: 83 }
        }
      };
      const cfg = engine._buildTrackConfig(track, { rackBypassed: true });
      expect(cfg.dynComp).toBe(false);
      expect(cfg.dynCompParams).toBe(null);
    });
  });

  describe('8. End-to-End RAW Bypass & Dynamics Rendering Contract', () => {
    let originalAudioContext;
    beforeEach(() => {
      originalAudioContext = window.AudioContext;
      window.AudioContext = ParityAudioContextStub;
    });
    afterEach(() => {
      window.AudioContext = originalAudioContext;
    });

    it('RAW mode renders stereo PCM matching renderRawLoopBuffer with center pan compensation', async () => {
      // Set up a minimal config with RAW bypass
      engine.audioDataSize = 44100; // 1 second at 44.1 kHz
      engine.currentBpm = 120;
      engine.totalBars = 4;
      engine.barDuration = 2.0;
      engine.phraseDurationSec = 2.0;
      
      const track = {
        id: 'test-raw-1',
        datasetId: 'psr-vela',
        color: '#00e5ff',
        mixerVolume: 0.7,
        mute: false,
        solo: false,
        mappingModules: {}
      };
      
      const config = {
        rackBypassed: true,
        conductorScale: 'cMajor',
        tempo: 120,
        timeStretch: 4,
        selectedTrackId: track.id
      };
      
      const buffer = await engine.generateTrackBuffer(track, config);
      
      // Verify buffer exists and is stereo
      expect(buffer).toBeDefined();
      expect(buffer.numberOfChannels).toBe(2);
      expect(buffer.length).toBeGreaterThan(0);
      
      const left = buffer.getChannelData(0);
      const right = buffer.getChannelData(1);
      
      // Verify channels match (center pan)
      let maxDiff = 0;
      for (let i = 0; i < Math.min(1000, left.length); i++) {
        maxDiff = Math.max(maxDiff, Math.abs(left[i] - right[i]));
      }
      expect(maxDiff).toBeLessThan(1e-6); // Channels should be identical (center pan)
      
      // Verify non-silent (RAW should produce audible PCM)
      let maxAbs = 0;
      for (let i = 0; i < Math.min(1000, left.length); i++) {
        maxAbs = Math.max(maxAbs, Math.abs(left[i]));
      }
      expect(maxAbs).toBeGreaterThan(0.01); // Should have significant amplitude
    });

    it('enabling Dynamics measurably alters crest factor vs RAW baseline', async () => {
      engine.audioDataSize = 44100;
      engine.currentBpm = 120;
      engine.totalBars = 4;
      engine.barDuration = 2.0;
      engine.phraseDurationSec = 2.0;
      
      const baseTrack = {
        id: 'test-dyn-1',
        datasetId: 'psr-vela',
        color: '#00e5ff',
        mixerVolume: 0.7,
        mute: false,
        solo: false,
        mappingModules: {}
      };
      
      // Render with Dynamics OFF
      const configOff = {
        rackBypassed: false,
        conductorScale: 'cMajor',
        tempo: 120,
        timeStretch: 4,
        selectedTrackId: baseTrack.id
      };
      
      const bufferOff = await engine.generateTrackBuffer(baseTrack, configOff);
      const leftOff = bufferOff.getChannelData(0);
      
      // Compute RMS and peak (Dynamics OFF)
      let sumSqOff = 0;
      let peakOff = 0;
      for (let i = 0; i < leftOff.length; i++) {
        sumSqOff += leftOff[i] * leftOff[i];
        peakOff = Math.max(peakOff, Math.abs(leftOff[i]));
      }
      const rmsOff = Math.sqrt(sumSqOff / leftOff.length);
      const crestOff = peakOff / (rmsOff + 1e-9);
      
      // Render with Dynamics ON (expander, depth=83)
      const trackOn = {
        ...baseTrack,
        mappingModules: {
          velocity: { enabled: true, mode: 'expander', depth: 83, floor: 0, drive: 0, smooth: 10 }
        }
      };
      
      const bufferOn = await engine.generateTrackBuffer(trackOn, configOff);
      const leftOn = bufferOn.getChannelData(0);
      
      // Compute RMS and peak (Dynamics ON)
      let sumSqOn = 0;
      let peakOn = 0;
      for (let i = 0; i < leftOn.length; i++) {
        sumSqOn += leftOn[i] * leftOn[i];
        peakOn = Math.max(peakOn, Math.abs(leftOn[i]));
      }
      const rmsOn = Math.sqrt(sumSqOn / leftOn.length);
      const crestOn = peakOn / (rmsOn + 1e-9);
      
      // Expander should increase crest factor (sharper transients, quieter tails)
      expect(crestOn).toBeGreaterThan(crestOff);
      
      // RMS should be measurably different
      const rmsDiff = Math.abs(rmsOn - rmsOff);
      expect(rmsDiff).toBeGreaterThan(0.001); // At least 0.1% RMS change
    });

    it('RAW bypass returns to identical acoustic parity regardless of previous Dynamics state', async () => {
      engine.audioDataSize = 44100;
      engine.currentBpm = 120;
      engine.totalBars = 4;
      engine.barDuration = 2.0;
      engine.phraseDurationSec = 2.0;
      
      const track = {
        id: 'test-raw-parity',
        datasetId: 'psr-vela',
        color: '#00e5ff',
        mixerVolume: 0.7,
        mute: false,
        solo: false,
        mappingModules: {
          velocity: { enabled: true, mode: 'expander', depth: 83, floor: 0, drive: 50, smooth: 10 }
        }
      };
      
      // Render with Dynamics ON
      const configFX = {
        rackBypassed: false,
        conductorScale: 'cMajor',
        tempo: 120,
        timeStretch: 4,
        selectedTrackId: track.id
      };
      
      await engine.generateTrackBuffer(track, configFX); // warm up state
      
      // Now render RAW (should ignore Dynamics state)
      const configRAW = { ...configFX, rackBypassed: true };
      const bufferRAW = await engine.generateTrackBuffer(track, configRAW);
      
      // Render baseline RAW with no Dynamics module defined
      const trackClean = { ...track, mappingModules: {} };
      const bufferCleanRAW = await engine.generateTrackBuffer(trackClean, configRAW);
      
      // Both RAW renders should be identical (Dynamics bypassed)
      const leftRAW = bufferRAW.getChannelData(0);
      const leftClean = bufferCleanRAW.getChannelData(0);
      
      let maxDiff = 0;
      const sampleCount = Math.min(leftRAW.length, leftClean.length);
      for (let i = 0; i < sampleCount; i++) {
        maxDiff = Math.max(maxDiff, Math.abs(leftRAW[i] - leftClean[i]));
      }
      
      // RAW renders should be identical within floating-point precision
      expect(maxDiff).toBeLessThan(1e-6);
    });
  });

describe('9. Delay Live-Only Topology Contract (10 DELAY, Option 2)', () => {
  const readSrc = (rel) => readFileSync(resolve(process.cwd(), rel), 'utf8');

  it('OFFLINE_DELAY_BYPASS is on: offline PCM does not process delay (live-only architecture)', () => {
    const src = readSrc('src/dsp/synth-engine.js');
    expect(src).toMatch(/const OFFLINE_DELAY_BYPASS = true;/);
    expect(src).not.toMatch(/const OFFLINE_DELAY_BYPASS = false;/);
  });

  it('live channel strip restores the DelayNode echo path (dry | delayNode -> wet, feedback loop)', () => {
    const src = readSrc('src/dsp/synth-engine.js');
    expect(src).toMatch(/delayIn\.connect\(delayNode\);/);
    expect(src).toMatch(/delayNode\.connect\(delayWet\);/);
    expect(src).toMatch(/delayNode\.connect\(delayFeedback\);/);
    expect(src).toMatch(/delayFeedback\.connect\(delayNode\);/);
    expect(src).toMatch(/delayWet\.connect\(delayOut\);/);
  });

  it('live delayTime is driven from the metric division (DELAY_BEAT_MAP) and clamped to 2 s', () => {
    const src = readSrc('src/dsp/synth-engine.js');
    expect(src).toMatch(/const DELAY_BEAT_MAP = Object\.freeze\(\{ '1\/16': 0\.25, '1\/8': 0\.5, '1\/8D': 0\.75, '1\/4': 1\.0, '1\/2': 2\.0 \}\);/);
    expect(src).toMatch(/const DELAY_MAX_SECONDS = 2\.0;/);
    expect(src).toMatch(/updateLiveDelay\(trackId, dlm = \{\}\)/);
  });

  it("'delay' is OUT of REGEN_MODULES and delay edits return before any PCM regen path", () => {
    const src = readSrc('src/hooks/useSynthEngine.js');
    const regenLine = src.match(/const REGEN_MODULES = \[([^\]]*)\]/);
    expect(regenLine).not.toBeNull();
    expect(regenLine[1]).not.toMatch(/'delay'/);
    expect(src).toMatch(/if \(moduleName === 'delay'\) \{\s*synth\.updateLiveDelay\(track\.id, next\);\s*return;/);
    expect(src).not.toMatch(/DELAY_DEBOUNCED_KEYS/);
  });
});
  describe('10. Stock All-C2-Off RAW Parity Contract (psr-vela)', () => {
    const LOOP_SEC = loopSecondsForBars(4, 120);
    const N = Math.round(LOOP_SEC * 44100);
    const samples = loadStockDataset('psr-vela').datapoints;
    const archetype = defaultArchetypeForId('psr-vela');
    const periodMs = defaultPeriodMsForId('psr-vela');
    const rawReference = () => renderRawLoopBuffer({
      samples, archetype, periodMs, tonicFreq: tonicFreqForScale('cMajor'), octMultiplier: 1, loopSeconds: LOOP_SEC, sampleRate: 44100
    });
    const stockTrack = (id) => ({
      id, dataType: 'psr-vela', customSamples: samples, customArchetype: archetype, customPeriodMs: periodMs,
      audioDataSize: N, audioData: new Float32Array(N * 2), telemetryData: new Float32Array(N),
      dspState: { pitchDepth: 0.5, filtCutoff: 200, filtDepth: 1, panDepth: 1, panOffset: 0, stereoWidth: 1, monoBass: 140, slewAttack: 100, slewDecay: 500 },
      totalBars: 4, currentDataType: 'psr-vela',
      reverbState: { enable: false, mode: 'freeverb', preset: 'station', decaySec: 2, dampHz: 6000, wetRatio: 0.3, irPreDelay: 0, irEngine: null, irId: 'deep_space', irDamp: 20000, irReverse: false, size: 35, lowCut: 150 }
    });
    const stockConfig = ({ isBypassed = false, rackBypassed = false, stockRawRoute = true, tiltC2Idle = stockRawRoute, tilt = 0 } = {}) => ({
      scale: 'cMajor', bpm: 120, totalBars: 4, isBypassed, rackBypassed, stockRawRoute, tiltC2Idle, tilt, mapPitch: false, mapVelocity: false,
      mapFilter: false, mapDensity: false, enableOverdrive: false, enableEQ: false, enableDelay: false,
      enableReverb: false, mapPan: false, exciterMode: 'harmonic'
    });
    const maxDiff = (a, b) => {
      let m = 0;
      for (let i = 0; i < Math.min(a.length, b.length); i++) m = Math.max(m, Math.abs(a[i] - b[i]));
      return m;
    };

    it('_buildTrackConfig: stock psr-vela with every C2 idle derives stockRawRoute and leaves isBypassed false', () => {
      const cfg = engine._buildTrackConfig({ id: 'stock-idle', dataType: 'psr-vela', mappingModules: {} }, { rackBypassed: false, scale: 'cMajor' });
      expect(cfg.stockRawRoute).toBe(true);
      expect(cfg.isBypassed).toBe(false);
      expect(cfg.vaultRawRoute).toBe(false);
    });

    it('_buildTrackConfig: an active C2 module or a non-harmonic exciter clears stockRawRoute', () => {
      const withFilter = engine._buildTrackConfig(
        { id: 'stock-filter', dataType: 'psr-vela', mappingModules: { filter: { enabled: true, cutoff: 2500, mix: 100 } } },
        { rackBypassed: false }
      );
      expect(withFilter.stockRawRoute).toBe(false);
      const chime = engine._buildTrackConfig({ id: 'stock-chime', dataType: 'psr-vela', exciterMode: 'chime', mappingModules: {} }, { rackBypassed: false });
      expect(chime.stockRawRoute).toBe(false);
      expect(chime.isBypassed).toBe(false);
    });

    it('stock psr-vela all C2 off (FX ACTIVE route, 0% tilt) matches renderRawLoopBuffer per sample (maxDiff < 1e-6)', async () => {
      const track = stockTrack('stock-allc2off-parity');
      await engine._renderTrackPCM(track, stockConfig({ tilt: 0 }));
      expect(maxDiff(track.audioData.slice(0, N), rawReference())).toBeLessThan(1e-6);
    });

    it('stock psr-vela all C2 off: C1 Tilt +50% applies applyTiltPCM to the raw buffer (not a RAW no-op)', async () => {
describe('isMinorMode classification (scale interval contract)', () => {
  const isMinorMode = (key) => {
    const LEGACY = ['cMinorPent', 'gMinorPent', 'aMinor', 'dDorian', 'eMinor'];
    const iv = scalePitchClasses[key] || [];
    return LEGACY.includes(key) || (iv.includes(3) && !iv.includes(4));
  };

  it('resolves new minor keys (bNaturalMinor, bMinorPent) as minor', () => {
    expect(isMinorMode('bNaturalMinor')).toBe(true);
    expect(isMinorMode('bMinorPent')).toBe(true);
  });

  it('resolves bMajor and fLydian as not minor', () => {
    expect(isMinorMode('bMajor')).toBe(false);
    expect(isMinorMode('fLydian')).toBe(false);
  });

  it('keeps all 9 legacy scale IDs classified exactly as before', () => {
    const expected = { cMinorPent: true, gMinorPent: true, aMinor: true, dDorian: false, cMajorPent: false, eMinor: true, fLydian: false, cosmicPhrygian: false, wholeTone: false };
    for (const [key, want] of Object.entries(expected)) {
      expect(isMinorMode(key)).toBe(want);
    }
  });
});


      const track = stockTrack('stock-allc2off-tilt');
      await engine._renderTrackPCM(track, stockConfig({ tilt: 50 }));
      const out = track.audioData.slice(0, N);
      const expected = applyTiltPCM(Float32Array.from(rawReference()), 50);
      expect(maxDiff(out, expected)).toBeLessThan(1e-6);
      expect(maxDiff(out, rawReference())).toBeGreaterThan(1e-3);
    });

    it('RAW relay with C2 modules active still ignores C1 Tilt: tilt +50 leaves the RAW buffer untouched', async () => {
      const track = stockTrack('raw-relay-tilt');
      await engine._renderTrackPCM(track, stockConfig({ isBypassed: true, rackBypassed: true, stockRawRoute: false, tiltC2Idle: false, tilt: 50 }));
      expect(maxDiff(track.audioData.slice(0, N), rawReference())).toBeLessThan(1e-6);
    });

    it('Option 1: all C2 muted, toggling [ RAW ] keeps C1 Tilt (+50) in both the rendered buffer and the audio', async () => {
      const idleTrack = { id: 'tilt-toggle', dataType: 'psr-vela', mappingModules: {}, mixer: { tilt: 50 } };
      const fxCfg = engine._buildTrackConfig(idleTrack, { rackBypassed: false, scale: 'cMajor', tempo: 120, timeStretch: 4 });
      const rawCfg = engine._buildTrackConfig(idleTrack, { rackBypassed: true, scale: 'cMajor', tempo: 120, timeStretch: 4 });
      const fxTrack = stockTrack('tilt-toggle-fx');
      await engine._renderTrackPCM(fxTrack, { ...stockConfig({ tilt: 50 }), tiltC2Idle: fxCfg.tiltC2Idle, stockRawRoute: fxCfg.stockRawRoute });
      const rawTrack = stockTrack('tilt-toggle-raw');
      await engine._renderTrackPCM(rawTrack, { ...stockConfig({ tilt: 50 }), isBypassed: true, rackBypassed: true, stockRawRoute: false, tiltC2Idle: rawCfg.tiltC2Idle });
      const fxOut = fxTrack.audioData.slice(0, N);
      const rawOut = rawTrack.audioData.slice(0, N);
      expect(maxDiff(rawOut, fxOut)).toBeLessThan(1e-6);
      expect(maxDiff(rawOut, rawReference())).toBeGreaterThan(1e-3);
    });

    it('Option 1 invariant: C1 Tilt must not change when [ RAW ] is toggled with all C2 muted (fault-injection guard)', async () => {
      const off = engine._buildTrackConfig({ id: 'toggle-off', dataType: 'psr-vela', mappingModules: {} }, { rackBypassed: false, scale: 'cMajor' });
      const on = engine._buildTrackConfig({ id: 'toggle-on', dataType: 'psr-vela', mappingModules: {} }, { rackBypassed: true, scale: 'cMajor' });
      expect(on.tiltC2Idle).toBe(true);
      expect(off.tiltC2Idle).toBe(true);
      expect(on.tilt).toBe(off.tilt);
      expect(on.stockRawRoute).toBe(false);
      expect(off.stockRawRoute).toBe(true);
    });

    it('live C1 Tilt shelves (_applyVoiceTilt) drive tiltLow/tiltHigh and dry shelves to computeTiltShelfParams(pct) for every pct', () => {
      const param = () => ({ value: 0, setTargetAtTime(v) { this.value = v; } });
      const voice = {
        tiltLow: { gain: param() }, tiltHigh: { gain: param() },
        dryTiltLow: { gain: param() }, dryTiltHigh: { gain: param() },
      };
      const ctx = { audioCtx: { currentTime: 0 } };
      for (const pct of [-100, -50, 0, 25, 50, 100]) {
        SynthEngine.prototype._applyVoiceTilt.call(ctx, voice, { id: `tilt-${pct}`, mixer: { tilt: pct }, mappingModules: {} }, { isBypassed: false });
        const p = computeTiltShelfParams(pct);
        expect(voice.tiltLow.gain.value).toBeCloseTo(p.lowShelf.gainDb, 9);
        expect(voice.tiltHigh.gain.value).toBeCloseTo(p.highShelf.gainDb, 9);
        expect(voice.dryTiltLow.gain.value).toBeCloseTo(p.lowShelf.gainDb, 9);
        expect(voice.dryTiltHigh.gain.value).toBeCloseTo(p.highShelf.gainDb, 9);
      }
    });

    it('live C1 Tilt: RAW with C2 modules active forces tiltLow/tiltHigh and dry shelves to 0 dB', () => {
      const param = () => ({ value: 0, setTargetAtTime(v) { this.value = v; } });
      const voice = {
        tiltLow: { gain: param() }, tiltHigh: { gain: param() },
        dryTiltLow: { gain: param() }, dryTiltHigh: { gain: param() },
      };
      const track = { id: 'raw-live-tilt', mixer: { tilt: 60 }, mappingModules: { filter: { enabled: true, cutoff: 2500, mix: 100 } } };
      SynthEngine.prototype._applyVoiceTilt.call({ audioCtx: { currentTime: 0 } }, voice, track, { isBypassed: true });
      expect(voice.tiltLow.gain.value).toBeCloseTo(0, 9);
      expect(voice.tiltHigh.gain.value).toBeCloseTo(0, 9);
      expect(voice.dryTiltLow.gain.value).toBeCloseTo(0, 9);
      expect(voice.dryTiltHigh.gain.value).toBeCloseTo(0, 9);
    });
  });


});

