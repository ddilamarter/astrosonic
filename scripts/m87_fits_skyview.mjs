/**
 * SkyView VLA FIRST (1.4 GHz) 64x64 radio cutout centred on M87 (RA 187.7059, Dec 12.3911), read from a local FITS file.
 * Header is checked for BITPIX -32, NAXIS 2, 64x64, no BSCALE/BZERO, SURVEY FIRST, BUNIT JY/BEAM and CRVAL matching M87.
 * Keeps the first 1,024 finite pixels in FITS storage order (row-major, NAXIS1 fastest).
 * No interpolation or extrapolation; values are min-max normalized to [0, 1]. Fewer than 1,024 finite pixels -> throws.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readFitsHeader } from './fits_reader.mjs';

export const M87_JET_N = 1024;
export const M87_RA_DEG = 187.7059;
export const M87_DEC_DEG = 12.3911;
export const M87_FIRST_ARCHIVE_URL = 'https://skyview.gsfc.nasa.gov/current/cgi/runquery.pl?Position=187.7059%2C+12.3911&Survey=FIRST&Pixels=64%2C64&Return=FITS';
export const M87_FIRST_FILE = process.env.M87_JET_VLA_FITS || path.join(os.homedir(), 'Downloads', 'm87_jet_vla.fits');

/** Reads the local SkyView FIRST FITS cutout and returns { points, header, finiteTotal, lo, hi }. Throws on any identity or data failure. */
export function promoteM87JetFromFits(filePath) {
  const buf = fs.readFileSync(filePath);
  const { header, dataStart } = readFitsHeader(buf, 0);
  if (header.BITPIX !== -32) throw new Error(`BITPIX ${header.BITPIX} is not -32`);
  if (header.NAXIS !== 2) throw new Error(`NAXIS ${header.NAXIS} is not 2`);
  if (header.NAXIS1 !== 64 || header.NAXIS2 !== 64) throw new Error(`image is ${header.NAXIS1}x${header.NAXIS2}, expected 64x64`);
  if (header.BSCALE !== undefined || header.BZERO !== undefined) throw new Error('BSCALE/BZERO present; expected none');
  if (String(header.SURVEY).trim() !== 'FIRST') throw new Error(`SURVEY ${header.SURVEY} is not FIRST`);
  if (String(header.BUNIT).trim() !== 'JY/BEAM') throw new Error(`BUNIT ${header.BUNIT} is not JY/BEAM`);
  if (Math.abs(header.CRVAL1 - M87_RA_DEG) > 0.001 || Math.abs(header.CRVAL2 - M87_DEC_DEG) > 0.001) {
    throw new Error('header CRVAL1/CRVAL2 do not match M87');
  }
  const nPix = header.NAXIS1 * header.NAXIS2;
  if (dataStart + nPix * 4 > buf.length) throw new Error('image data extends past end of file');
  const finite = [];
  for (let i = 0; i < nPix; i++) {
    const v = buf.readFloatBE(dataStart + i * 4);
    if (Number.isFinite(v)) finite.push(v);
  }
  if (finite.length < M87_JET_N) throw new Error(`only ${finite.length} finite pixels (need ${M87_JET_N})`);
  const sel = finite.slice(0, M87_JET_N);
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of sel) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  if (!(hi > lo)) throw new Error('FIRST pixel values have zero range');
  const points = sel.map((v) => Number(((v - lo) / (hi - lo)).toFixed(6)) + 0);
  if (points.length !== M87_JET_N || !points.every((p) => Number.isFinite(p) && p >= 0 && p <= 1)) {
    throw new Error('normalized FIRST pixels invalid');
  }
  return { points, header, finiteTotal: finite.length, lo, hi };
}

/** Writes the observed_archive provenance and points onto an existing cosmo-m87-jet registry entry. */
export function applyM87JetEntry(entry, { points, header, lo, hi }) {
  entry.name = 'M87 Radio Jet, VLA FIRST 1.4 GHz (SkyView 64x64 Cutout)';
  entry.provenance.observatory = 'VLA FIRST Survey via NASA SkyView';
  entry.provenance.instrument = 'Very Large Array FIRST survey, 1.4 GHz continuum, 64x64 pixel cutout';
  entry.provenance.observationDate = `FIRST survey (Becker, White and Helfand 1995); SkyView cutout centred on RA ${M87_RA_DEG}, Dec ${M87_DEC_DEG}`;
  entry.provenance.archiveUrl = M87_FIRST_ARCHIVE_URL;
  entry.provenance.scienceBlurb = `Real SkyView FIRST 1.4 GHz 64x64 radio cutout centred on M87 (RA ${M87_RA_DEG}, Dec ${M87_DEC_DEG}), read from the FITS file (${String(header.BUNIT).trim()}). The first 1,024 finite pixels in FITS storage order (FITS rows 1 to 16) are min-max normalized to 0 to 1 without interpolation (raw range ${lo.toExponential(4)} to ${hi.toExponential(4)} Jy/beam). These are spatial pixels, not a radial brightness profile, so the x-axis is pixel index, not radius.`;
  entry.metrics.domainUnit = 'Pixel index (0 to 1)';
  entry.metrics.isAuthenticTelemetry = true;
  entry.dataOrigin = 'observed_archive';
  entry.points = points;
}
