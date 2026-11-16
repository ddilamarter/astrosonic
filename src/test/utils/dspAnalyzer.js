/**
 * Sub-C EOSS DSP signal analyzer: pure helpers over speaker-bound Float32Array buffers.
 * No DOM / AudioContext dependencies. All loudness values are dBFS (20 * log10).
 */
const EPS = 1e-12;

const toDb = (x) => 20 * Math.log10(Math.max(x, EPS));

const rmsOf = (buf) => {
  const n = buf.length;
  if (!n) return 0;
  let acc = 0;
  for (let i = 0; i < n; i++) acc += buf[i] * buf[i];
  return Math.sqrt(acc / n);
};

/** RMS loudness in dBFS. */
export function measureRmsDb(buf) {
  return toDb(rmsOf(buf));
}

/** Peak-to-RMS ratio in dB (crest factor). Compression lowers it, expansion/transients raise it. */
export function measureCrestFactorDb(buf) {
  let peak = 0;
  for (let i = 0; i < buf.length; i++) {
    const a = Math.abs(buf[i]);
    if (a > peak) peak = a;
  }
  return toDb(peak) - toDb(rmsOf(buf));
}

/**
 * Fundamental frequency via mean-removed rising-zero-crossing period averaging.
 * Crossings are linearly interpolated for sub-sample accuracy. Returns 0 when fewer than 2 cycles exist.
 */
export function estimateFundamentalHz(buf, sampleRate = 44100) {
  const n = buf.length;
  if (n < 2) return 0;
  let mean = 0;
  for (let i = 0; i < n; i++) mean += buf[i];
  mean /= n;
  const edges = [];
  let prev = buf[0] - mean;
  for (let i = 1; i < n; i++) {
    const cur = buf[i] - mean;
    if (prev < 0 && cur >= 0) edges.push(i - 1 + (-prev / (cur - prev)));
    prev = cur;
  }
  if (edges.length < 2) return 0;
  const periodSamples = (edges[edges.length - 1] - edges[0]) / (edges.length - 1);
  return sampleRate / periodSamples;
}

/** Ratio RMS(L - R) / RMS(L + R). 0 = mono, larger = wider. */
export function measureStereoWidth(left, right) {
  const n = Math.min(left.length, right.length);
  const side = new Float32Array(n);
  const mid = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    side[i] = left[i] - right[i];
    mid[i] = left[i] + right[i];
  }
  const midRms = rmsOf(mid);
  const sideRms = rmsOf(side);
  if (midRms < EPS) return sideRms < EPS ? 0 : Infinity;
  return sideRms / midRms;
}

/** RMS of (bufA - bufB) in dBFS. Near -100 dB or lower means sample-level parity. */
export function measureResidualDb(bufA, bufB) {
  const n = Math.min(bufA.length, bufB.length);
  if (!n) return toDb(0);
  let acc = 0;
  for (let i = 0; i < n; i++) {
    const d = bufA[i] - bufB[i];
    acc += d * d;
  }
  return toDb(Math.sqrt(acc / n));
}

/** Per-column visualizer envelope over w columns: max (peak) or mean of the telemetry profile. */
export function columnEnvelope(telemetry, w = 500, useMax = true) {
  const out = new Float32Array(w);
  for (let i = 0; i < w; i++) {
    const lo = Math.floor((i / w) * telemetry.length);
    const hi = Math.max(lo, Math.min(telemetry.length - 1, Math.floor(((i + 1) / w) * telemetry.length) - 1));
    let acc = 0;
    for (let j = lo; j <= hi; j++) acc = useMax ? Math.max(acc, telemetry[j]) : acc + telemetry[j];
    out[i] = useMax ? acc : acc / (hi - lo + 1);
  }
  return out;
}

/** Audio-side pitch per window: rising zero-crossings divided by window duration (Hz). */
export function windowFrequencyHz(buf, w, sr = 44100) {
  const out = new Float32Array(w);
  for (let i = 0; i < w; i++) {
    const lo = Math.floor((i / w) * buf.length);
    const hi = Math.floor(((i + 1) / w) * buf.length);
    let crossings = 0;
    for (let j = lo + 1; j < hi; j++) if (buf[j - 1] < 0 && buf[j] >= 0) crossings++;
    out[i] = crossings / ((hi - lo) / sr);
  }
  return out;
}

/** Pearson correlation coefficient of two equal-length series. */
export function pearson(a, b) {
  const n = a.length;
  let ma = 0;
  let mb = 0;
  for (let i = 0; i < n; i++) { ma += a[i]; mb += b[i]; }
  ma /= n;
  mb /= n;
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < n; i++) {
    const x = a[i] - ma;
    const y = b[i] - mb;
    num += x * y;
    da += x * x;
    db += y * y;
  }
  return num / Math.sqrt((da * db) || 1e-30);
}


/**
 * Hann-windowed magnitude spectrum via iterative radix-2 FFT (zero-padded to a power of two).
 * Returns the positive half-spectrum magnitudes and the bin width in Hz.
 */
export function magnitudeSpectrum(buf, sampleRate = 44100) {
  let size = 1;
  while (size < buf.length) size <<= 1;
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  const n = buf.length;
  for (let i = 0; i < n; i++) {
    re[i] = buf[i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / Math.max(1, n - 1)));
  }
  for (let i = 1, j = 0; i < size; i++) {
    let bit = size >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= size; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wRe = Math.cos(ang);
    const wIm = Math.sin(ang);
    const half = len >> 1;
    for (let i = 0; i < size; i += len) {
      let cRe = 1;
      let cIm = 0;
      for (let k = 0; k < half; k++) {
        const a = i + k;
        const b = a + half;
        const tRe = re[b] * cRe - im[b] * cIm;
        const tIm = re[b] * cIm + im[b] * cRe;
        re[b] = re[a] - tRe;
        im[b] = im[a] - tIm;
        re[a] += tRe;
        im[a] += tIm;
        const nRe = cRe * wRe - cIm * wIm;
        cIm = cRe * wIm + cIm * wRe;
        cRe = nRe;
      }
    }
  }
  const bins = size >> 1;
  const mags = new Float64Array(bins);
  for (let k = 0; k < bins; k++) mags[k] = Math.hypot(re[k], im[k]);
  return { mags, binHz: sampleRate / size };
}

/** Magnitude-weighted spectral centroid in Hz (DC excluded). 0 for silent buffers. */
export function spectralCentroidHz(buf, sampleRate = 44100) {
  const { mags, binHz } = magnitudeSpectrum(buf, sampleRate);
  let num = 0;
  let den = 0;
  for (let k = 1; k < mags.length; k++) {
    num += k * binHz * mags[k];
    den += mags[k];
  }
  return den > 0 ? num / den : 0;
}

/** Frequency (Hz) of the strongest spectral bin, DC excluded. 0 for silent buffers. */
export function spectralPeakHz(buf, sampleRate = 44100) {
  const { mags, binHz } = magnitudeSpectrum(buf, sampleRate);
  let best = 0;
  for (let k = 1; k < mags.length; k++) if (mags[k] > mags[best] || best === 0) best = k;
  return best * binHz;
}

