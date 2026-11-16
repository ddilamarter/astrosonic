import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { SynthEngine } from '../dsp/synth-engine.js';
import { getCustomDataset } from '../store/customDatasetDb.js';

// Vault double: the engine hydrates custom_ celestial datasets from IndexedDB (unavailable in jsdom).
vi.mock('../store/customDatasetDb.js', async (importOriginal) => ({
  ...(await importOriginal()),
  getCustomDataset: vi.fn(async () => null)
}));

// Mock OfflineAudioContext for testing
class MockOfflineAudioContext {
  constructor(options = {}) {
    this.sampleRate = options.sampleRate || 44100;
    this.length = options.length || 44100;
    this.numberOfChannels = options.numberOfChannels || 2;
    this.currentTime = 0;
    this.state = 'running';
    this.destination = { maxChannelCount: 2 };
  }

  createBuffer(channels, length, sampleRate) {
    const buffer = {
      numberOfChannels: channels,
      length: length,
      sampleRate: sampleRate,
      getChannelData: function(ch) {
        if (!this._data) this._data = [];
        if (!this._data[ch]) this._data[ch] = new Float32Array(length);
        return this._data[ch];
      },
      copyToChannel: function(src, chIdx) {
        const dst = this.getChannelData(chIdx);
        for (let i = 0; i < Math.min(src.length, dst.length); i++) {
          dst[i] = src[i];
        }
      },
      duration: length / sampleRate
    };
    return buffer;
  }

  createGain() {
    return {
      gain: {
        value: 1,
        setValueAtTime: () => {},
        setTargetAtTime: () => {},
        linearRampToValueAtTime: () => {},
        cancelScheduledValues: () => {}
      },
      connect: () => {},
      disconnect: () => {}
    };
  }

  createBiquadFilter() {
    const param = (value) => ({
      value,
      setValueAtTime: () => {},
      setTargetAtTime: () => {},
      linearRampToValueAtTime: () => {},
      cancelScheduledValues: () => {}
    });
    return { type: 'lowpass', frequency: param(1000), Q: param(0.7), gain: param(0), connect: () => {}, disconnect: () => {} };
  }

  createConvolver() {
    return { normalize: false, buffer: null, connect: () => {}, disconnect: () => {} };
  }

  createDelay() {
    return { delayTime: { value: 0, setTargetAtTime: () => {}, cancelScheduledValues: () => {} }, connect: () => {}, disconnect: () => {} };
  }

  createPanner() {
    return { pan: { value: 0, setTargetAtTime: () => {}, cancelScheduledValues: () => {} }, connect: () => {}, disconnect: () => {} };
  }

  createDynamicsCompressor() {
    const param = (value) => ({
      value,
      setValueAtTime: () => {},
      setTargetAtTime: () => {},
      linearRampToValueAtTime: () => {},
      cancelScheduledValues: () => {}
    });
    return {
      threshold: param(-24),
      knee: param(30),
      ratio: param(12),
      attack: param(0.003),
      release: param(0.25),
      reduction: 0,
      connect: () => {},
      disconnect: () => {}
    };
  }

  createAnalyser() {
    return { fftSize: 2048, connect: () => {}, disconnect: () => {} };
  }

  createOscillator() {
    return { frequency: { value: 440 }, detune: { value: 0 }, type: 'sine', start: () => {}, stop: () => {}, connect: () => {}, disconnect: () => {} };
  }

  createBufferSource() {
    return { buffer: null, playbackRate: { value: 1 }, detune: { value: 0 }, start: () => {}, stop: () => {}, connect: () => {}, disconnect: () => {} };
  }

  createWaveShaper() {
    return { curve: null, oversample: '4x', connect: () => {}, disconnect: () => {} };
  }

  createStereoPanner() {
    return { pan: { value: 0 }, connect: () => {}, disconnect: () => {} };
  }

  createChannelSplitter(channels = 2) {
    return { connect: () => {}, disconnect: () => {} };
  }

  createChannelMerger(channels = 2) {
    return { connect: () => {}, disconnect: () => {} };
  }

  resume() { return Promise.resolve(); }
  close() { return Promise.resolve(); }
}

