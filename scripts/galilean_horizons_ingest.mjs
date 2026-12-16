import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * JPL Horizons vector ephemeris for Io, Europa and Ganymede: Jupiter-centred (500@599), ecliptic ICRF,
 * 2026-01-01 to 2029-04-01 TDB, 1 d step. Local CSV written from the Horizons API.
 * Path: GALILEAN_HORIZONS_CSV env var, else ~/Downloads/galilean_horizons.csv.
 */
export const GALILEAN_CSV_PATH = process.env.GALILEAN_HORIZONS_CSV
  || path.join(os.homedir(), 'Downloads', 'galilean_horizons.csv');
export const GALILEAN_N = 1024;
export const GALILEAN_BODY_ID = '501';
export const GALILEAN_COLUMN = 'X_km';
export const GALILEAN_ARCHIVE_URL = 'https://ssd.jpl.nasa.gov/horizons/';
export const GALILEAN_SPAN = 'JPL Horizons vectors 2026-01-01 to 2029-04-01 TDB, 1 d step, Jupiter-centred (500@599), ecliptic ICRF';

export function readGalileanCsv(file = GALILEAN_CSV_PATH) {
  return fs.readFileSync(file, 'utf-8');
}

/**
 * Extracts the first n finite, non-blank values of one column for one body, in file order.
 * JDTDB must be strictly increasing. No interpolation, extrapolation, or fill values.
 */
export function extractGalileanSeries(text, n = GALILEAN_N, bodyId = GALILEAN_BODY_ID, column = GALILEAN_COLUMN) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
  const header = lines[0].split(',').map((s) => s.trim());
  const bi = header.indexOf('body_id');
  const ci = header.indexOf(column);
  const ji = header.indexOf('JDTDB');
  const di = header.indexOf('CalendarDate');
  if ([bi, ci, ji, di].some((i) => i < 0)) throw new Error('required CSV columns (body_id, JDTDB, CalendarDate, column) missing');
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
    if (jd <= lastJd) throw new Error(`JDTDB not strictly increasing at data row ${rowsTotal}`);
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

/** Applies the observed_archive ingest to a res-galilean registry entry (mutates in place). */
export function applyGalileanEntry(entry, text) {
  const ex = extractGalileanSeries(text);
  const points = minMax01(ex.values);
  if (points.length !== GALILEAN_N || !points.every((p) => Number.isFinite(p) && p >= 0 && p <= 1)) {
    throw new Error('normalised Io X_km invalid');
  }
  entry.points = points;
  entry.dataOrigin = 'observed_archive';
  entry.metrics.isAuthenticTelemetry = true;
  entry.metrics.sampleCount = GALILEAN_N;
  entry.metrics.valueRange = [0, 1];
  entry.provenance.instrument = `Io (NAIF 501) X_km geometric state vector; ${GALILEAN_SPAN}`;
  entry.provenance.observationDate = `Horizons request 2026-01-01 to 2029-04-01 TDB, 1 d step; used ephemeris span ${ex.firstDate} to ${ex.lastDate} TDB (first ${GALILEAN_N} clean rows)`;
  entry.provenance.archiveUrl = GALILEAN_ARCHIVE_URL;
  return ex;
}
