// Pure prep pipeline for the L4-CND-SAN sanitizer bench. No React, no audio.

export const BPM = 120;
export const BEAT_SEC = 60 / BPM;
export const BAR_SEC = BEAT_SEC * 4;

export const OCTAVES = ['SUB', 'BAS', 'MID', 'HI'];
export const OCTAVE_BASE_HZ = { SUB: 55, BAS: 110, MID: 220, HI: 440 };
export const PLAY_LENGTHS = [1, 2, 4, 8];

export const DEFAULT_PARAMS = Object.freeze({
  column: null,
  octave: 'MID',
  bars: 2,
  autoLevelOn: false,
  autoLevel: 0.5,
  removeSpikes: false,
  flipDips: false,
  slewMs: 0,
  floorHz: 320,
  ceilHz: 1280,
  gate: false
});

/** Gate threshold (control value 0..1) below which the voice is silenced when gate is on. */
export { GATE_LEVEL } from '../../../dsp/conditioning.js';

/** Control value (0..1) -> frequency, log-interpolated between floorHz and ceilHz. */
export function valueToHzRange(value, floorHz, ceilHz) {
  const t = Math.min(1, Math.max(0, value));
  return floorHz * Math.pow(ceilHz / floorHz, t);
}

/** Count samples, nulls and detect dead (flatline / empty) channels. */
export function analyzeColumn(values) {
  const list = Array.isArray(values) ? values : [];
  const valid = list.filter((v) => typeof v === 'number' && Number.isFinite(v));
  const nulls = list.length - valid.length;
  if (valid.length < 2) return { count: list.length, nulls, silent: true, min: 0, max: 0 };
  let min = Infinity;
  let max = -Infinity;
  for (const v of valid) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return { count: list.length, nulls, silent: max - min < 1e-12, min, max };
}

/** Replace nulls with the previous valid value (back-filled at the head). */
export function fillNulls(values) {
  const list = Array.isArray(values) ? values : [];
  const firstValid = list.find((v) => typeof v === 'number' && Number.isFinite(v));
  let last = firstValid === undefined ? 0 : firstValid;
  return list.map((v) => {
    if (typeof v === 'number' && Number.isFinite(v)) {
      last = v;
      return v;
    }
    return last;
  });
}

function minMaxNormalize(values) {
  let min = Infinity;
  let max = -Infinity;
  for (const v of values) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const span = max - min;
  if (!values.length || span < 1e-12) return values.map(() => 0);
  return values.map((v) => (v - min) / span);
}

/** Raw trace normalised 0..1 with nulls filled (the "ORIGINAL" signal). */
export function rawTrace(values) {
  return minMaxNormalize(fillNulls(values));
}

/** Full prep chain -> 0..1 control signal. Dead channels return flat zeros. */
export function prepare(values, params) {
  const p = { ...DEFAULT_PARAMS, ...(params || {}) };
  const info = analyzeColumn(values);
  const filled = fillNulls(values);
  if (info.silent || filled.length === 0) return filled.map(() => 0);

  let v = filled;
  if (p.removeSpikes) {
    const mean = v.reduce((a, b) => a + b, 0) / v.length;
    const variance = v.reduce((a, b) => a + (b - mean) * (b - mean), 0) / v.length;
    const sigma = Math.sqrt(variance);
    if (sigma > 0) {
      const lo = mean - 3 * sigma;
      const hi = mean + 3 * sigma;
      v = v.map((x) => Math.min(hi, Math.max(lo, x)));
    }
  }

  let n = minMaxNormalize(v);
  const spread = p.autoLevelOn ? 0.4 + 0.6 * Math.min(1, Math.max(0, p.autoLevel)) : 0.4;
  n = n.map((x) => 0.5 + (x - 0.5) * spread);

  if (p.flipDips) n = n.map((x) => 1 - x);

  if (p.slewMs > 0 && n.length > 1) {
    const dtMs = (p.bars * BAR_SEC * 1000) / n.length;
    const alpha = 1 - Math.exp(-dtMs / p.slewMs);
    const out = new Array(n.length);
    out[0] = n[0];
    for (let i = 1; i < n.length; i++) out[i] = out[i - 1] + alpha * (n[i] - out[i - 1]);
    n = out;
  }
  return n;
}

/** Control value (0..1) -> frequency across a two-octave span above the base. */
export function valueToHz(value, octave) {
  const base = OCTAVE_BASE_HZ[octave] || OCTAVE_BASE_HZ.MID;
  return base * Math.pow(2, 2 * Math.min(1, Math.max(0, value)));
}

/** Parse CSV text into { columns: { name: (number|null)[] } } keeping numeric columns only. */
export function parseCsv(text) {
  const lines = String(text || '').split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return { columns: {} };
  const headers = lines[0].split(',').map((h) => h.trim());
  const cols = headers.map(() => []);
  for (let r = 1; r < lines.length; r++) {
    const cells = lines[r].split(',');
    headers.forEach((_, c) => {
      const raw = (cells[c] ?? '').trim();
      const num = raw === '' ? NaN : Number(raw);
      cols[c].push(Number.isFinite(num) ? num : null);
    });
  }
  const columns = {};
  headers.forEach((h, c) => {
    if (cols[c].some((v) => v !== null)) columns[h || `col_${c + 1}`] = cols[c];
  });
  return { columns };
}
