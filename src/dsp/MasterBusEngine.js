// Chassis-Core L3 Hermetic Master Bus DSP.
// Domain-agnostic Web Audio processor: EQ -> VCA bus compressor -> M/S spatial -> limiter.
// Pure helpers below are shared by the UI curve renderer and the unit tests.

export const DEFAULT_SAMPLE_RATE = 48000;
// Master EQ: four fixed-Q wide peaking bells (LOW, LO-MID, HI-MID, HIGH). Each bell has a continuous
// centre frequency clamped to its band range and a gain of +/-EQ_GAIN_MAX_DB. Q is fixed for every bell.
export const EQ_Q = 0.8;
export const EQ_GAIN_MAX_DB = 6;
export const EQ_HZ_RANGE = Object.freeze({
  low: Object.freeze({ min: 40, max: 300, def: 120 }),
  midLow: Object.freeze({ min: 150, max: 1000, def: 500 }),
  midHigh: Object.freeze({ min: 800, max: 4000, def: 2000 }),
  air: Object.freeze({ min: 3000, max: 16000, def: 8000 }),
});
export const LIMITER_MODES = Object.freeze(['clean', 'warm', 'brickwall']);
export const LIMITER_WARM_DRIVE = 2.5;
export const LIMITER_CLEAN_DRIVE = 1.0;
export const COMP_RATIOS = Object.freeze([2, 4, 6, 10]);
export const SC_FILTER_HZ = Object.freeze([20, 60, 100, 160]);

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Clamps a band centre frequency to its range; non-finite input yields the band default.
export const clampBandHz = (v, range) => clamp(Number.isFinite(Number(v)) ? Number(v) : range.def, range.min, range.max);

// RBJ audio-EQ cookbook biquad coefficients, normalized so a0 = 1.
const normalize = (b0, b1, b2, a0, a1, a2) => ({
  b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0,
});

export function highpassCoeffs(freqHz, sampleRate, q = Math.SQRT1_2) {
  const w0 = (2 * Math.PI * freqHz) / sampleRate;
  const cs = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * q);
  return normalize((1 + cs) / 2, -(1 + cs), (1 + cs) / 2, 1 + alpha, -2 * cs, 1 - alpha);
}

export function lowpassCoeffs(freqHz, sampleRate, q = Math.SQRT1_2) {
  const w0 = (2 * Math.PI * freqHz) / sampleRate;
  const cs = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * q);
  return normalize((1 - cs) / 2, 1 - cs, (1 - cs) / 2, 1 + alpha, -2 * cs, 1 - alpha);
}

export function lowShelfCoeffs(freqHz, gainDb, sampleRate) {
  const A = Math.pow(10, gainDb / 40);
  const w0 = (2 * Math.PI * freqHz) / sampleRate;
  const cs = Math.cos(w0);
  const alpha = (Math.sin(w0) / 2) * Math.SQRT2; // shelf slope S = 1
  const sq = 2 * Math.sqrt(A) * alpha;
  return normalize(
    A * (A + 1 - (A - 1) * cs + sq),
    2 * A * (A - 1 - (A + 1) * cs),
    A * (A + 1 - (A - 1) * cs - sq),
    A + 1 + (A - 1) * cs + sq,
    -2 * (A - 1 + (A + 1) * cs),
    A + 1 + (A - 1) * cs - sq,
  );
}

export function highShelfCoeffs(freqHz, gainDb, sampleRate) {
  const A = Math.pow(10, gainDb / 40);
  const w0 = (2 * Math.PI * freqHz) / sampleRate;
  const cs = Math.cos(w0);
  const alpha = (Math.sin(w0) / 2) * Math.SQRT2;
  const sq = 2 * Math.sqrt(A) * alpha;
  return normalize(
    A * (A + 1 + (A - 1) * cs + sq),
    -2 * A * (A - 1 + (A + 1) * cs),
    A * (A + 1 + (A - 1) * cs - sq),
    A + 1 - (A - 1) * cs + sq,
    2 * (A - 1 - (A + 1) * cs),
    A + 1 - (A - 1) * cs - sq,
  );
}

export function peakingCoeffs(freqHz, gainDb, q, sampleRate) {
  const A = Math.pow(10, gainDb / 40);
  const w0 = (2 * Math.PI * freqHz) / sampleRate;
  const cs = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * q);
  return normalize(1 + alpha * A, -2 * cs, 1 - alpha * A, 1 + alpha / A, -2 * cs, 1 - alpha / A);
}

