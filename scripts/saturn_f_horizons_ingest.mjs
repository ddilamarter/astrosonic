import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * JPL Horizons vector ephemeris for Prometheus (616) relative to the Saturn barycentre (500@699):
 * 2020-01-01 to 2025-01-01 TDB, 1 d step, VEC_TABLE=2, CSV_FORMAT=YES, endpoint ssd.jpl.nasa.gov/api/horizons.api.
 * Path: SATURN_F_HORIZONS_CSV env var, else ~/Downloads/saturn_f_horizons.csv.
 */
export const SATURN_F_CSV_PATH = process.env.SATURN_F_HORIZONS_CSV
  || path.join(os.homedir(), 'Downloads', 'saturn_f_horizons.csv');
export const SATURN_F_N = 1024;
export const SATURN_F_COLUMN = 'X';
export const SATURN_F_ARCHIVE_URL = 'https://ssd.jpl.nasa.gov/horizons/';
export const SATURN_F_SPAN = 'JPL Horizons Prometheus (616) X_km vector ephemeris, 2020-01-01 to 2025-01-01 TDB, 1 d step, Saturn-barycentre-centred (500@699)';

export function readSaturnFCsv(file = SATURN_F_CSV_PATH) {
  return fs.readFileSync(file, 'utf-8');
}

/**
 * Extracts the first n finite, non-blank values of one column, in file order.
 * JDTDB must be strictly increasing. No interpolation, extrapolation, or fill values.
 */
export function extractSaturnFSeries(text, n = SATURN_F_N, column = SATURN_F_COLUMN) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
  const header = lines[0].split(',').map((s) => s.trim());
  const ci = header.indexOf(column);
  const ji = header.indexOf('JDTDB');
  const di = header.indexOf('CalDate');
  if ([ci, ji, di].some((i) => i < 0)) throw new Error('required CSV columns (JDTDB, CalDate, column) missing');
  const values = [];
  let rowsTotal = 0;
  let cleanRows = 0;
  let firstDate = null;
  let lastDate = null;
  let lastJd = -Infinity;
  for (const line of lines.slice(1)) {
    rowsTotal++;
    const c = line.split(',').map((s) => s.trim());
    const raw = c[ci];
    const jd = Number(c[ji]);
    if (raw === undefined || raw === '' || !Number.isFinite(Number(raw)) || !Number.isFinite(jd)) continue;
    if (jd <= lastJd) throw new Error(`JDTDB not strictly increasing at data row ${rowsTotal}`);
    lastJd = jd;
    cleanRows++;
    if (values.length < n) {
      values.push(Number(raw));
      const date = c[di].replace(/^A\.D\. /, '').replace(/\s+\d{2}:\d{2}:\d{2}\.\d+$/, '');
      if (firstDate === null) firstDate = date;
      lastDate = date;
    }
  }
  if (values.length < n) throw new Error(`only ${values.length} clean finite rows (need ${n})`);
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

/** Applies the observed_archive ingest to a res-saturn-f registry entry (mutates in place). */
export function applySaturnFEntry(entry, text) {
  const ex = extractSaturnFSeries(text);
  const points = minMax01(ex.values);
  if (points.length !== SATURN_F_N || !points.every((p) => Number.isFinite(p) && p >= 0 && p <= 1)) {
    throw new Error('normalised Prometheus X_km invalid');
  }
  entry.points = points;
  entry.dataOrigin = 'observed_archive';
  entry.metrics.isAuthenticTelemetry = true;
  entry.metrics.sampleCount = SATURN_F_N;
  entry.metrics.valueRange = [0, 1];
  entry.provenance.observatory = 'JPL Horizons System';
  entry.provenance.instrument = `Prometheus (NAIF 616) X_km geometric state vector; ${SATURN_F_SPAN}`;
  entry.provenance.observationDate = `2020-01-01 to 2025-01-01 TDB, 1 d step; first ${SATURN_F_N} clean rows ${ex.firstDate} to ${ex.lastDate}`;
  entry.provenance.archiveUrl = SATURN_F_ARCHIVE_URL;
  return ex;
}
