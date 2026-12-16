/**
 * SkyView HI4PI (NHI) 64x64 column-density cutout centred on M31 (RA 10.6847, Dec 41.2687), read from a local FITS file.
 * Header is checked for BITPIX -32, NAXIS 2, 64x64, no BSCALE/BZERO, SURVEY HI4PI and CRVAL matching M31.
 * Keeps the first 1,024 finite pixels in FITS storage order (row-major, NAXIS1 fastest).
 * No interpolation or extrapolation; values are min-max normalized to [0, 1]. Fewer than 1,024 finite pixels -> throws.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readFitsHeader } from './fits_reader.mjs';

export const M31_HI_N = 1024;
export const M31_RA_DEG = 10.6847;
export const M31_DEC_DEG = 41.2687;
export const M31_HI4PI_ARCHIVE_URL = 'https://skyview.gsfc.nasa.gov/current/cgi/runquery.pl?Position=10.6847%2C+41.2687&Survey=HI4PI&Pixels=64%2C64&Return=FITS';
export const M31_HI4PI_FILE = process.env.M31_HI4PI_FITS || path.join(os.homedir(), 'Downloads', 'm31_hi4pi.fits');

/** Reads the local SkyView HI4PI FITS cutout and returns { points, header, finiteTotal, lo, hi }. Throws on any identity or data failure. */
export function promoteM31Hi4piFromFits(filePath) {
  const buf = fs.readFileSync(filePath);
  const { header, dataStart } = readFitsHeader(buf, 0);
  if (header.BITPIX !== -32) throw new Error(`BITPIX ${header.BITPIX} is not -32`);
  if (header.NAXIS !== 2) throw new Error(`NAXIS ${header.NAXIS} is not 2`);
  if (header.NAXIS1 !== 64 || header.NAXIS2 !== 64) throw new Error(`image is ${header.NAXIS1}x${header.NAXIS2}, expected 64x64`);
  if (header.BSCALE !== undefined || header.BZERO !== undefined) throw new Error('BSCALE/BZERO present; expected none');
  if (!/HI4PI/.test(String(header.SURVEY))) throw new Error(`SURVEY ${header.SURVEY} is not HI4PI`);
  if (Math.abs(header.CRVAL1 - M31_RA_DEG) > 0.001 || Math.abs(header.CRVAL2 - M31_DEC_DEG) > 0.001) {
    throw new Error('header CRVAL1/CRVAL2 do not match M31');
  }
  const nPix = header.NAXIS1 * header.NAXIS2;
  if (dataStart + nPix * 4 > buf.length) throw new Error('image data extends past end of file');
  const finite = [];
  for (let i = 0; i < nPix; i++) {
    const v = buf.readFloatBE(dataStart + i * 4);
    if (Number.isFinite(v)) finite.push(v);
  }
  if (finite.length < M31_HI_N) throw new Error(`only ${finite.length} finite pixels (need ${M31_HI_N})`);
  const sel = finite.slice(0, M31_HI_N);
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of sel) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  if (!(hi > lo)) throw new Error('HI4PI pixel values have zero range');
  const points = sel.map((v) => Number(((v - lo) / (hi - lo)).toFixed(6)) + 0);
  if (points.length !== M31_HI_N || !points.every((p) => Number.isFinite(p) && p >= 0 && p <= 1)) {
    throw new Error('normalized HI4PI pixels invalid');
  }
  return { points, header, finiteTotal: finite.length, lo, hi };
}

/** Writes the observed_archive provenance and points onto an existing cosmo-m31-hi registry entry. */
export function applyM31Hi4piEntry(entry, { points, header, lo, hi }) {
  entry.name = 'Andromeda (M31) HI 21 cm Column Density (HI4PI NHI, 64x64 SkyView Cutout)';
  entry.provenance.observatory = 'HI4PI Collaboration via NASA SkyView';
  entry.provenance.instrument = 'HI4PI all-sky 21 cm HI survey, NHI column density map, 64x64 pixel cutout';
  entry.provenance.observationDate = `HI4PI Collaboration 2016 (A&A 594, A116); SkyView cutout centred on RA ${M31_RA_DEG}, Dec ${M31_DEC_DEG}`;
  entry.provenance.archiveUrl = M31_HI4PI_ARCHIVE_URL;
  entry.provenance.scienceBlurb = `Real SkyView HI4PI (NHI) 64x64 column-density cutout centred on M31 (RA ${M31_RA_DEG}, Dec ${M31_DEC_DEG}), read from the FITS file (${String(header.BUNIT).trim()}). The first 1,024 finite pixels in FITS storage order (FITS rows 1 to 16) are min-max normalized to 0 to 1 without interpolation (raw range ${lo.toExponential(4)} to ${hi.toExponential(4)} cm^-2). These are spatial pixels, not a radial rotation curve, so the x-axis is pixel index, not radius.`;
  entry.metrics.domainUnit = 'Pixel index (0 to 1)';
  entry.metrics.isAuthenticTelemetry = true;
  entry.dataOrigin = 'observed_archive';
  entry.points = points;
}