// Magnitude in dB of a biquad at frequency f (evaluates H(e^jw) directly).
export function biquadMagnitudeDb(c, freqHz, sampleRate) {
  const w = (2 * Math.PI * freqHz) / sampleRate;
  const c1 = Math.cos(w), s1 = Math.sin(w);
  const c2 = Math.cos(2 * w), s2 = Math.sin(2 * w);
  const nr = c.b0 + c.b1 * c1 + c.b2 * c2;
  const ni = -(c.b1 * s1 + c.b2 * s2);
  const dr = 1 + c.a1 * c1 + c.a2 * c2;
  const di = -(c.a1 * s1 + c.a2 * s2);
  const num = nr * nr + ni * ni;
  const den = dr * dr + di * di;
  return 10 * Math.log10(Math.max(num / den, 1e-30));
}

// Default EQ fields used when a partial params object omits them (keeps buildEqCoeffs total).
const EQ_DEFAULTS = Object.freeze({
  subHpfHz: 20,
  lowShelfDb: 0, lowHz: EQ_HZ_RANGE.low.def,
  midLowDb: 0, midLowHz: EQ_HZ_RANGE.midLow.def,
  midTiltDb: 0, midHighHz: EQ_HZ_RANGE.midHigh.def,
  airShelfDb: 0, airHz: EQ_HZ_RANGE.air.def,
});

// Builds the EQ stage coefficient sets: Sub HPF, then four fixed-Q wide peaking bells.
// Gain keys are kept for backward compatibility: lowShelfDb = LOW, midLowDb = LO-MID,
// midTiltDb = HI-MID, airShelfDb = HIGH.
export function buildEqCoeffs(params, sampleRate = DEFAULT_SAMPLE_RATE) {
  const p = { ...EQ_DEFAULTS, ...params };
  return [
    highpassCoeffs(clamp(p.subHpfHz, 20, 120), sampleRate),
    peakingCoeffs(clampBandHz(p.lowHz, EQ_HZ_RANGE.low), clamp(p.lowShelfDb, -EQ_GAIN_MAX_DB, EQ_GAIN_MAX_DB), EQ_Q, sampleRate),
    peakingCoeffs(clampBandHz(p.midLowHz, EQ_HZ_RANGE.midLow), clamp(p.midLowDb, -EQ_GAIN_MAX_DB, EQ_GAIN_MAX_DB), EQ_Q, sampleRate),
    peakingCoeffs(clampBandHz(p.midHighHz, EQ_HZ_RANGE.midHigh), clamp(p.midTiltDb, -EQ_GAIN_MAX_DB, EQ_GAIN_MAX_DB), EQ_Q, sampleRate),
    peakingCoeffs(clampBandHz(p.airHz, EQ_HZ_RANGE.air), clamp(p.airShelfDb, -EQ_GAIN_MAX_DB, EQ_GAIN_MAX_DB), EQ_Q, sampleRate),
  ];
}

// Shared transfer function: dB magnitude of the full EQ chain at each frequency.
export function computeEqResponseCurve(params, frequencies, sampleRate = DEFAULT_SAMPLE_RATE) {
  const stages = buildEqCoeffs(params, sampleRate);
  const bypassed = params && params.eqBypass === true;
  return frequencies.map((f) => {
    if (bypassed) return 0;
    return stages.reduce((sum, c) => sum + biquadMagnitudeDb(c, f, sampleRate), 0);
  });
}

// Static VCA transfer curve: output gain reduction in dB (0 to -12) for an input level in dB.
export function computeCompressorGainReductionDb(inputDb, { thresholdDb, ratio, kneeDb = 0 }) {
  const over = inputDb - thresholdDb;
  const w = Math.max(0, kneeDb);
  const slope = 1 - 1 / ratio;
  let reduction;
  if (w > 0 && Math.abs(over) <= w / 2) reduction = ((over + w / 2) ** 2 / (2 * w)) * slope; // soft knee
  else if (over <= 0) return 0;
  else reduction = over * slope;
  return clamp(-reduction, -12, 0) || 0; // `|| 0` normalises -0 to +0
}