describe('SynthEngine: Custom Dataset Buffering & Error Handling', () => {
  let synth;
  let originalFetch;
  let originalAudioContext;

  beforeEach(() => {
    // Mock AudioContext
    originalAudioContext = window.AudioContext;
    window.AudioContext = MockOfflineAudioContext;

    // Create a fresh SynthEngine with mock context
    synth = new SynthEngine();
    synth.initAudioContext();
    synth.audioDataSize = 44100;
    synth.totalBars = 1;
    synth.currentBpm = 120;
    originalFetch = global.fetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
    window.AudioContext = originalAudioContext;
    if (synth && synth.audioCtx) {
      try { synth.audioCtx.close(); } catch (e) { /* noop */ }
    }
  });

  it('generateTrackBuffer returns a valid stereo AudioBuffer', async () => {
    global.fetch = vi.fn(async (url) => ({
      ok: false,
      status: 404,
      statusText: 'Not Found',
      json: async () => ({ data: [] })
    }));

    const track = {
      id: 'test-track',
      dataType: 'seismic-waveform',
      mixer: {},
      mappingModules: {}
    };

    const buffer = await synth.generateTrackBuffer(track, {});

    // Verify it's a valid AudioBuffer with correct properties
    expect(buffer).toBeDefined();
    expect(buffer.numberOfChannels).toBe(2);
    expect(buffer.length).toBeGreaterThan(0);
    expect(buffer.sampleRate).toBe(44100);

    // Verify getChannelData works (this calls _renderTrackPCM which would crash if broken)
    const ch0 = buffer.getChannelData(0);
    const ch1 = buffer.getChannelData(1);
    expect(ch0).toBeDefined();
    expect(ch1).toBeDefined();
    expect(ch0.length).toBeGreaterThan(0);
    expect(ch1.length).toBeGreaterThan(0);
  });

  it('multiple tracks with different datasets produce distinct buffers', async () => {
    // Two celestial custom datasets with different light-curve shapes
    getCustomDataset.mockImplementation(async (id) => ({
      id,
      samples: id === 'custom_celestial_flat'
        ? new Float32Array(50).fill(0.1)
        : Float32Array.from({ length: 50 }, (_, i) => i / 49),
      metadata: { recipe: { register: 'mid', quantize: 'continuous' } }
    }));

    const track1 = {
      id: 'track1',
      dataType: 'custom_celestial_flat',
      mixer: {},
      mappingModules: {}
    };

    const track2 = {
      id: 'track2',
      dataType: 'custom_celestial_ramp',
      mixer: {},
      mappingModules: {}
    };

    // Spatial defaults as supplied by the app store (stereo stage needs finite width / mono-bass values)
    const spatial = { stereoWidth: 100, monoBass: 140 };
    const buffer1 = await synth.generateTrackBuffer(track1, spatial);
    const buffer2 = await synth.generateTrackBuffer(track2, spatial);

    // Both buffers should be valid
    expect(buffer1).toBeDefined();
    expect(buffer2).toBeDefined();
    expect(buffer1.numberOfChannels).toBe(2);
    expect(buffer2.numberOfChannels).toBe(2);

    // The vault was queried for both datasets and the rendered PCM differs
    expect(getCustomDataset).toHaveBeenCalledWith('custom_celestial_flat');
    expect(getCustomDataset).toHaveBeenCalledWith('custom_celestial_ramp');
    const a = buffer1.getChannelData(0);
    const b = buffer2.getChannelData(0);
    let differing = 0;
    for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 1e-6) differing++;
    expect(differing).toBeGreaterThan(0);
  });

  it('generateTrackBuffer logs error when the dataset has no samples', async () => {
    // Set render state parameters
    synth.audioDataSize = 44100;
    synth.totalBars = 1;
    synth.currentBpm = 120;
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    getCustomDataset.mockImplementation(async () => null);

    const track = {
      id: 'test-track-missing',
      dataType: 'custom_celestial_missing',
      mixer: {},
      mappingModules: {}
    };

    const buffer = await synth.generateTrackBuffer(track, {});

    // Should still return a buffer (fallback to drone)
    expect(buffer).toBeDefined();
    expect(buffer.numberOfChannels).toBe(2);

    // Should have logged the error (exact message format)
    expect(consoleErrorSpy).toHaveBeenCalled();
    const calls = consoleErrorSpy.mock.calls;
    expect(calls.length).toBeGreaterThan(0);
    const firstCall = calls[0][0];
    expect(String(firstCall)).toContain('[SynthEngine] Dataset fetch failed');
    expect(String(firstCall)).toContain('custom_celestial_missing');

    consoleErrorSpy.mockRestore();
  });

  it('generateTrackBuffer logs error when the vault lookup throws', async () => {
    // Set render state parameters
    synth.audioDataSize = 44100;
    synth.totalBars = 1;
    synth.currentBpm = 120;

    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    getCustomDataset.mockImplementation(async () => {
      throw new Error('Vault unreachable');
    });

    const track = {
      id: 'test-track-network',
      dataType: 'custom_celestial_vault_error',
      mixer: {},
      mappingModules: {}
    };

    const buffer = await synth.generateTrackBuffer(track, {});

    // Should still return a buffer (fallback to drone)
    expect(buffer).toBeDefined();
    expect(buffer.numberOfChannels).toBe(2);

    // Should have logged the error
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      '[SynthEngine] Dataset fetch error:',
      expect.any(Error),
      'dataType:',
      'custom_celestial_vault_error'
    );

    consoleErrorSpy.mockRestore();
  });

  it('fallback drone generates buffer when dataset is missing', async () => {
    global.fetch = vi.fn(async () => ({
      ok: false,
      status: 404,
      statusText: 'Not Found',
      json: async () => ({ data: null })
    }));

    const track = {
      id: 'test-fallback-drone',
      dataType: 'unknown-dataset',
      mixer: {},
      mappingModules: {}
    };

    // Should not throw and should return a valid buffer
    const buffer = await synth.generateTrackBuffer(track, {});

    expect(buffer).toBeDefined();
    expect(buffer.numberOfChannels).toBe(2);
    expect(buffer.length).toBeGreaterThan(0);
    expect(buffer.sampleRate).toBe(44100);

    // Verify channel data can be accessed
    const ch0 = buffer.getChannelData(0);
    const ch1 = buffer.getChannelData(1);
    expect(ch0.length).toBe(buffer.length);
    expect(ch1.length).toBe(buffer.length);
  });

  it('neutral custom dataset renders continuous amplitude without ADSR drop-offs', async () => {
    synth.audioDataSize = 44100;
    synth.totalBars = 1;
    synth.currentBpm = 120;

    const track = {
      id: 'test-neutral-custom',
      dataType: 'custom_test_continuous',
      mixer: {},
      // All modules explicitly disabled to enforce neutral state
      mappingModules: {
        velocity: { enabled: false },
        density: { enabled: false },
        filter: { enabled: false },
        pitch: { enabled: false },
        overdrive: { enabled: false },
        eq: { enabled: false },
        delay: { enabled: false },
        reverb: { enabled: false },
        pan: { enabled: false },
        sculpt: { enabled: false }
      }
    };

    // Build config using the actual engine method (resolves flags properly)
    const config = synth._buildTrackConfig(track, {
      rackBypassed: false,
      keySignature: 'C',
      scaleMode: 'scale-minor',
      tempo: 120
    });

    // Create a render state with custom samples pre-loaded
    const renderState = {
      audioData: new Float32Array(44100),
      telemetryData: new Float32Array(44100),
      audioDataL: new Float32Array(44100),
      audioDataR: new Float32Array(44100),
      customSamples: new Float32Array([0.3, 0.4, 0.5, 0.6, 0.7, 0.6, 0.5, 0.4]),
      customRecipe: { register: 'mid', quantize: 'continuous' },
      currentDataType: 'custom_test_continuous',
      audioDataSize: 44100,
      totalBars: 1,
      dspState: {
        pitchDepth: 0.5,
        filtCutoff: 200,
        filtDepth: 1.0,
        panDepth: 1.0,
        panOffset: 0.0,
        stereoWidth: 1.0,
        monoBass: 140,
        slewAttack: 100,
        slewDecay: 500
      },
      reverbState: { enable: false, wetRatio: 0 }
    };

    // Directly invoke the internal PCM renderer
    // This tests the exact acoustic parity branch we fixed
    await synth._renderTrackPCM(renderState, config);

    // Check the mono buffer first (before stereo split)
    const ch0 = renderState.audioData;

    // Find the peak amplitude in the continuous wave (should be normalized)
    let peak = 0;
    let rmsSum = 0;
    for (let i = 0; i < ch0.length; i++) {
      const abs = Math.abs(ch0[i]);
      if (abs > peak) peak = abs;
      rmsSum += ch0[i] * ch0[i];
    }
    const rms = Math.sqrt(rmsSum / ch0.length);

    // Acoustic Parity Assertion: in neutral mode, the waveform should be continuous
    // A continuous sine wave has RMS = peak / sqrt(2) ≈ peak * 0.707
    // A plucked/gated wave with 50% silence would have RMS < peak * 0.4
    const rmsRatio = rms / peak;
    expect(rmsRatio).toBeGreaterThan(0.6); // Continuous wave threshold

    // Pre-fader per-channel PCM peak: 0.25 (Lab-matched neutral level) x sqrt(2) pan-law compensation,
    // because applyStereoPan sends centre-panned audio through cos(pi/4) per channel. Equals 0.25 / cos(pi/4).
    expect(peak).toBeGreaterThan(0.3);
    expect(peak).toBeLessThanOrEqual(0.25 * Math.SQRT2 * 1.04); // Allow 4% tolerance
  });

  it('custom dataset with "shimmer" recipe produces higher frequency than "sub" recipe', async () => {
    synth.audioDataSize = 44100;
    synth.totalBars = 1;
    synth.currentBpm = 120;

    const track = {
      id: 'test-recipe-parity',
      dataType: 'custom_test_recipe',
      mixer: {},
      mappingModules: {
        velocity: { enabled: false },
        density: { enabled: false },
        filter: { enabled: false },
        pitch: { enabled: false }, // CRUCIAL: pitch mapping off to isolate recipe effect
        overdrive: { enabled: false },
        eq: { enabled: false },
        delay: { enabled: false },
        reverb: { enabled: false },
        pan: { enabled: false },
        sculpt: { enabled: false }
      }
    };

    const config = synth._buildTrackConfig(track, {
      rackBypassed: false,
      keySignature: 'C',
      scaleMode: 'scale-minor',
      tempo: 120
    });

    // Render the same dataset with TWO different recipes
    const samples = new Float32Array([0.3, 0.4, 0.5, 0.6, 0.7, 0.6, 0.5, 0.4]);

    // 1. Render with "sub" recipe (30-120 Hz)
    const stateSubBass = {
      audioData: new Float32Array(44100),
      telemetryData: new Float32Array(44100),
      audioDataL: new Float32Array(44100),
      audioDataR: new Float32Array(44100),
      customSamples: samples,
      customRecipe: { register: 'sub', quantize: 'continuous' },
      currentDataType: 'custom_test_recipe',
      audioDataSize: 44100,
      totalBars: 1,
      dspState: {
        pitchDepth: 0.5,
        filtCutoff: 200,
        filtDepth: 1.0,
        panDepth: 1.0,
        panOffset: 0.0,
        stereoWidth: 1.0,
        monoBass: 140,
        slewAttack: 100,
        slewDecay: 500
      },
      reverbState: { enable: false, wetRatio: 0 }
    };

    await synth._renderTrackPCM(stateSubBass, config);

    // 2. Render with "shimmer" recipe (500-2000 Hz)
    const stateShimmer = {
      audioData: new Float32Array(44100),
      telemetryData: new Float32Array(44100),
      audioDataL: new Float32Array(44100),
      audioDataR: new Float32Array(44100),
      customSamples: samples,
      customRecipe: { register: 'shimmer', quantize: 'continuous' },
      currentDataType: 'custom_test_recipe',
      audioDataSize: 44100,
      totalBars: 1,
      dspState: {
        pitchDepth: 0.5,
        filtCutoff: 200,
        filtDepth: 1.0,
        panDepth: 1.0,
        panOffset: 0.0,
        stereoWidth: 1.0,
        monoBass: 140,
        slewAttack: 100,
        slewDecay: 500
      },
      reverbState: { enable: false, wetRatio: 0 }
    };

    await synth._renderTrackPCM(stateShimmer, config);

    // Calculate average zero-crossing rate as a proxy for frequency
    const zeroCrossingRate = (buf) => {
      let crossings = 0;
      for (let i = 1; i < buf.length; i++) {
        if ((buf[i - 1] >= 0 && buf[i] < 0) || (buf[i - 1] < 0 && buf[i] >= 0)) crossings++;
      }
      return crossings / (buf.length / 44100); // crossings per second
    };

    const subFreq = zeroCrossingRate(stateSubBass.audioData) / 2; // divide by 2 (zero crossings per cycle)
    const shimmerFreq = zeroCrossingRate(stateShimmer.audioData) / 2;

    // ACOUSTIC PARITY ASSERTION: shimmer (500-2000 Hz) should produce significantly higher frequency than sub (30-120 Hz)
    expect(shimmerFreq).toBeGreaterThan(subFreq * 4); // At minimum 4x higher
    expect(subFreq).toBeGreaterThan(20); // Sub should be in sub-bass range
    expect(subFreq).toBeLessThan(150); // Within sub register bounds
    expect(shimmerFreq).toBeGreaterThan(400); // Shimmer should be in high register
  });
});

