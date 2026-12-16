import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readFitsBinTable } from './fits_reader.mjs';

/** K2 Campaign 12 long-cadence light curve for TRAPPIST-1 (EPIC 246199087), local MAST download. */
export const K2_TRAPPIST_FITS_PATH = process.env.K2_TRAPPIST_LC
  || path.join(os.homedir(), 'Downloads', 'trappist1_k2_c12_llc.fits');
export const K2_TRAPPIST_N = 1024;
export const K2_TRAPPIST_ARCHIVE_URL = 'https://mast.stsci.edu/api/v0.1/Download/file?uri=mast:K2/url/missions/k2/lightcurves/c12/246100000/99000/ktwo246199087-c12_llc.fits';

/**
 * Reads the LIGHTCURVE BINTABLE, keeps rows where TIME and PDCSAP_FLUX are both finite
 * (no interpolation or extrapolation), and returns the first n in cadence order.
 */
export function extractK2PdcsapFlux(buf, n = K2_TRAPPIST_N) {
  const { columns, nrows } = readFitsBinTable(buf, 'LIGHTCURVE');
  const time = columns.TIME;
  const flux = columns.PDCSAP_FLUX;
  if (!time || !flux) throw new Error('LIGHTCURVE missing TIME or PDCSAP_FLUX column');
  const values = [];
  let qualifying = 0;
  let firstTime = null;
  let lastTime = null;
  for (let r = 0; r < nrows; r++) {
    if (!Number.isFinite(time[r]) || !Number.isFinite(flux[r])) continue;
    qualifying++;
    if (values.length < n) {
      values.push(flux[r]);
      if (firstTime === null) firstTime = time[r];
      lastTime = time[r];
    }
  }
  if (values.length < n) throw new Error(`only ${values.length} finite TIME+PDCSAP_FLUX rows (need ${n})`);
  return { values, nrows, qualifying, firstTime, lastTime };
}

/** Min-max normalises to [0, 1] and rounds like the harvester does. */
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

export function readK2TrappistFits(file = K2_TRAPPIST_FITS_PATH) {
  return fs.readFileSync(file);
}

/** Applies the observed_archive ingest to a res-trappist-chain registry entry (mutates in place). */
export function applyK2TrappistEntry(entry, buf) {
  const ex = extractK2PdcsapFlux(buf, K2_TRAPPIST_N);
  const points = minMax01(ex.values);
  if (points.length !== K2_TRAPPIST_N || !points.every((p) => Number.isFinite(p) && p >= 0 && p <= 1)) {
    throw new Error('normalised K2 PDCSAP_FLUX invalid');
  }
  entry.points = points;
  entry.dataOrigin = 'observed_archive';
  entry.metrics.isAuthenticTelemetry = true;
  entry.metrics.sampleCount = K2_TRAPPIST_N;
  entry.metrics.domainUnit = 'Normalised PDCSAP flux (cadence order)';
  entry.metrics.valueRange = [0, 1];
  entry.provenance.observatory = 'NASA Kepler/K2 Mission (Campaign 12), via STScI MAST';
  entry.provenance.instrument = 'Kepler photometer, K2 long-cadence (29.4 min) PDCSAP_FLUX, EPIC 246199087 (TRAPPIST-1)';
  entry.provenance.observationDate = `K2 Campaign 12, BTJD ${ex.firstTime.toFixed(4)} to ${ex.lastTime.toFixed(4)}; first ${K2_TRAPPIST_N} finite TIME+PDCSAP_FLUX cadences of ${ex.qualifying} qualifying of ${ex.nrows}`;
  entry.provenance.archiveUrl = K2_TRAPPIST_ARCHIVE_URL;
  return ex;
}