// Chromium's DynamicsCompressorNode injects hidden automatic makeup gain as a function of threshold and
// ratio. This cancel stage removes that boost (dB <= 0) so MAKEUP is the sole manual makeup and lowering
// THRESHOLD reduces output level, matching masterBusOffline.js. Unity (0 dB) when compression is bypassed.
export function computeAutoMakeupCancelDb({ thresholdDb, ratio, compBypass = false }) {
  if (compBypass) return 0;
  const cancelDb = thresholdDb * (1 - 1 / ratio) * 0.75;
  return Math.min(0, cancelDb) || 0; // `|| 0` normalises -0 to +0
}

// Limiter transfer shaping on the normalized domain [-1, 1]. Output is always within
// [-ceilingLin, ceilingLin] and therefore strictly bounded inside [-1, 1].
export function limiterShapeOnly(x, mode) {
  const xc = clamp(x, -1, 1);
  let y;
  if (mode === 'warm') y = Math.tanh(LIMITER_WARM_DRIVE * xc) / Math.tanh(LIMITER_WARM_DRIVE);
  else if (mode === 'brickwall') y = xc;
  else y = Math.tanh(LIMITER_CLEAN_DRIVE * xc) / Math.tanh(LIMITER_CLEAN_DRIVE);
  return clamp(y, -1, 1);
}

export function limiterShape(x, mode, ceilingDb) {
  const ceilingLin = Math.pow(10, clamp(ceilingDb, -6, -0.1) / 20);
  return clamp(ceilingLin * limiterShapeOnly(x, mode), -1, 1);
}

// Full limiter path for one sample: push gain (0..+18 dB) then shaping and ceiling.
export function limiterSample(sample, { mode = 'clean', pushDb = 0, ceilingDb = -0.1 } = {}) {
  const pushLin = Math.pow(10, clamp(pushDb, 0, 18) / 20);
  return limiterShape(sample * pushLin, mode, ceilingDb);
}

// Mid/Side width matrix on one stereo sample pair. width: 0 (mono) .. 2 (200%).
export function applyStereoWidth(l, r, width) {
  const mid = 0.5 * (l + r);
  const side = 0.5 * (l - r) * clamp(width, 0, 2);
  return { l: mid + side, r: mid - side };
}

const SMOOTH_TC = 0.02; // seconds; setTargetAtTime time constant for zipper-free automation
const SHAPER_CURVE_SIZE = 2048;

export const DEFAULT_MASTER_PARAMS = Object.freeze({
  eqBypass: false,
  compBypass: false,
  subHpfHz: 20,
  lowShelfDb: 0,
  lowHz: EQ_HZ_RANGE.low.def,
  midLowDb: 0,
  midLowHz: EQ_HZ_RANGE.midLow.def,
  midTiltDb: 0,
  midHighHz: EQ_HZ_RANGE.midHigh.def,
  airShelfDb: 0,
  airHz: EQ_HZ_RANGE.air.def,
  thresholdDb: -20,
  kneeDb: 6,
  ratio: 2,
  attackMs: 10,
  releaseMs: 150,
  makeupDb: 0,
  scFilterHz: 20,
  width: 1,
  monoBelowHz: 0,
  pushDb: 0,
  limiterMode: 'clean',
  ceilingDb: -0.1,
  spatialEnabled: true,
  limiterEnabled: true,
});

