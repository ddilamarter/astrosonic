/**
 * HEASARC hubbleudf catalog (HST ACS/WFC3 Ultra Deep Field), F850LP AB magnitude column `zmag`, read from a local CSV.
 * Filters: empty cells, non-finite values, and zmag >= 50 (removes the 99 fill values). The VOTable null sentinel
 * (-32768) belongs to the sextractor_flags column and never reaches zmag.
 * Keeps the first 1,024 clean points in CSV row order. No interpolation or extrapolation; values are min-max normalized to [0, 1].
 * Fewer than 1,024 clean points -> throws. The series is relative F850LP brightness, not redshift.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const HUDF_N = 1024;
export const HUDF_ZMAG_FILL_MIN = 50;
export const HUDF_ARCHIVE_URL = 'https://heasarc.gsfc.nasa.gov/xamin/vo/tap/sync?REQUEST=doQuery&LANG=ADQL&FORMAT=votable&QUERY=SELECT+*+FROM+hubbleudf';
export const HUDF_CSV_FILE = process.env.HUDF_CATALOG_CSV || path.join(os.homedir(), 'Downloads', 'hudf_catalog.csv');

/** Reads the local hubbleudf CSV and returns { points, header, filteredCount, totalRows, lo, hi }. Throws on any failure. */
export function promoteHudfZmagFromCsv(filePath) {
  const lines = fs.readFileSync(filePath, 'utf-8').split(/\r?\n/).filter((l) => l.length > 0);
  const header = lines[0].split(',');
  const zi = header.indexOf('zmag');
  if (zi < 0) throw new Error('zmag column not found');
  const totalRows = lines.length - 1;
  const clean = [];
  for (let r = 1; r < lines.length; r++) {
    const cell = lines[r].split(',')[zi];
    if (cell === undefined || cell.trim() === '') continue;
    const v = Number(cell);
    if (!Number.isFinite(v)) continue;
    if (v >= HUDF_ZMAG_FILL_MIN) continue;
    clean.push(v);
  }
  if (clean.length < HUDF_N) throw new Error(`only ${clean.length} clean zmag points (need ${HUDF_N})`);
  const sel = clean.slice(0, HUDF_N);
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of sel) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  if (!(hi > lo)) throw new Error('zmag values have zero range');
  const points = sel.map((v) => Number(((v - lo) / (hi - lo)).toFixed(6)) + 0);
  if (points.length !== HUDF_N || !points.every((p) => Number.isFinite(p) && p >= 0 && p <= 1)) {
    throw new Error('normalized zmag invalid');
  }
  return { points, header, filteredCount: clean.length, totalRows, lo, hi };
}

/** Writes the observed_archive provenance and points onto an existing cosmo-hudf-z registry entry. */
export function applyHudfZmagEntry(entry, { points, filteredCount, totalRows, lo, hi }) {
  entry.name = 'Hubble Ultra Deep Field F850LP Magnitudes (HEASARC hubbleudf, 1,024 Sources)';
  entry.provenance.observatory = 'Hubble Space Telescope (NASA/ESA), via NASA HEASARC';
  entry.provenance.instrument = 'ACS and WFC3 Ultra Deep Field imaging, F850LP AB magnitude (zmag, isophotally matched)';
  entry.provenance.observationDate = 'HUDF/XDF, 2003-2012 (HEASARC hubbleudf catalog)';
  entry.provenance.archiveUrl = HUDF_ARCHIVE_URL;
  entry.provenance.scienceBlurb = `Real HEASARC hubbleudf catalog F850LP AB magnitudes (zmag). Of ${totalRows} catalogue rows, ${filteredCount} have finite zmag below ${HUDF_ZMAG_FILL_MIN} after removing empty cells and the zmag = 99 fill values. The first 1,024 of these in catalogue row order are min-max normalized to 0 to 1 (raw range ${lo.toFixed(4)} to ${hi.toFixed(4)} mag) without interpolation. This series is relative source brightness, not redshift, so it does not measure cosmic star formation history.`;
  entry.metrics.domainUnit = 'Source index (relative F850LP brightness, 0 to 1)';
  entry.metrics.isAuthenticTelemetry = true;
  entry.dataOrigin = 'observed_archive';
  entry.points = points;
}
