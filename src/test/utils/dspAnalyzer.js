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