// Maps the Master Bus Console store shape (eqEnabled / thresh / sub / mono / ceil ...) to DSP param keys.
// Single shared mapper so the live engine and the offline WAV export read identical values.
export function mapConsoleToMasterParams(s) {
  const src = s && typeof s === 'object' ? s : {};
  const has = (k) => src[k] !== undefined;
  return {
    eqBypass: src.eqEnabled === false,
    compBypass: src.compEnabled === false,
    subHpfHz: has('sub') ? src.sub : DEFAULT_MASTER_PARAMS.subHpfHz,
    lowShelfDb: has('low') ? src.low : DEFAULT_MASTER_PARAMS.lowShelfDb,
    lowHz: has('lowHz') ? src.lowHz : DEFAULT_MASTER_PARAMS.lowHz,
    midTiltDb: has('mid') ? src.mid : DEFAULT_MASTER_PARAMS.midTiltDb,
    midHighHz: has('midHighHz') ? src.midHighHz : DEFAULT_MASTER_PARAMS.midHighHz,
    airShelfDb: has('air') ? src.air : DEFAULT_MASTER_PARAMS.airShelfDb,
    airHz: has('airHz') ? src.airHz : DEFAULT_MASTER_PARAMS.airHz,
    midLowHz: has('midLowHz') ? src.midLowHz : DEFAULT_MASTER_PARAMS.midLowHz,
    midLowDb: has('lowMid') ? src.lowMid : DEFAULT_MASTER_PARAMS.midLowDb,
    thresholdDb: has('thresh') ? src.thresh : DEFAULT_MASTER_PARAMS.thresholdDb,
    ratio: has('ratio') ? src.ratio : DEFAULT_MASTER_PARAMS.ratio,
    attackMs: has('attack') ? src.attack : DEFAULT_MASTER_PARAMS.attackMs,
    releaseMs: has('release') ? src.release : DEFAULT_MASTER_PARAMS.releaseMs,
    makeupDb: has('makeup') ? src.makeup : DEFAULT_MASTER_PARAMS.makeupDb,
    scFilterHz: has('scFilter') ? src.scFilter : DEFAULT_MASTER_PARAMS.scFilterHz,
    width: has('width') ? src.width : DEFAULT_MASTER_PARAMS.width,
    monoBelowHz: has('mono') ? src.mono : DEFAULT_MASTER_PARAMS.monoBelowHz,
    pushDb: has('push') ? src.push : DEFAULT_MASTER_PARAMS.pushDb,
    ceilingDb: has('ceil') ? src.ceil : DEFAULT_MASTER_PARAMS.ceilingDb,
    limiterMode: src.limiterMode ?? DEFAULT_MASTER_PARAMS.limiterMode,
    spatialEnabled: src.spatialEnabled !== false,
    limiterEnabled: src.limiterEnabled !== false,
  };
}

// Clamps every parameter to its contract range. Values of 0 for monoBelowHz mean "off".
export function sanitizeMasterParams(p) {
  const n = (v, fallback) => (Number.isFinite(Number(v)) ? Number(v) : fallback);
  const d = DEFAULT_MASTER_PARAMS;
  return {
    eqBypass: Boolean(p.eqBypass),
    compBypass: Boolean(p.compBypass),
    subHpfHz: clamp(n(p.subHpfHz, d.subHpfHz), 20, 120),
    lowShelfDb: clamp(n(p.lowShelfDb, d.lowShelfDb), -EQ_GAIN_MAX_DB, EQ_GAIN_MAX_DB),
    lowHz: clampBandHz(p.lowHz, EQ_HZ_RANGE.low),
    midTiltDb: clamp(n(p.midTiltDb, d.midTiltDb), -EQ_GAIN_MAX_DB, EQ_GAIN_MAX_DB),
    midHighHz: clampBandHz(p.midHighHz, EQ_HZ_RANGE.midHigh),
    airShelfDb: clamp(n(p.airShelfDb, d.airShelfDb), -EQ_GAIN_MAX_DB, EQ_GAIN_MAX_DB),
    airHz: clampBandHz(p.airHz, EQ_HZ_RANGE.air),
    midLowHz: clampBandHz(p.midLowHz, EQ_HZ_RANGE.midLow),
    midLowDb: clamp(n(p.midLowDb, d.midLowDb), -EQ_GAIN_MAX_DB, EQ_GAIN_MAX_DB),
    thresholdDb: clamp(n(p.thresholdDb, d.thresholdDb), -50, 0),
    kneeDb: clamp(n(p.kneeDb, d.kneeDb), 0, 40),
    ratio: COMP_RATIOS.includes(Number(p.ratio)) ? Number(p.ratio) : d.ratio,
    attackMs: clamp(n(p.attackMs, d.attackMs), 0.1, 100),
    releaseMs: clamp(n(p.releaseMs, d.releaseMs), 10, 1000),
    makeupDb: clamp(n(p.makeupDb, d.makeupDb), 0, 18),
    scFilterHz: SC_FILTER_HZ.includes(Number(p.scFilterHz)) ? Number(p.scFilterHz) : d.scFilterHz,
    width: clamp(n(p.width, d.width), 0, 2),
    monoBelowHz: n(p.monoBelowHz, 0) >= 20 ? clamp(n(p.monoBelowHz, 0), 20, 300) : 0,
    pushDb: clamp(n(p.pushDb, d.pushDb), 0, 18),
    limiterMode: LIMITER_MODES.includes(p.limiterMode) ? p.limiterMode : d.limiterMode,
    ceilingDb: clamp(n(p.ceilingDb, d.ceilingDb), -6, -0.1),
    spatialEnabled: typeof p.spatialEnabled === 'boolean' ? p.spatialEnabled : d.spatialEnabled,
    limiterEnabled: typeof p.limiterEnabled === 'boolean' ? p.limiterEnabled : d.limiterEnabled,
  };
}

