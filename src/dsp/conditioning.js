/**
 * Pre-Induction Conditioning Bench: shared, pure utilities.
 *
 * Imported by the Ingest Lab UI (conditioned trace + induction), ScratchpadSynth (audition) and
 * SynthEngine (Track 1 playback) so all three derive pitch from the exact same math (audio parity).
 *
 * recipe = { detrend: boolean, smoothing: 1|3|7|15, contrast: 1..8, register: 'sub'|'bass'|'mid'|'treble'|'shimmer'
 *            (legacy 'baritone' -> 'mid', 'high' -> 'shimmer'),
 *            quantize: 'continuous'|'chromatic'|'pentatonic' }
 * `smoothing` is the odd moving-average window size in samples (1 = Off).
 */

export const DEFAULT_RECIPE = Object.freeze({
  detrend: false,
  smoothing: 1,
  contrast: 1,
  register: 'sub',
  quantize: 'continuous'
});

// 5-tier register ladder: each spans two octaves (base .. base * 4). Legacy ids are aliased.
const REGISTER_BASE_HZ = { sub: 30, bass: 60, mid: 120, treble: 250, shimmer: 500 };
const REGISTER_ALIASES = { baritone: 'mid', high: 'shimmer' };
const PENTATONIC_STEPS = [0, 3, 5, 7, 10, 12]; // minor pentatonic + octave wrap

function median(arr) {
  const n = arr.length;
  if (n === 0) return 0.5;
  const sorted = Float64Array.from(arr).sort();
  const mid = n >> 1;
  return n % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Applies detrend -> smoothing -> contrast to a normalised [0,1] vector. Returns a new Float32Array in [0,1]. */
export function applyConditioning(rawPoints, recipe) {
  const r = { ...DEFAULT_RECIPE, ...(recipe || {}) };
  const n = rawPoints ? rawPoints.length : 0;
  if (n === 0) return new Float32Array(0);

  let cur = Float64Array.from(rawPoints);

  // 1) Detrend: least-squares line y = m*x + b removed, residual re-centred on 0.5.
  if (r.detrend && n > 1) {
    let sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (let i = 0; i < n; i++) {
      sx += i; sy += cur[i]; sxx += i * i; sxy += i * cur[i];
    }
    const denom = n * sxx - sx * sx;
    const m = denom !== 0 ? (n * sxy - sx * sy) / denom : 0;
    const b = (sy - m * sx) / n;
    for (let i = 0; i < n; i++) cur[i] = cur[i] - (m * i + b) + 0.5;
    cur = renormalizeIfOutOfRange(cur);
  }

  // 2) Jitter smoothing: centred moving average (window = smoothing, edges use the available samples).
  const win = Math.max(1, Math.floor(Number(r.smoothing) || 1));
  if (win > 1 && n > 1) {
    const half = (win - 1) >> 1;
    const prefix = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) prefix[i + 1] = prefix[i] + cur[i];
    const sm = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const lo = Math.max(0, i - half);
      const hi = Math.min(n - 1, i + half);
      sm[i] = (prefix[hi + 1] - prefix[lo]) / (hi - lo + 1);
    }
    cur = sm;
  }

  // 3) Dynamic contrast: scale deviations around the median (1x..8x), clamped to [0,1].
  const factor = Math.min(8, Math.max(1, Number(r.contrast) || 1));
  const med = median(cur);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    out[i] = Math.min(1.0, Math.max(0.0, 0.5 + (cur[i] - med) * factor));
  }
  return out;
}

// Min-max rescale into [0,1] only when the vector escaped that range (preserves in-range data).
function renormalizeIfOutOfRange(v) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < v.length; i++) { if (v[i] < lo) lo = v[i]; if (v[i] > hi) hi = v[i]; }
  if (lo >= 0 && hi <= 1) return v;
  const span = hi - lo;
  if (!(span > 0)) return v.map(() => 0.5);
  return v.map((x) => (x - lo) / span);
}

/** Maps a conditioned value v in [0,1] to Hz via register base + quantization. */
export function conditionedValueToHz(v, recipe, tonicFreq = null) {
  const register = (recipe && recipe.register) || DEFAULT_RECIPE.register;
  const quantize = (recipe && recipe.quantize) || DEFAULT_RECIPE.quantize;
  let base = REGISTER_BASE_HZ[REGISTER_ALIASES[register] || register] || REGISTER_BASE_HZ.sub;
  // Harmonic key anchoring: root = tonic transposed to the octave nearest the register base.
  if (typeof tonicFreq === 'number' && tonicFreq > 0 && isFinite(tonicFreq)) {
    const octShift = Math.round(Math.log2(base / tonicFreq));
    base = tonicFreq * Math.pow(2, octShift);
  }
  const f = base * Math.pow(2, 2 * v);

  if (quantize === 'chromatic') {
    return 440 * Math.pow(2, Math.round(12 * Math.log2(f / 440)) / 12);
  }
  if (quantize === 'pentatonic') {
    const semis = 12 * Math.log2(f / base); // 0..24 above the register root
    const octave = Math.floor(semis / 12);
    const rem = semis - octave * 12;
    let best = PENTATONIC_STEPS[0];
    for (let i = 1; i < PENTATONIC_STEPS.length; i++) {
      if (Math.abs(PENTATONIC_STEPS[i] - rem) < Math.abs(best - rem)) best = PENTATONIC_STEPS[i];
    }
    return base * Math.pow(2, (octave * 12 + best) / 12);
  }
  return f;
}
