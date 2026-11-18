// RFC-017 MID WIDEN: spectral Mid/Side widener, mono-safe, per-track pre-bus (C3 Master Stereo Width stays authoritative).
// Low band (< 250 Hz) is centred mono. Midrange band (300 Hz - 3.5 kHz) is decorrelated with complementary
// first-order allpass phases (580 Hz on L, 1620 Hz on R) to avoid comb-filtering on the mono sum, then spread by M/S.

export const MID_WIDEN_LOW_HZ = 250;
export const MID_WIDEN_MID_LO_HZ = 300;
export const MID_WIDEN_MID_HI_HZ = 3500;
export const MID_WIDEN_AP_L_HZ = 580;
export const MID_WIDEN_AP_R_HZ = 1620;
export const MID_WIDEN_GAIN_MIN = 0.0;
export const MID_WIDEN_GAIN_MAX = 1.8;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * Maps the PAN CORRIDOR (panLeft/panRight in -100..100) to the M/S side gain.
 * Narrow corridor => 0.0 (mono centre); full corridor (span 200) => 1.8 (expansive stereo field).
 * The corridor midpoint biases the centre balance (-1..+1).
 */
export function midWidenParams(panLeft, panRight) {
  const lo = clamp(Number(panLeft) || 0, -100, 100);
  const hi = clamp(Number(panRight) || 0, -100, 100);
  const span = clamp(Math.abs(hi - lo) / 200, 0, 1);
  const widthGain = clamp(MID_WIDEN_GAIN_MAX * span, MID_WIDEN_GAIN_MIN, MID_WIDEN_GAIN_MAX);
  const centerBias = clamp(((lo + hi) / 2) / 100, -1, 1);
  return { widthGain, centerBias, span };
}

/**
 * RBJ cookbook 2nd-order biquad coefficients (Q = 0.7071 Butterworth), identical to Web Audio BiquadFilterNode.
 * Returns normalized {b0,b1,b2,a1,a2} so the offline PCM and live nodes share one definition.
 */
export function biquadCoef(type, hz, sr, q = Math.SQRT1_2) {
  const w0 = (2 * Math.PI * hz) / sr;
  const cw = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * q);
  let b0, b1, b2;
  if (type === 'lowpass') { b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = (1 - cw) / 2; }
  else { b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = (1 + cw) / 2; } // highpass
  const a0 = 1 + alpha;
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: (-2 * cw) / a0, a2: (1 - alpha) / a0 };
}

/** Direct-form I biquad step; state is [x1, x2, y1, y2]. */
function biquadStep(c, s, x) {
  const y = c.b0 * x + c.b1 * s[0] + c.b2 * s[1] - c.a1 * s[2] - c.a2 * s[3];
  s[1] = s[0]; s[0] = x;
  s[3] = s[2]; s[2] = y;
  return y;
}

/** First-order allpass coefficient: a = (tan(pi f / sr) - 1) / (tan(pi f / sr) + 1). */
export function allpassCoef(hz, sr) {
  const t = Math.tan((Math.PI * hz) / sr);
  return (t - 1) / (t + 1);
}

/**
 * Offline MID WIDEN: in-place stereo processing of L/R Float32 buffers of length n.
 * Mono-safety: the midrange decorrelation is first-order allpass (unity magnitude), so L+R summed to mono keeps
 * the midband magnitude flat (no comb notches). The low band is identical on both channels (mono centre).
 */
export function applyMidWidenStereo(L, R, n, sr, widthGain, centerBias = 0) {
  const cLow = biquadCoef('lowpass', MID_WIDEN_LOW_HZ, sr);
  const cHp = biquadCoef('highpass', MID_WIDEN_MID_LO_HZ, sr);
  const cLpHi = biquadCoef('lowpass', MID_WIDEN_MID_HI_HZ, sr);
  const apL = allpassCoef(MID_WIDEN_AP_L_HZ, sr);
  const apR = allpassCoef(MID_WIDEN_AP_R_HZ, sr);
  const cl = clamp(1 - Math.max(0, centerBias), 0, 1);
  const cr = clamp(1 + Math.min(0, centerBias), 0, 1);

  // Per-channel 2nd-order state: low LP, mid HP, mid LP (Butterworth, 12 dB/oct, matches the live BiquadFilterNodes).
  const sLowL = [0, 0, 0, 0], sLowR = [0, 0, 0, 0];
  const sHpL = [0, 0, 0, 0], sHpR = [0, 0, 0, 0];
  const sLpL = [0, 0, 0, 0], sLpR = [0, 0, 0, 0];
  let apInL = 0, apOutL = 0, apInR = 0, apOutR = 0;
  for (let i = 0; i < n; i++) {
    const inL = L[i];
    const inR = R[i];
    // Low band: LP(250), centred mono-locked (identical on both channels).
    const low = (biquadStep(cLow, sLowL, inL) + biquadStep(cLow, sLowR, inR)) * 0.5;
    // Midrange band: HP(300) then LP(3500) per channel.
    const midL = biquadStep(cLpHi, sLpL, biquadStep(cHp, sHpL, inL));
    const midR = biquadStep(cLpHi, sLpR, biquadStep(cHp, sHpR, inR));
    // Complementary first-order allpass decorrelation (magnitude-flat, per-channel phase).
    apOutL = apL * (midL - apOutL) + apInL;
    apInL = midL;
    apOutR = apR * (midR - apOutR) + apInR;
    apInR = midR;
    // Mid/Side spread: M = (L+R)/2, S = (L-R)/2 * widthGain.
    const M = (apOutL + apOutR) * 0.5;
    const S = (apOutL - apOutR) * 0.5 * widthGain;
    L[i] = low + (M + S) * cl;
    R[i] = low + (M - S) * cr;
  }
  return { widthGain, centerBias };
}