// Limiter transfer curve sampled over the normalized domain [-1, 1].
export function buildLimiterCurve(mode, ceilingDb) {
  const curve = new Float32Array(SHAPER_CURVE_SIZE);
  for (let i = 0; i < SHAPER_CURVE_SIZE; i++) {
    const x = (i / (SHAPER_CURVE_SIZE - 1)) * 2 - 1;
    curve[i] = limiterShape(x, mode, ceilingDb);
  }
  return curve;
}

// Identity curve clamped to [-1, 1]: the final hard safety stage.
function buildSafetyClampCurve() {
  const curve = new Float32Array(SHAPER_CURVE_SIZE);
  for (let i = 0; i < SHAPER_CURVE_SIZE; i++) {
    curve[i] = clamp((i / (SHAPER_CURVE_SIZE - 1)) * 2 - 1, -1, 1);
  }
  return curve;
}

// Domain-agnostic audition source: sine test tone or Kellet pink-noise buffer.
export function createAuditionSource(ctx, kind = 'tone') {
  const output = ctx.createGain();
  output.gain.value = 0.25;
  let source;
  if (kind === 'pink') {
    const length = Math.floor(ctx.sampleRate * 2);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;
      }
    }
    source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
  } else {
    source = ctx.createOscillator();
    source.type = 'sine';
    source.frequency.value = 1000;
  }
  source.connect(output);
  let started = false;
  return {
    output,
    start() {
      if (!started) {
        source.start();
        started = true;
      }
    },
    stop() {
      if (started) {
        source.stop();
        started = false;
      }
    },
  };
}

const dbToLin = (db) => Math.pow(10, db / 20);

