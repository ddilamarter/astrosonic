/**
 * HD 209458 (TIC 420814525) TESS Sector 56 2-min SPOC light curve, read from a local FITS file.
 * Identity is checked against the FITS header (TICID, SECTOR, RA_OBJ/DEC_OBJ vs HD 209458).
 * Keeps the first 1,024 cadences, in file order, where QUALITY === 0 and TIME and PDCSAP_FLUX are finite.
 * No interpolation or extrapolation; values are min-max normalized to [0, 1]. Fewer than 1,024 -> throws.
 */
import fs from 'node:fs';
import { readFitsHeader, readFitsBinTable } from './fits_reader.mjs';

export const HD209458_N = 1024;
export const HD209458_TIC = 420814525;
export const HD209458_SECTOR = 56;
export const HD209458_ARCHIVE_URL = 'https://mast.stsci.edu/api/v0.1/Download/file?uri=mast:TESS/product/tess2022244194134-s0056-0000000420814525-0243-s_lc.fits';
const HD209458_RA_DEG = 330.79488644388;
const HD209458_DEC_DEG = 18.88431927594;

/** Reads the local TESS light curve and returns { points, header, t0, t1 }. Throws on any identity or data failure. */
export function promoteHd209458bFromTess(filePath) {
  const buf = fs.readFileSync(filePath);
  const { header } = readFitsHeader(buf, 0);
  if (header.TICID !== HD209458_TIC) throw new Error(`TICID ${header.TICID} is not ${HD209458_TIC}`);
  if (header.SECTOR !== HD209458_SECTOR) throw new Error(`SECTOR ${header.SECTOR} is not ${HD209458_SECTOR}`);
  if (Math.abs(header.RA_OBJ - HD209458_RA_DEG) > 0.001 || Math.abs(header.DEC_OBJ - HD209458_DEC_DEG) > 0.001) {
    throw new Error('header RA/Dec do not match HD 209458');
  }
  const table = readFitsBinTable(buf, 'LIGHTCURVE');
  const time = table.columns.TIME || [];
  const pdcsap = table.columns.PDCSAP_FLUX || [];
  const quality = table.columns.QUALITY || [];
  const flux = [];
  let t0 = null;
  let t1 = null;
  for (let i = 0; i < table.nrows && flux.length < HD209458_N; i++) {
    if (quality[i] === 0 && Number.isFinite(time[i]) && Number.isFinite(pdcsap[i])) {
      flux.push(pdcsap[i]);
      if (t0 === null) t0 = time[i];
      t1 = time[i];
    }
  }
  if (flux.length < HD209458_N) throw new Error(`only ${flux.length} finite QUALITY=0 TIME/PDCSAP_FLUX cadences (need ${HD209458_N})`);
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of flux) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  if (!(hi > lo)) throw new Error('PDCSAP_FLUX has zero range');
  const points = flux.map((v) => Number(((v - lo) / (hi - lo)).toFixed(6)) + 0);
  if (points.length !== HD209458_N || !points.every((p) => Number.isFinite(p) && p >= 0 && p <= 1)) {
    throw new Error('normalized PDCSAP_FLUX invalid');
  }
  return { points, header, t0, t1 };
}

/** Writes the observed_archive provenance and points onto an existing exo-hd209458b registry entry. */
export function applyHd209458bEntry(entry, { points, header, t0, t1 }) {
  entry.name = `HD 209458 TESS Sector 56 PDCSAP Flux (TIC ${HD209458_TIC})`;
  entry.provenance.observatory = 'TESS (NASA)';
  entry.provenance.instrument = 'TESS 2-min SPOC light curve, PDCSAP_FLUX';
  entry.provenance.observationDate = `TESS Sector 56, ${String(header['DATE-OBS']).slice(0, 10)} to ${String(header['DATE-END']).slice(0, 10)} (BTJD ${t0.toFixed(3)}-${t1.toFixed(3)})`;
  entry.provenance.archiveUrl = HD209458_ARCHIVE_URL;
  entry.provenance.scienceBlurb = 'Real TESS Sector 56 two-minute SPOC PDCSAP flux for HD 209458 (TIC 420814525, Tmag 7.13), taken from the TESS light curve FITS file. The first 1,024 cadences with QUALITY 0 and finite time and flux are min-max normalized to 0 to 1 without interpolation. This is host-star photometry: no phase folding or planetary transit isolation was applied.';
  entry.metrics.domainUnit = 'Cadence index (0 to 1)';
  entry.metrics.isAuthenticTelemetry = true;
  entry.dataOrigin = 'observed_archive';
  entry.points = points;
}
