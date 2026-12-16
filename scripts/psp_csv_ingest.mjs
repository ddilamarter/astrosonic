import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** Parker Solar Probe FIELDS RTN magnetometer, CDAWeb HAPI 2.0 CSV (2018-11-05 12:00-13:00 UTC). */
export const PSP_HAPI_URL = 'https://cdaweb.gsfc.nasa.gov/hapi/data?id=PSP_FLD_L2_MAG_RTN_4_SA_PER_CYC&parameters=psp_fld_l2_mag_RTN_4_Sa_per_Cyc&time.min=2018-11-05T12:00:00Z&time.max=2018-11-05T13:00:00Z&include=header';
export const PSP_CSV_PATH = process.env.PSP_HAPI_CSV || path.join(os.homedir(), 'Downloads', 'psp_switchbacks_mag_rtn.csv');
export const PSP_N = 1024;
const FILL_LIMIT = 1e20;

/**
 * Parses the headerless HAPI CSV body. Skips '#' metadata lines and any row whose
 * timestamp or B_R/B_T/B_N values are not finite or whose |value| >= 1e20 (CDAWeb fill).
 * Returns the first n clean rows (contiguous, no interpolation) as |B| magnitudes.
 */
export function extractPspMagnitudes(text, n = PSP_N) {
  const mags = [];
  let rowsTotal = 0;
  let cleanRows = 0;
  let firstTime = null;
  let lastTime = null;
  for (const line of text.split(/\r?\n/)) {
    if (line.trim() === '' || line.startsWith('#')) continue;
    rowsTotal++;
    const c = line.split(',');
    if (c.length !== 4 || c[0].trim() === '') continue;
    if (!Number.isFinite(Date.parse(c[0]))) continue;
    if (c.slice(1).some((s) => s.trim() === '')) continue;
    const [br, bt, bn] = c.slice(1).map(Number);
    if (![br, bt, bn].every((v) => Number.isFinite(v) && Math.abs(v) < FILL_LIMIT)) continue;
    cleanRows++;
    if (mags.length < n) {
      mags.push(Math.sqrt(br * br + bt * bt + bn * bn));
      if (firstTime === null) firstTime = c[0];
      lastTime = c[0];
    }
  }
  if (mags.length < n) throw new Error(`only ${mags.length} clean finite rows (need ${n})`);
  return { mags, rowsTotal, cleanRows, firstTime, lastTime };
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

/** Applies the observed_archive ingest to a sol-parker-sw registry entry (mutates in place). */
export function applyPspEntry(entry, text) {
  const ex = extractPspMagnitudes(text, PSP_N);
  const points = minMax01(ex.mags);
  if (points.length !== PSP_N || !points.every((p) => Number.isFinite(p) && p >= 0 && p <= 1)) {
    throw new Error('normalised Parker |B| invalid');
  }
  entry.points = points;
  entry.dataOrigin = 'observed_archive';
  entry.metrics.isAuthenticTelemetry = true;
  entry.metrics.sampleCount = PSP_N;
  entry.metrics.valueRange = [0, 1];
  entry.provenance.observationDate = `2018-11-05T12:00:00Z to 2018-11-05T13:00:00Z (Encounter 1); first ${PSP_N} clean rows ${ex.firstTime} to ${ex.lastTime}`;
  entry.provenance.archiveUrl = PSP_HAPI_URL;
  return ex;
}

export function readPspCsv(file = PSP_CSV_PATH) {
  return fs.readFileSync(file, 'utf-8');
}