// Hermetic Web Audio master bus. Signal path:
// input -> EQ (wet/dry) -> VCA compressor (wet/dry) -> M/S width + low-end mono
// -> limiter push -> limiter waveshaper -> hard safety clamp -> output -> stereo meters.
export class MasterBusEngine {
  constructor(audioContext) {
    if (!audioContext) throw new Error('MasterBusEngine requires an AudioContext');
    this.ctx = audioContext;
    this.params = sanitizeMasterParams(DEFAULT_MASTER_PARAMS);
    this._limiterKey = null;
    const ctx = this.ctx;

    this.input = ctx.createGain();
    this.input.channelCountMode = 'explicit';
    this.input.channelCount = 2;

    // Stage 1: EQ with bypass path.
    this.eqHpf = ctx.createBiquadFilter();
    this.eqHpf.type = 'highpass';
    this.eqHpf.Q.value = Math.SQRT1_2;
    this.eqLow = ctx.createBiquadFilter();
    this.eqLow.type = 'peaking';
    this.eqLow.frequency.value = EQ_HZ_RANGE.low.def;
    this.eqLow.Q.value = EQ_Q;
    this.eqMidLow = ctx.createBiquadFilter();
    this.eqMidLow.type = 'peaking';
    this.eqMidLow.frequency.value = EQ_HZ_RANGE.midLow.def;
    this.eqMidLow.Q.value = EQ_Q;
    this.eqMid = ctx.createBiquadFilter();
    this.eqMid.type = 'peaking';
    this.eqMid.frequency.value = EQ_HZ_RANGE.midHigh.def;
    this.eqMid.Q.value = EQ_Q;
    this.eqAir = ctx.createBiquadFilter();
    this.eqAir.type = 'peaking';
    this.eqAir.frequency.value = EQ_HZ_RANGE.air.def;
    this.eqAir.Q.value = EQ_Q;
    this.eqWet = ctx.createGain();
    this.eqDry = ctx.createGain();
    this.eqOut = ctx.createGain();

    // Stage 2: stereo-linked VCA bus compressor with makeup and bypass path.
    // Sidechain HPF: a Linkwitz-Riley split at scFilterHz. Only the band ABOVE the cutoff drives the
    // compressor's detector (via the key path); the bass band is summed around it, exempt from gain reduction.
    this.scLpfA = ctx.createBiquadFilter();
    this.scLpfB = ctx.createBiquadFilter();
    this.scHpfA = ctx.createBiquadFilter();
    this.scHpfB = ctx.createBiquadFilter();
    this.scLpfA.type = 'lowpass';
    this.scLpfB.type = 'lowpass';
    this.scHpfA.type = 'highpass';
    this.scHpfB.type = 'highpass';
    this.scLpfA.Q.value = Math.SQRT1_2;
    this.scLpfB.Q.value = Math.SQRT1_2;
    this.scHpfA.Q.value = Math.SQRT1_2;
    this.scHpfB.Q.value = Math.SQRT1_2;
    this.scBassBand = ctx.createGain();
    this.scTopBand = ctx.createGain();
    this.comp = ctx.createDynamicsCompressor();
    this.compWet = ctx.createGain();
    this.compDry = ctx.createGain();
    this.autoMakeupCancel = ctx.createGain();
    this.makeup = ctx.createGain();
    this.compOut = ctx.createGain();
    this.compOut.channelCountMode = 'explicit';
    this.compOut.channelCount = 2;

    // Stage 3a: Mid/Side matrix. M = 0.5(L+R), S = 0.5(L-R) * width.
    this.splitter = ctx.createChannelSplitter(2);
    this.gMidL = ctx.createGain();
    this.gMidR = ctx.createGain();
    this.gSideL = ctx.createGain();
    this.gSideR = ctx.createGain();
    this.gMidL.gain.value = 0.5;
    this.gMidR.gain.value = 0.5;
    this.gSideL.gain.value = 0.5;
    this.gSideR.gain.value = -0.5;
    this.midBus = ctx.createGain();
    this.sideBus = ctx.createGain();
    this.width = ctx.createGain();
    for (const node of [this.midBus, this.sideBus, this.width]) {
      node.channelCountMode = 'explicit';
      node.channelCount = 1;
    }

    // Stage 3b: low-end mono maker. Low-passed side is removed from the side bus.
    this.monoLpf = ctx.createBiquadFilter();
    this.monoLpf.type = 'lowpass';
    this.monoLpf.Q.value = Math.SQRT1_2;
    this.monoRemove = ctx.createGain();
    this.sideOut = ctx.createGain();
    this.sideInv = ctx.createGain();
    this.sideInv.gain.value = -1;
    this.outL = ctx.createGain();
    this.outR = ctx.createGain();
    for (const node of [this.monoLpf, this.monoRemove, this.sideOut, this.sideInv, this.outL, this.outR]) {
      if (node.channelCount !== undefined && node.channelCountMode !== undefined) {
        node.channelCountMode = 'explicit';
        node.channelCount = 1;
      }
    }
    this.stereo = ctx.createChannelMerger(2);

    // Stage 3c: limiter push, waveshaper ceiling, and hard safety clamp.
    this.pushGain = ctx.createGain();
    this.shaper = ctx.createWaveShaper();
    this.shaper.oversample = '4x';
    this.safety = ctx.createWaveShaper();
    this.safety.oversample = 'none';
    this.safety.curve = buildSafetyClampCurve();
    // Power jewels: SPATIAL and LIMITER bypass via a dry relay (power off = unity through that stage).
    this.spatialWet = ctx.createGain();
    this.spatialDry = ctx.createGain();
    this.spatialOut = ctx.createGain();
    this.limiterWet = ctx.createGain();
    this.limiterDry = ctx.createGain();
    this.limiterOut = ctx.createGain();
    this.output = ctx.createGain();

    // Stereo metering taps.
    this.meterSplit = ctx.createChannelSplitter(2);
    this.analyserL = ctx.createAnalyser();
    this.analyserR = ctx.createAnalyser();
    this.analyserL.fftSize = 2048;
    this.analyserR.fftSize = 2048;
    this._meterBuf = new Float32Array(2048);

    this.buildGraph();
    this.applyAll(true);
  }

