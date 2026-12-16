// Offline (WAV export) master bus. Mirrors the live MasterBusEngine stage-for-stage on summed
// stereo PCM: EQ -> VCA comp -> M/S spatial -> limiter (push + shaper + hard clamp).
// Coefficients and limiter/width math come from the same exports the live graph uses, so
// the DSP definition is shared. Only the Web Audio DynamicsCompressor is approximated here
// (static curve + one-pole attack/release), since a native node cannot run offline in JS.
import {
  DEFAULT_MASTER_PARAMS, sanitizeMasterParams, buildEqCoeffs, computeCompressorGainReductionDb,
  limiterShape, applyStereoWidth, clamp, DEFAULT_SAMPLE_RATE, lowpassCoeffs, highpassCoeffs,
} from './MasterBusEngine.js';

const dbToLin = (db) => Math.pow(10, db / 20);

// Direct-form-I biquad over a Float32Array, in place into `out`.
function runBiquad(input, out, c) {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < input.length; i++) {
    const x0 = input[i];
    const y0 = c.b0 * x0 + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
    x2 = x1; x1 = x0; y2 = y1; y1 = y0;
    out[i] = y0;
  }
  return out;
}

// Linkwitz-Riley 4th-order split (two cascaded 2nd-order Butterworth-Q biquads per band) at scHz.
// Mirrors the live graph's scLpfA/B + scHpfA/B pair so the detector sees the same top band.
function splitSidechain(x, scHz, sampleRate) {
  const lp = lowpassCoeffs(scHz, sampleRate);
  const hp = highpassCoeffs(scHz, sampleRate);
  const low = runBiquad(runBiquad(x, new Float32Array(x.length), lp), new Float32Array(x.length), lp);
  const high = runBiquad(runBiquad(x, new Float32Array(x.length), hp), new Float32Array(x.length), hp);
  return { low, high };
}

// Offline VCA: stereo-linked, one-pole attack/release envelope on the peak detector.
// Sidechain HPF: the detector only sees the band ABOVE scFilterHz; the bass band is summed around the gain.
function applyCompressor(l, r, p, sampleRate) {
  const n = l.length;
  const outL = new Float32Array(n);
  const outR = new Float32Array(n);
  if (p.compBypass) {
    outL.set(l);
    outR.set(r);
    return { l: outL, r: outR };
  }
  const makeup = dbToLin(p.makeupDb);
  const sl = splitSidechain(l, p.scFilterHz, sampleRate);
  const sr = splitSidechain(r, p.scFilterHz, sampleRate);
  const atk = Math.exp(-1 / (sampleRate * (p.attackMs / 1000)));
  const rel = Math.exp(-1 / (sampleRate * (p.releaseMs / 1000)));
  let env = 0;
  for (let i = 0; i < n; i++) {
    const peak = Math.max(Math.abs(sl.high[i]), Math.abs(sr.high[i]));
    const coeff = peak > env ? atk : rel;
    env = coeff * env + (1 - coeff) * peak;
    const levelDb = 20 * Math.log10(Math.max(env, 1e-9));
    const grDb = computeCompressorGainReductionDb(levelDb, { thresholdDb: p.thresholdDb, ratio: p.ratio, kneeDb: p.kneeDb });
    const g = dbToLin(grDb) * makeup;
    // Bass band (sl.low / sr.low) is exempt from gain reduction; the top band takes the gain.
    outL[i] = sl.low[i] + sl.high[i] * g;
    outR[i] = sr.low[i] + sr.high[i] * g;
  }
  return { l: outL, r: outR };
}

// Offline M/S spatial: width on the side channel, low-end mono maker on the side below monoBelowHz.
// SPATIAL power jewel off: unity pass-through (identical to the live dry relay).
function applySpatial(l, r, p, sampleRate) {
  const n = l.length;
  const outL = new Float32Array(n);
  const outR = new Float32Array(n);
  if (!p.spatialEnabled) {
    outL.set(l);
    outR.set(r);
    return { l: outL, r: outR };
  }
  let lowS = 0;
  const alpha = p.monoBelowHz > 0 ? 1 - Math.exp(-2 * Math.PI * p.monoBelowHz / sampleRate) : 0;
  for (let i = 0; i < n; i++) {
    const mid = 0.5 * (l[i] + r[i]);
    let side = 0.5 * (l[i] - r[i]);
    if (p.monoBelowHz > 0) {
      lowS += alpha * (side - lowS);
      side = side - lowS; // mono maker: remove the sub-band side content
    }
    const s = applyStereoWidth(mid + side, mid - side, p.width);
    outL[i] = s.l;
    outR[i] = s.r;
  }
  return { l: outL, r: outR };
}

// Limiter: push gain (0..+18 dB) -> shaper ceiling -> hard safety clamp, per sample.
// LIMITER power jewel off: push + ceiling shaper are bypassed; the hard [-1, 1] clamp always applies.
function applyLimiter(l, r, p) {
  const n = l.length;
  const outL = new Float32Array(n);
  const outR = new Float32Array(n);
  const pushLin = p.limiterEnabled ? dbToLin(clamp(p.pushDb, 0, 18)) : 1;
  for (let i = 0; i < n; i++) {
    const sl = p.limiterEnabled ? limiterShape(l[i] * pushLin, p.limiterMode, p.ceilingDb) : l[i];
    const sr = p.limiterEnabled ? limiterShape(r[i] * pushLin, p.limiterMode, p.ceilingDb) : r[i];
    outL[i] = clamp(sl, -1, 1);
    outR[i] = clamp(sr, -1, 1);
  }
  return { l: outL, r: outR };
}

// Full offline master chain. `params` is merged over DEFAULT_MASTER_PARAMS and sanitized.
// Offline-only: rackBypassed short-circuits the whole chain. The live C3 bus stays active in RAW (dry 0 / wet 1),
// so this is a known live/offline divergence, not a parity target (see subC.masterBusParity.test.js).
export function processMasterBusOffline(left, right, params = {}, { rackBypassed = false, sampleRate = DEFAULT_SAMPLE_RATE } = {}) {
  const outL = new Float32Array(left.length);
  const outR = new Float32Array(right.length);
  outL.set(left);
  outR.set(right);
  if (rackBypassed) return { left: outL, right: outR };

  const p = sanitizeMasterParams({ ...DEFAULT_MASTER_PARAMS, ...params });
  let l = outL;
  let r = outR;

  if (!p.eqBypass) {
    const stages = buildEqCoeffs(p, sampleRate);
    for (const c of stages) {
      l = runBiquad(l, new Float32Array(l.length), c);
      r = runBiquad(r, new Float32Array(r.length), c);
    }
  }

  const comp = applyCompressor(l, r, p, sampleRate);
  const spatial = applySpatial(comp.l, comp.r, p, sampleRate);
  const lim = applyLimiter(spatial.l, spatial.r, p);
  return { left: lim.l, right: lim.r };
}
