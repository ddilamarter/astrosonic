import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SOURCE_URL = 'https://gwosc.org/s/events/GW150914/GW150914_4_NR_waveform.txt';
const SAMPLE_COUNT = 1024;
const here = dirname(fileURLToPath(import.meta.url));
const OUT_PATH = resolve(here, '..', 'src', 'data', 'poc_gw150914.json');

const res = await fetch(SOURCE_URL);
console.log(`HTTP status: ${res.status} ${res.statusText}`);
if (res.status !== 200) {
  console.error('Expected HTTP 200 OK. Aborting.');
  process.exit(1);
}

const text = await res.text();
const byteSize = Buffer.byteLength(text, 'utf8');
const lines = text.split(/\r?\n/);
console.log(`Downloaded bytes: ${byteSize}`);
console.log(`Raw line count: ${lines.length}`);

const rows = [];
for (const line of lines) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) continue;
  const parts = trimmed.split(/[\s,]+/);
  if (parts.length < 2) continue;
  const t = Number(parts[0]);
  const h = Number(parts[1]);
  if (!Number.isFinite(t) || !Number.isFinite(h)) continue;
  rows.push([t, h]);
}
console.log(`Parsed numeric rows: ${rows.length}`);
if (rows.length < 2) {
  console.error('Not enough numeric rows parsed. Aborting.');
  process.exit(1);
}

// Core merger window: centered on peak |h|, covering final inspiral + ringdown.
let peak = 0;
for (let i = 1; i < rows.length; i++) {
  if (Math.abs(rows[i][1]) > Math.abs(rows[peak][1])) peak = i;
}
const n = rows.length;
const start = Math.max(0, peak - Math.floor(0.25 * n));
const end = Math.min(n, peak + Math.floor(0.1 * n) + 1);
const windowed = rows.slice(start, end).map((r) => r[1]);
console.log(`Peak index: ${peak}; window [${start}, ${end}) = ${windowed.length} samples`);

// Linear-interpolation resample
const resampled = new Array(SAMPLE_COUNT);
const last = windowed.length - 1;
for (let i = 0; i < SAMPLE_COUNT; i++) {
  const pos = (i * last) / (SAMPLE_COUNT - 1);
  const lo = Math.floor(pos);
  const hi = Math.min(lo + 1, last);
  const frac = pos - lo;
  resampled[i] = windowed[lo] * (1 - frac) + windowed[hi] * frac;
}

// Center and normalize to [-1, 1]
let min = Infinity;
let max = -Infinity;
for (const v of resampled) {
  if (v < min) min = v;
  if (v > max) max = v;
}
const mid = (max + min) / 2;
const half = (max - min) / 2 || 1;
const points = resampled.map((v) => Number(((v - mid) / half).toFixed(6)));

const payload = {
  id: 'gw-150914-real',
  name: 'GW150914 Binary Black Hole Merger (Real Telemetry)',
  sourceUrl: SOURCE_URL,
  status: 'VERIFIED_LIVE_HARVEST',
  rawLinesDownloaded: lines.length,
  sampleCount: points.length,
  points,
};

await mkdir(dirname(OUT_PATH), { recursive: true });
await writeFile(OUT_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');

console.log(`Output samples: ${points.length}`);
console.log(`Array min: ${Math.min(...points)}  max: ${Math.max(...points)}`);
console.log(`Wrote ${OUT_PATH}`);