  // Smooth automation: setTargetAtTime for continuous params (zipper-free). Immediate on init.
  applyAll(immediate = false) {
    const p = this.params;
    const t = this.ctx.currentTime;
    const set = (param, v) => {
      if (immediate) param.setValueAtTime(v, t);
      else param.setTargetAtTime(v, t, SMOOTH_TC);
    };
    set(this.eqHpf.frequency, p.subHpfHz);
    set(this.eqLow.frequency, p.lowHz);
    set(this.eqLow.gain, p.lowShelfDb);
    set(this.eqMidLow.frequency, p.midLowHz);
    set(this.eqMidLow.gain, p.midLowDb);
    set(this.eqMid.frequency, p.midHighHz);
    set(this.eqMid.gain, p.midTiltDb);
    set(this.eqAir.frequency, p.airHz);
    set(this.eqAir.gain, p.airShelfDb);
    set(this.eqWet.gain, p.eqBypass ? 0 : 1);
    set(this.eqDry.gain, p.eqBypass ? 1 : 0);

    set(this.comp.threshold, p.thresholdDb);
    set(this.comp.ratio, p.ratio);
    set(this.comp.knee, p.kneeDb);
    set(this.comp.attack, p.attackMs / 1000);
    set(this.comp.release, p.releaseMs / 1000);
    set(this.autoMakeupCancel.gain, dbToLin(computeAutoMakeupCancelDb(p)));
    set(this.makeup.gain, p.compBypass ? 1 : dbToLin(p.makeupDb));
    set(this.compWet.gain, p.compBypass ? 0 : 1);
    set(this.compDry.gain, p.compBypass ? 1 : 0);

    // Sidechain HPF: Linkwitz-Riley 4th-order split at scFilterHz. Bass band bypasses the detector.
    const scHz = p.scFilterHz;
    set(this.scLpfA.frequency, scHz);
    set(this.scLpfB.frequency, scHz);
    set(this.scHpfA.frequency, scHz);
    set(this.scHpfB.frequency, scHz);
    // Bass band is live only while the compressor is active; bypass sends the full EQ signal via compDry.
    set(this.scBassBand.gain, p.compBypass ? 0 : 1);
    set(this.scTopBand.gain, p.compBypass ? 0 : 1);

    set(this.width.gain, p.width);
    set(this.monoLpf.frequency, p.monoBelowHz > 0 ? p.monoBelowHz : 20);
    set(this.monoRemove.gain, p.monoBelowHz > 0 ? -1 : 0);

    // SPATIAL power jewel: off = unity pass-through (dry), on = M/S processing (wet).
    set(this.spatialWet.gain, p.spatialEnabled ? 1 : 0);
    set(this.spatialDry.gain, p.spatialEnabled ? 0 : 1);

    set(this.pushGain.gain, dbToLin(p.pushDb));
    const key = `${p.limiterMode}|${p.ceilingDb}`;
    if (key !== this._limiterKey) {
      this.shaper.curve = buildLimiterCurve(p.limiterMode, p.ceilingDb);
      this._limiterKey = key;
    }
    // LIMITER power jewel: off = bypass push + ceiling shaper; the hard safety clamp remains on the output.
    set(this.limiterWet.gain, p.limiterEnabled ? 1 : 0);
    set(this.limiterDry.gain, p.limiterEnabled ? 0 : 1);
  }

  setParams(partial) {
    this.params = sanitizeMasterParams({ ...this.params, ...partial });
    this.applyAll(false);
    return this.params;
  }

  // Real-time gain reduction from the VCA stage, clamped to 0 .. -12 dB.
  getGainReductionDb() {
    const r = Number(this.comp.reduction);
    return Number.isFinite(r) ? clamp(r, -12, 0) : 0;
  }

  // Stereo peak and RMS in dBFS for the post-limiter output.
  getOutputLevels() {
    const measure = (analyser) => {
      analyser.getFloatTimeDomainData(this._meterBuf);
      let peak = 0;
      let sum = 0;
      for (let i = 0; i < this._meterBuf.length; i++) {
        const a = Math.abs(this._meterBuf[i]);
        if (a > peak) peak = a;
        sum += this._meterBuf[i] * this._meterBuf[i];
      }
      const rms = Math.sqrt(sum / this._meterBuf.length);
      return {
        peakDb: 20 * Math.log10(Math.max(peak, 1e-9)),
        rmsDb: 20 * Math.log10(Math.max(rms, 1e-9)),
      };
    };
    return { left: measure(this.analyserL), right: measure(this.analyserR) };
  }

  connect(destination) {
    this.output.connect(destination);
    return destination;
  }

