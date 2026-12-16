import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * JPL Horizons vector ephemeris for Venus (299): Sun-centred (500@10), 2020-01-01 to 2024-01-01 TDB, 1 d step.
 * Local CSV written from the Horizons API (VEC_TABLE=2, CSV_FORMAT=YES).
 * Path: EARTH_VENUS_HORIZONS_CSV env var, else ~/Downloads/earth_venus_horizons.csv.
 */
export const EARTH_VENUS_CSV_PATH = process.env.EARTH_VENUS_HORIZONS_CSV
  || path.join(os.homedir(), 'Downloads', 'earth_venus_horizons.csv');
export const EARTH_VENUS_N = 1024;
export const EARTH_VENUS_BODY_ID = '299';
export const EARTH_VENUS_COLUMN = 'x_km';
export const EARTH_VENUS_ARCHIVE_URL = 'https://ssd.jpl.nasa.gov/horizons/';
export const EARTH_VENUS_SPAN = 'JPL Horizons vectors 2020-01-01 to 2024-01-01 TDB, 1 d step, heliocentric (500@10)';

export function readEarthVenusCsv(file = EARTH_VENUS_CSV_PATH) {
  return fs.readFileSync(file, 'utf-8');
}

/**
 * Extracts the first n finite, non-blank values of one column for one body, in file order.
 * jd_tdb must be strictly increasing. No interpolation, extrapolation, or fill values.
 */
export function extractEarthVenusSeries(text, n = EARTH_VENUS_N, bodyId = EARTH_VENUS_BODY_ID, column = EARTH_VENUS_COLUMN) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
  const header = lines[0].split(',').map((s) => s.trim());
  const bi = header.indexOf('body_id');
  const ci = header.indexOf(column);
  const ji = header.indexOf('jd_tdb');
  const di = header.indexOf('calendar_date');
  if ([bi, ci, ji, di].some((i) => i < 0)) throw new Error('required CSV columns (body_id, jd_tdb, calendar_date, column) missing');
  const values = [];
  let rowsTotal = 0;
  let cleanRows = 0;
  let firstDate = null;
  let lastDate = null;
  let lastJd = -Infinity;
  for (const line of lines.slice(1)) {
    rowsTotal++;
    const c = line.split(',').map((s) => s.trim());
    if (c[bi] !== bodyId) continue;
    const raw = c[ci];
    const jd = Number(c[ji]);
    if (raw === undefined || raw === '' || !Number.isFinite(Number(raw)) || !Number.isFinite(jd)) continue;
    if (jd <= lastJd) throw new Error(`jd_tdb not strictly increasing at data row ${rowsTotal}`);
    lastJd = jd;
    cleanRows++;
    if (values.length < n) {
      values.push(Number(raw));
      const date = c[di].replace(/^"|"$/g, '');
      if (firstDate === null) firstDate = date;
      lastDate = date;
    }
  }
  if (values.length < n) throw new Error(`only ${values.length} clean finite rows for body ${bodyId} (need ${n})`);
  return { values, rowsTotal, cleanRows, firstDate, lastDate };
}

/** Min-max normalises to [0, 1] over the extracted window and rounds like the harvester does. */
export function minMax01(v) {
  let lo = Infinity;
  let hi = -Infinity;
  for (const p of v) {
    if (p < lo) lo = p;
    if (p > hi) hi = p;
  }
  if (!(hi > lo)) throw new Error('degenerate window: max equals min');
  return v.map((p) => Number(((p - lo) / (hi - lo)).toFixed(6)) + 0);
}

/** Applies the observed_archive ingest to a res-earth-venus registry entry (mutates in place). */
export function applyEarthVenusEntry(entry, text) {
  const ex = extractEarthVenusSeries(text);
  const points = minMax01(ex.values);
  if (points.length !== EARTH_VENUS_N || !points.every((p) => Number.isFinite(p) && p >= 0 && p <= 1)) {
    throw new Error('normalised Venus x_km invalid');
  }
  entry.points = points;
  entry.dataOrigin = 'observed_archive';
  entry.metrics.isAuthenticTelemetry = true;
  entry.metrics.sampleCount = EARTH_VENUS_N;
  entry.metrics.valueRange = [0, 1];
  entry.provenance.instrument = `Venus (NAIF 299) X_km heliocentric state vector; ${EARTH_VENUS_SPAN}`;
  entry.provenance.observationDate = `2020-01-01 to 2024-01-01 TDB, 1 d step; first ${EARTH_VENUS_N} clean rows ${ex.firstDate} to ${ex.lastDate}`;
  entry.provenance.archiveUrl = EARTH_VENUS_ARCHIVE_URL;
  return ex;
}