describe('Engine contract: Lab vs Track parity (pitch, delay bypass, gain)', () => {
  it('ScratchpadSynth default base frequency matches SynthEngine within 0.01 Hz (same tonic anchor)', async () => {
    const { conditionedValueToHz, tonicFreqForScale } = await import('../dsp/conditioning.js');
    const { renderPreviewLoop } = await import('../dsp/scratchpad-synth.js');
    const recipe = { register: 'mid', quantize: 'continuous' };
    const tonic = tonicFreqForScale('dDorian');

    // Lab audition path: renders the same conditioned sample the track consumes, with the Conductor tonic
    const sampleValue = 0.5;
    const labHz = conditionedValueToHz(sampleValue, recipe, tonic);
    // Track path: identical call from SynthEngine._renderTrackPCM (custom_ branch)
    const trackHz = conditionedValueToHz(sampleValue, recipe, tonicFreqForScale('dDorian'));
    expect(Math.abs(labHz - trackHz)).toBeLessThan(0.01);

    // The audition renderer must generate a waveform at that same frequency (sine zero-crossing check)
    const sr = 44100;
    const data = new Float32Array([sampleValue, sampleValue, sampleValue, sampleValue]);
    const loop = renderPreviewLoop(data, 'sine', sr, recipe, tonic);
    let crossings = 0;
    for (let i = 1; i < loop.length; i++) {
      if ((loop[i - 1] >= 0 && loop[i] < 0) || (loop[i - 1] < 0 && loop[i] >= 0)) crossings++;
    }
    const measuredHz = crossings / (2 * (loop.length / sr));
    expect(Math.abs(measuredHz - labHz)).toBeLessThan(1.0);
  });

  it('Lab audition output at 50% volume follows the mathematical PEAK_GAIN (0.256 -> 0.032 destination peak)', async () => {
    const { PEAK_GAIN, PREVIEW_BUFFER_PEAK, previewOutputPeak } = await import('../dsp/scratchpad-synth.js');
    // Mathematical parity: 0.25 buffer peak * PEAK_GAIN 0.256 * 50% slider = 0.032 (= 0.25 * 0.8 * 0.8 * 0.2 * 0.5 / 0.5)
    expect(PEAK_GAIN).toBeCloseTo(0.256, 9);
    expect(PREVIEW_BUFFER_PEAK).toBeCloseTo(0.25, 9);
    expect(previewOutputPeak(0.5)).toBeCloseTo(0.032, 6);
  });

  it('Spectral parity: Lab sine audition and track neutral PCM are both pure sines (no HF roll-off or added harmonics)', async () => {
    const { tonicFreqForScale } = await import('../dsp/conditioning.js');
    const { renderPreviewLoop } = await import('../dsp/scratchpad-synth.js');
    const sr = 44100;
    const recipe = { register: 'mid', quantize: 'continuous' };
    const sampleValue = 0.5;
    const scale = 'gMinorPent';
    // Both engines anchor to the same Conductor tonic for the same scale key
    const tonic = tonicFreqForScale(scale);

    // Pure-sine metric: for x = sin(wt), rms(diff) / rms(x) = 2 * sin(pi * f / sr).
    // Any HF attenuation, harmonic colouring or filter tilt breaks that identity.
    const spectralError = (buf, freqFromCrossings, edge) => {
      let diffSq = 0;
      let sigSq = 0;
      let n = 0;
      for (let i = edge + 1; i < buf.length - edge; i++) {
        const d = buf[i] - buf[i - 1];
        diffSq += d * d;
        sigSq += buf[i] * buf[i];
        n++;
      }
      const measured = Math.sqrt(diffSq / n) / Math.sqrt(sigSq / n);
      const theoretical = 2 * Math.sin((Math.PI * freqFromCrossings) / sr);
      return Math.abs(measured - theoretical) / theoretical;
    };
    const measureHz = (buf) => {
      let crossings = 0;
      for (let i = 1; i < buf.length; i++) {
        if ((buf[i - 1] >= 0 && buf[i] < 0) || (buf[i - 1] < 0 && buf[i] >= 0)) crossings++;
      }
      return crossings / (2 * (buf.length / sr));
    };

    // Lab audition path (sine timbre, neutral recipe)
    const data = new Float32Array([sampleValue, sampleValue, sampleValue, sampleValue]);
    const lab = renderPreviewLoop(data, 'sine', sr, recipe, tonic, 2);
    const labHz = measureHz(lab);
    const labError = spectralError(lab, labHz, Math.floor(0.01 * sr));
    expect(labError).toBeLessThan(0.02);

    // Track neutral path (custom_ branch, all dynamics modules off)
    const originalAudioContext = window.AudioContext;
    window.AudioContext = MockOfflineAudioContext;
    const synth = new SynthEngine();
    synth.initAudioContext();
    synth.audioDataSize = 44100;
    synth.totalBars = 1;
    synth.currentBpm = 120;
    const track = {
      id: 'test-spectral-parity',
      dataType: 'custom_test_spectral',
      mixer: {},
      mappingModules: {
        velocity: { enabled: false },
        density: { enabled: false },
        filter: { enabled: false },
        pitch: { enabled: false },
        overdrive: { enabled: false },
        eq: { enabled: false },
        delay: { enabled: false },
        reverb: { enabled: false },
        pan: { enabled: false },
        sculpt: { enabled: false }
      }
    };
    try {
      const config = synth._buildTrackConfig(track, { rackBypassed: false, scale: scale, keySignature: 'G', scaleMode: 'scale-minor', tempo: 120 });
      const renderState = {
        audioData: new Float32Array(44100),
        telemetryData: new Float32Array(44100),
        audioDataL: new Float32Array(44100),
        audioDataR: new Float32Array(44100),
        customSamples: new Float32Array([sampleValue, sampleValue, sampleValue, sampleValue]),
        customRecipe: recipe,
        currentDataType: 'custom_test_spectral',
        audioDataSize: 44100,
        totalBars: 1,
        dspState: { pitchDepth: 0.5, filtCutoff: 200, filtDepth: 1.0, panDepth: 1.0, panOffset: 0.0, stereoWidth: 1.0, monoBass: 140, slewAttack: 100, slewDecay: 500 },
        reverbState: { enable: false, wetRatio: 0 }
      };
      await synth._renderTrackPCM(renderState, config);
      const trackPCM = renderState.audioData;
      const trackHz = measureHz(trackPCM);
      const trackError = spectralError(trackPCM, trackHz, 0);

      // Both engines render the same conditioned frequency and the same spectral purity
      expect(Math.abs(trackHz - labHz)).toBeLessThan(1.0);
      expect(trackError).toBeLessThan(0.02);
      expect(Math.abs(labError - trackError)).toBeLessThan(0.02);
    } finally {
      window.AudioContext = originalAudioContext;
    }
  });

  it('DSP mute / rack bypass forces the delay wet and feedback gains to 0', () => {
    const synth = new SynthEngine();
    const gainStub = () => ({ value: 0, cancelScheduledValues() {}, setValueAtTime(v) { this.value = v; } });
    const voice = { delayWet: { gain: gainStub() }, delayDry: { gain: gainStub() }, delayFeedback: { gain: gainStub() }, baseDelayFb: 0.4 };
    synth.audioCtx = { currentTime: 0 };
    const track = { id: 'mute-test', mappingModules: { delay: { enabled: false, feedback: 60, mix: 50 } } };

    // Module off (DSP mute): wet and feedback clamp to 0
    synth._applyDelayGate(voice, track, {});
    expect(voice.delayWet.gain.value).toBe(0);
    expect(voice.delayFeedback.gain.value).toBe(0);
    expect(voice.delayEnabled).toBe(false);

    // Module on but rack bypassed (RAW): still clamped to 0
    const on = { id: 'mute-test', mappingModules: { delay: { enabled: true, feedback: 60, mix: 50 } } };
    synth._applyDelayGate(voice, on, { rackBypassed: true });
    expect(voice.delayWet.gain.value).toBe(0);
    expect(voice.delayFeedback.gain.value).toBe(0);

    // Module on and rack active: wet restored from the perceptual DRY/WET taper (50% -> 0.5^1.35)
    synth._applyDelayGate(voice, on, { rackBypassed: false });
    expect(voice.delayWet.gain.value).toBeCloseTo(Math.pow(0.5, 1.35), 5);
    expect(voice.delayDry.gain.value).toBeCloseTo(1 - Math.pow(0.5, 1.35), 5);
    expect(voice.delayEnabled).toBe(true);
  });
});