  dispose() {
    [this.input, this.eqHpf, this.eqLow, this.eqMidLow, this.eqMid, this.eqAir, this.eqWet, this.eqDry, this.eqOut,
      this.scLpfA, this.scLpfB, this.scHpfA, this.scHpfB, this.scBassBand, this.scTopBand,
      this.comp, this.compWet, this.compDry, this.autoMakeupCancel, this.makeup, this.compOut, this.splitter, this.gMidL,
      this.gMidR, this.gSideL, this.gSideR, this.midBus, this.sideBus, this.width, this.monoLpf,
      this.monoRemove, this.sideOut, this.sideInv, this.outL, this.outR, this.stereo, this.pushGain,
      this.shaper, this.safety, this.spatialWet, this.spatialDry, this.spatialOut,
      this.limiterWet, this.limiterDry, this.limiterOut, this.output, this.meterSplit, this.analyserL, this.analyserR]
      .forEach((node) => node.disconnect());
  }

  buildGraph() {
    // Stage 1 wiring.
    this.input.connect(this.eqHpf);
    this.eqHpf.connect(this.eqLow);
    this.eqLow.connect(this.eqMidLow);
    this.eqMidLow.connect(this.eqMid);
    this.eqMid.connect(this.eqAir);
    this.eqAir.connect(this.eqWet);
    this.eqWet.connect(this.eqOut);
    this.input.connect(this.eqDry);
    this.eqDry.connect(this.eqOut);

    // Stage 2 wiring: sidechain split. The top band (above scFilterHz) feeds the compressor input;
    // the bass band is summed AFTER the compressor so it never triggers gain reduction.
    this.eqOut.connect(this.scLpfA);
    this.scLpfA.connect(this.scLpfB);
    this.eqOut.connect(this.scHpfA);
    this.scHpfA.connect(this.scHpfB);
    this.scHpfB.connect(this.scTopBand);
    this.scLpfB.connect(this.scBassBand);
    this.scTopBand.connect(this.comp);
    this.comp.connect(this.compWet);
    this.compWet.connect(this.autoMakeupCancel);
    this.autoMakeupCancel.connect(this.makeup);
    this.makeup.connect(this.compOut);
    this.scBassBand.connect(this.compOut);
    this.eqOut.connect(this.compDry);
    this.compDry.connect(this.compOut);

    // Stage 3a: M/S matrix.
    this.compOut.connect(this.splitter);
    this.splitter.connect(this.gMidL, 0);
    this.splitter.connect(this.gMidR, 1);
    this.splitter.connect(this.gSideL, 0);
    this.splitter.connect(this.gSideR, 1);
    this.gMidL.connect(this.midBus);
    this.gMidR.connect(this.midBus);
    this.gSideL.connect(this.sideBus);
    this.gSideR.connect(this.sideBus);
    this.sideBus.connect(this.width);

    // Stage 3b: low-end mono maker. SPATIAL power jewel: wet = M/S processed, dry = compOut passthrough.
    this.width.connect(this.sideOut);
    this.width.connect(this.monoLpf);
    this.monoLpf.connect(this.monoRemove);
    this.monoRemove.connect(this.sideOut);
    this.midBus.connect(this.outL);
    this.midBus.connect(this.outR);
    this.sideOut.connect(this.outL);
    this.sideOut.connect(this.sideInv);
    this.sideInv.connect(this.outR);
    this.outL.connect(this.stereo, 0, 0);
    this.outR.connect(this.stereo, 0, 1);
    this.stereo.connect(this.spatialWet);
    this.compOut.connect(this.spatialDry);
    this.spatialWet.connect(this.spatialOut);
    this.spatialDry.connect(this.spatialOut);

    // Stage 3c: limiter. LIMITER power jewel: wet = push + ceiling shaper, dry = straight through.
    // The hard safety clamp always sits after the merge, so the [-1, 1] bound holds in every power state.
    this.spatialOut.connect(this.pushGain);
    this.pushGain.connect(this.shaper);
    this.shaper.connect(this.limiterWet);
    this.limiterWet.connect(this.limiterOut);
    this.spatialOut.connect(this.limiterDry);
    this.limiterDry.connect(this.limiterOut);
    this.limiterOut.connect(this.safety);
    this.safety.connect(this.output);

    // Metering.
    this.output.connect(this.meterSplit);
    this.meterSplit.connect(this.analyserL, 0);
    this.meterSplit.connect(this.analyserR, 1);
  }
}
