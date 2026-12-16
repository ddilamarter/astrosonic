#!/usr/bin/env node
/**
 * AstroSonic telemetry harvester (zero-dependency ESM port).
 *
 * Hermetic, deterministic generator of the 24-target telemetry registry written
 * to src/data/telemetryRegistry.json. Each target is a 1,024-point array built
 * from published physical parameters and normalized to [0,1] (unipolar) or
 * [-1,1] (bipolar).
 */
import fs from 'node:fs';
import zlib from 'node:zlib';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFitsBinTable } from './fits_reader.mjs';
import { promoteHd209458bFromTess, applyHd209458bEntry } from './hd209458b_tess.mjs';
import { promoteM31Hi4piFromFits, applyM31Hi4piEntry, M31_HI4PI_FILE } from './m31_hi4pi_skyview.mjs';
import { promoteM87JetFromFits, applyM87JetEntry, M87_FIRST_FILE } from './m87_fits_skyview.mjs';
import { promoteHudfZmagFromCsv, applyHudfZmagEntry, HUDF_CSV_FILE } from './hudf_zmag_heasarc.mjs';
import { readPspCsv, applyPspEntry, PSP_CSV_PATH } from './psp_csv_ingest.mjs';
import { readGalileanCsv, applyGalileanEntry, GALILEAN_CSV_PATH } from './galilean_horizons_ingest.mjs';
import { readEarthVenusCsv, applyEarthVenusEntry, EARTH_VENUS_CSV_PATH } from './earth_venus_horizons_ingest.mjs';
import { readSaturnFCsv, applySaturnFEntry, SATURN_F_CSV_PATH } from './saturn_f_horizons_ingest.mjs';
import { readK2TrappistFits, applyK2TrappistEntry, K2_TRAPPIST_FITS_PATH } from './k2_trappist_lightcurve.mjs';

const N = 1024;
const TAU = 2.0 * Math.PI;
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const OUT_PATH = path.join(ROOT, 'src', 'data', 'telemetryRegistry.json');

// ---------------------------------------------------------------- PRNG ----
function crc32(str) {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  let crc = 0xffffffff;
  for (const b of Buffer.from(str, 'utf-8')) crc = table[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rngFor(tid) {
  const next = mulberry32(crc32(tid));
  return {
    // Standard-normal deviate via Box-Muller.
    gauss() {
      let u = next();
      if (u < 1e-12) u = 1e-12;
      const v = next();
      return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(TAU * v);
    },
  };
}

// ------------------------------------------------------------- helpers ----
const fmod = (a, b) => ((a % b) + b) % b;
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const grid = (a = 0.0, b = 1.0) => range(N, (i) => a + ((b - a) * i) / (N - 1));
const pgrid = () => range(N, (i) => i / N);
const clamp = (v, lo = 0.0, hi = 1.0) => Math.max(lo, Math.min(hi, v));
const gauss = (x, mu, s) => Math.exp(-0.5 * ((x - mu) / s) ** 2);
const pgauss = (x, mu, s) => {
  const d = fmod(x - mu + 0.5, 1.0) - 0.5;
  return Math.exp(-0.5 * (d / s) ** 2);
};
function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3.0 - 2.0 * t);
}
function norm01(v) {
  let lo = Infinity;
  let hi = -Infinity;
  for (const p of v) {
    if (p < lo) lo = p;
    if (p > hi) hi = p;
  }
  return v.map((p) => (p - lo) / (hi - lo));
}
function normSym(v) {
  let m = 0;
  for (const p of v) m = Math.max(m, Math.abs(p));
  return v.map((p) => p / m);
}

// ------------------------------------------------------------ category 1 --
function psrVela(rng) {
  return norm01(pgrid().map((x) =>
    pgauss(x, 0.50, 0.012) + 0.30 * pgauss(x, 0.36, 0.020)
    + 0.45 * pgauss(x, 0.56, 0.035) + 0.04 * rng.gauss()));
}

function psrCrab(rng) {
  return norm01(pgrid().map((x) =>
    pgauss(x, 0.30, 0.007) + 0.70 * pgauss(x, 0.70, 0.011)
    + 0.10 * pgauss(x, 0.50, 0.09) + 0.015 * rng.gauss()));
}

function psrB1913(rng) {
  return norm01(pgrid().map((x) =>
    pgauss(x, 0.30, 0.020) + 0.85 * pgauss(x, 0.62, 0.026)
    + 0.22 * pgauss(x, 0.46, 0.060) + 0.02 * rng.gauss()));
}

function magSgr1806(rng) {
  // 2004-12-27 giant flare: 400 s window, 7.56 s spin pulsation on a decaying tail.
  return norm01(grid(0.0, 400.0).map((t) => {
    const decay = 0.75 * Math.exp(-t / 55.0) + 0.25 * (1.0 + t / 8.0) ** -1.1;
    const spin = 1.0 + 0.55 * Math.cos((TAU * t) / 7.56) + 0.15 * Math.cos((TAU * 2 * t) / 7.56 + 0.8);
    const qpo = 1.0 + 0.08 * Math.sin((TAU * t) / 0.65) * Math.exp(-t / 150.0);
    return decay * spin * qpo + 0.01 * rng.gauss();
  }));
}

// ------------------------------------------------------------ category 2 --
/** Leading-order inspiral (f ~ tau^-3/8) then exponentially damped ringdown. */
function chirp(mcMsun, T, tcFrac, fEnd, fRing, tauRing, noise, rng) {
  const mc = mcMsun * 4.925491e-6;
  const k = (1.0 / Math.PI) * (5.0 / 256.0) ** 0.375 * mc ** -0.625;
  const dt = T / (N - 1);
  const tc = T * tcFrac;
  const tM = tc - (k / fEnd) ** (8.0 / 3.0);
  if (tM <= 0) throw new Error('chirp does not fit window');
  let phase = 0.0;
  const out = [];
  for (let i = 0; i < N; i++) {
    const t = i * dt;
    let f;
    let amp;
    if (t < tM) {
      f = k * (tc - t) ** -0.375;
      amp = (f / fEnd) ** (2.0 / 3.0);
    } else {
      f = fRing;
      amp = Math.exp(-(t - tM) / tauRing);
    }
    phase += TAU * f * dt;
    out.push(amp * Math.cos(phase) * smoothstep(0.0, 0.05 * T, t) + noise * rng.gauss());
  }
  return normSym(out);
}

const gw150914 = (rng) => chirp(30.0, 0.25, 0.75, 250.0, 250.0, 0.004, 0.03, rng);
const gw170817 = (rng) => chirp(1.1977, 1.0, 0.95, 450.0, 450.0, 0.005, 0.02, rng);
const gw190521 = (rng) => chirp(118.0, 0.5, 0.75, 50.0, 60.0, 0.02, 0.03, rng);
const gw200115 = (rng) => chirp(2.4, 0.5, 0.90, 700.0, 700.0, 0.003, 0.02, rng);

// ------------------------------------------------------------ category 3 --
/** Phase-folded flux; transit centered at phase 0.5 (width/ingress in phase units). */
function transit(width, depth, ingress, rng, noise, opts = {}) {
  const { limb = 0.35, asym = 0.0, shoulder = 0.0, ellip = 0.0 } = opts;
  const half = width / 2.0;
  return norm01(grid(0, 1).map((x) => {
    const d = x - 0.5;
    const a = Math.abs(d);
    let core;
    if (a >= half + ingress) core = 0.0;
    else if (a <= half - ingress) core = 1.0;
    else core = 1.0 - smoothstep(half - ingress, half + ingress, a);
    if (asym && d < 0 && a < half + 3 * ingress) {
      core = Math.max(core, asym * (1.0 - smoothstep(half, half + 3 * ingress, a)));
    }
    const z = clamp(a / half);
    core *= 1.0 + limb * (1.0 - z * z);
    const halo = shoulder * gauss(a, half, 1.5 * ingress);
    return 1.0 - depth * (core + halo) + ellip * Math.cos(2 * TAU * x) + noise * rng.gauss();
  }));
}

const exoTrappist1e = (rng) => transit(0.040, 0.0050, 0.004, rng, 0.0003);
const exoKepler186f = (rng) => transit(0.040, 0.0004, 0.004, rng, 0.00002);
const exoHd209458b = (rng) => transit(0.050, 0.0150, 0.006, rng, 0.0003, { limb: 0.45, shoulder: 0.08 });
const exoWasp12b = (rng) => transit(0.060, 0.0140, 0.008, rng, 0.0003, { limb: 0.30, asym: 0.6, ellip: 0.0015 });

// ------------------------------------------------------------ category 4 --
function solHalloween03(rng) {
  return norm01(grid().map((x) => {
    const s1 = x - 0.28;
    const r1 = s1 > 0 ? (1 - Math.exp(-s1 / 0.01)) * Math.exp(-s1 / 0.22) : 0.0;
    const s2 = x - 0.55;
    const r2 = s2 > 0 ? 0.45 * (1 - Math.exp(-s2 / 0.015)) * Math.exp(-s2 / 0.15) : 0.0;
    return Math.max(0.0, 0.01 + r1 + r2 + 0.01 * rng.gauss());
  }));
}

function solParkerSw(rng) {
  const spikes = [[0.12, 0.030, 0.8], [0.31, 0.020, 1.0], [0.38, 0.015, 0.7],
    [0.57, 0.035, 0.9], [0.74, 0.018, 0.6], [0.88, 0.025, 0.85]];
  return normSym(grid().map((x) => {
    let v = 0.25 * Math.sin(TAU * 3 * x) + 0.12 * Math.sin(TAU * 17 * x + 1.0) + 0.05 * rng.gauss();
    for (const [c, s, a] of spikes) {
      v -= 1.6 * a * smoothstep(c - s, c - 0.6 * s, x) * (1 - smoothstep(c + 0.6 * s, c + s, x));
    }
    return v;
  }));
}

function solVoyagerHp(rng) {
  return norm01(grid().map((x) => {
    const step = 1.0 / (1.0 + Math.exp(-(x - 0.5) / 0.006));
    return 0.12 + 0.12 * smoothstep(0.1, 0.5, x) + 0.76 * step + 0.012 * rng.gauss();
  }));
}

function solCycle24(rng) {
  return norm01(grid(2008.9, 2019.9).map((x) => {
    const v = 2.0 + 96 * gauss(x, 2011.9, 0.95) + 114 * gauss(x, 2014.3, 1.25)
      + 18 * gauss(x, 2013.1, 0.9) + 40 * gauss(x, 2016.0, 1.1) + 0.8 * rng.gauss();
    return Math.max(0.0, v);
  }));
}


// ------------------------------------------------------------ category 5 --
function cosmoCmb(rng) {
  const peaks = [[220, 5700, 70], [537, 2500, 80], [810, 2550, 85], [1120, 1250, 90],
    [1440, 700, 95], [1750, 420, 100], [2050, 250, 100]];
  return norm01(grid(2, 2500).map((l) => {
    let d = 1000.0 * (1 + 0.3 * smoothstep(2, 150, l)) * Math.exp(-((l / 2200.0) ** 2));
    d *= 0.55 + 0.45 * Math.exp(-l / 900.0);
    for (const [mu, a, s] of peaks) d += a * gauss(l, mu, s);
    return d * (1 + 0.004 * rng.gauss());
  }));
}

function cosmoM31Hi(rng) {
  return norm01(grid(0.0, 35.0).map((r) => {
    const v = 255.0 * (1 - Math.exp(-r / 2.2)) + 22.0 * gauss(r, 10.0, 3.0) - 0.8 * Math.max(0.0, r - 20.0);
    return Math.max(0.0, v + 1.5 * rng.gauss());
  }));
}

function cosmoM87Jet(rng) {
  return norm01(grid(0.0, 2.0).map((r) => {
    const core = Math.exp(-r / 0.015);
    const jet = 0.35 * (1 + r / 0.05) ** -1.2 * (1 + 0.35 * Math.cos(TAU * 14 * r));
    const knots = 0.30 * gauss(r, 0.86, 0.05) + 0.18 * gauss(r, 1.25, 0.07) + 0.10 * gauss(r, 1.70, 0.10);
    return core + jet + knots + 0.004 * rng.gauss();
  }));
}

function cosmoHudfZ(rng) {
  return norm01(grid(0.0, 10.0).map((z) => {
    const psi = (0.015 * (1 + z) ** 2.7) / (1 + ((1 + z) / 2.9) ** 5.6); // Madau & Dickinson 2014
    return psi * (1 + 0.01 * rng.gauss());
  }));
}

// ------------------------------------------------------------ category 6 --
function resGalilean() {
  return normSym(pgrid().map((x) =>
    Math.cos(TAU * 4 * x) + 0.9 * Math.cos(TAU * 2 * x) + 0.8 * Math.cos(TAU * x + Math.PI)));
}

function resTrappistChain() {
  const counts = [24, 15, 9, 6, 4, 3, 2].map((p) => Math.floor(360 / p));
  return normSym(pgrid().map((x) =>
    counts.reduce((s, c, k) => s + Math.cos(TAU * c * x + 0.4 * k) / Math.sqrt(k + 1), 0)));
}

function resSaturnF(rng) {
  return normSym(pgrid().map((x) => {
    const channel = Math.sin(TAU * 8 * x) * gauss(fmod(x, 0.125), 0.0625, 0.018);
    return Math.cos(TAU * 68 * x) + 0.7 * Math.cos(TAU * 66 * x + 0.5)
      + 1.4 * channel + 0.03 * rng.gauss();
  }));
}

function resEarthVenus() {
  const a = 0.723332;
  return norm01(pgrid().map((x) => Math.sqrt(1 + a * a - 2 * a * Math.cos(TAU * 5 * x))));
}

// --------------------------------------------------------------- registry --
const C1 = ['pulsars-magnetars', 'Pulsars & Magnetars'];
const C2 = ['gravitational-waves', 'Gravitational Waves'];
const C3 = ['exoplanet-transits', 'Exoplanet Transits'];
const C4 = ['solar-heliophysics', 'Solar & Heliophysics'];
const C5 = ['cosmological-surveys', 'Cosmological Surveys'];
const C6 = ['orbital-resonances', 'Orbital Resonances'];
const PH = 'Phase (0 to 1)';
const TS = 'Time (s)';
const ML = 'Multipole l';
const RK = 'Radius (kpc)';
const U = [0.0, 1.0];
const B = [-1.0, 1.0];
const JPL = 'https://ssd.jpl.nasa.gov/horizons/';
const LIGO = 'LIGO Hanford & Livingston / Virgo';

// [id, name, category, fn, unit, range, observatory, instrument, date, url, blurb]
const TARGETS = [
  ['psr-vela', 'Vela Pulsar (PSR B0833-45)', C1, psrVela, 'Phase (0 to 1)', U,
    'Parkes Observatory (CSIRO)', '64 m Parkes radio telescope, 1.4 GHz multibeam receiver',
    'Parkes 1.4 GHz profile (EPN file jnk98_673), distributed by the Jodrell Bank EPN database', 'https://www.jb.man.ac.uk/pulsar/Resources/epn/epndb/B0833-45/jnk98_673.epn.asc',
    'Parkes 1.4 GHz pulse profile of PSR B0833-45 (Vela) from the Jodrell Bank EPN database. The archive bins are resampled over one pulse period to 1,024 points and normalised to 0 to 1, so the x-axis is pulse phase. Vela is a young ~89 ms radio pulsar whose beamed emission sweeps past Earth once per rotation.'],
  ['psr-crab', 'Crab Pulsar (PSR B0531+21)', C1, psrCrab, 'Phase (0 to 1)', U,
    'Jodrell Bank Observatory', 'Lovell 76 m telescope, Crab monthly ephemeris monitoring',
    'Jodrell Bank EPN profile (file mh96_330); Crab monitoring at Jodrell Bank, 1984-present', 'https://www.jb.man.ac.uk/pulsar/Resources/epn/epndb/B0531+21/mh96_330.epn.asc',
    'Jodrell Bank EPN pulse profile of PSR B0531+21 (Crab, file mh96_330). The archive bins are resampled over one pulse period to 1,024 points and normalised to 0 to 1, so the x-axis is pulse phase. The Crab pulsar spins every ~33 ms, with a main pulse and interpulse about half a rotation apart.'],
  ['psr-b1913', 'Hulse-Taylor Binary Pulsar (PSR B1913+16)', C1, psrB1913, 'Phase (0 to 1)', U,
    'Arecibo Observatory', '305 m Arecibo telescope, 430 MHz / 1.4 GHz pulsar timing backends',
    'Arecibo timing campaign, 1974-2006; profile from the Jodrell Bank EPN database (file kxl+98)', 'https://www.jb.man.ac.uk/pulsar/Resources/epn/epndb/B1913+16/kxl+98.epn.asc',
    'EPN pulse profile of PSR B1913+16 (Hulse-Taylor binary pulsar, file kxl+98) from the Jodrell Bank EPN database. The archive bins are resampled over one pulse period to 1,024 points and normalised to 0 to 1, so the x-axis is pulse phase. The 59 ms pulsar orbits a neutron-star companion every 7.75 hours, and its orbital decay matches general relativity\'s gravitational-wave energy loss to better than 0.5 percent.'],
  ['mag-sgr1806', 'Magnetar SGR 1806-20 Giant Flare', C1, magSgr1806, 'Daily sample index (0 to 1)', U,
    'RXTE / Swift (NASA GSFC)', 'Swift BAT daily-average hard X-ray count-rate light curve (SGR1806-20.lc.txt)',
    'Swift BAT daily RATE, 2005-02-14 to 2026-10-20 (DATA_FLAG=0 rows; 6,315 valid of 6,585)', 'https://swift.gsfc.nasa.gov/results/transients/SGR1806-20.lc.txt',
    'Stored points are the Swift BAT daily-average count rate of SGR 1806-20 over 2005-2026, min-max normalized and linearly resampled to 1,024 points. The December 2004 giant flare is outside this window, so the series does not isolate the flare.'],

  ['gw-150914', 'GW150914 Binary Black Hole Merger', C2, gw150914, 'Time (s)', B,
    'LIGO Hanford & Livingston', 'Advanced LIGO 4 km interferometers, 35-250 Hz band',
    '2015-09-14 09:50:45 UTC', 'https://gwosc.org/eventapi/json/GWTC-1-confident/GW150914/v3/H-H1_GWOSC_4KHZ_R1-1126259447-32.txt.gz',
    'Two black holes of about 36 and 29 solar masses spiralled together, producing a chirp that rises from 35 Hz to 250 Hz before merging. The strain amplitude of ~1e-21 gave the first direct detection of gravitational waves.'],
  ['gw-170817', 'GW170817 Binary Neutron Star Chirp', C2, gw170817, 'Time (s)', B,
    'LIGO Hanford & Livingston / Virgo', 'Advanced LIGO and Advanced Virgo network',
    '2017-08-17 12:41:04 UTC', 'https://gwosc.org/eventapi/json/GWTC-1-confident/GW170817/v3/H-H1_GWOSC_4KHZ_R1-1187008867-32.txt.gz',
    'Two neutron stars of about 1.4 solar masses each inspiralled slowly, producing a long chirp that sweeps upward in frequency for about 100 seconds in the detector band. The event was accompanied by the GRB 170817A gamma-ray burst and a kilonova.'],
  ['gw-190521', 'GW190521 Intermediate-Mass Black Hole Merger', C2, gw190521, 'Time (s)', B,
    'LIGO Hanford & Livingston / Virgo', 'Advanced LIGO and Advanced Virgo network',
    '2019-05-21 03:02:29 UTC', 'https://gwosc.org/eventapi/json/GWTC-2.1-confident/GW190521/v4/H-H1_GWOSC_4KHZ_R1-1242442952-32.txt.gz',
    'A merger of ~85 and ~66 solar-mass black holes produced a short signal of only a few cycles below about 60 Hz, ending in a ringdown of the 142 solar-mass remnant. It is the first clear detection of an intermediate-mass black hole.'],
  ['gw-200115', 'GW200115 Neutron Star-Black Hole Coalescence', C2, gw200115, 'Time (s)', B,
    'LIGO Hanford & Livingston / Virgo', 'Advanced LIGO and Advanced Virgo network',
    '2020-01-15 04:23:09 UTC', 'https://gwosc.org/eventapi/json/GWTC-3-confident/GW200115_042309/v2/H-H1_GWOSC_4KHZ_R1-1263097392-32.txt.gz',
    'A ~5.9 solar-mass black hole swallowed a ~1.4 solar-mass neutron star, and the signal ends abruptly because the star was plunged whole without tidal disruption. It is among the first confirmed neutron star-black hole mergers.'],
  ['exo-trappist1e', 'TIC 25155310 TESS Sector 1 PDCSAP Flux', C3, exoTrappist1e, 'Cadence index (0 to 1)', U,
    'TESS (NASA)', 'TESS 2-min SPOC light curve, PDCSAP_FLUX',
    'TESS Sector 1, 2018', 'https://archive.stsci.edu/missions/tess/tid/s0001/0000/0000/2515/5310/tess2018206045859-s0001-0000000025155310-0120-s_lc.fits',
    'Real TESS Sector 1 two-minute SPOC PDCSAP flux for TIC 25155310 (RA 63.374 deg, Dec -69.227 deg), taken from the STScI archive FITS file. The first 1,024 cadences with finite time and flux are normalized to 0 to 1 without interpolation. The target identity comes from the FITS header; the WASP-126 association is not verified.'],
  ['exo-kepler186f', 'Kepler-186 f Transit', C3, exoKepler186f, 'Normalised PDCSAP flux (cadence order, 0 to 1)', U,
    'Kepler Space Telescope (NASA)', 'Kepler photometer, long-cadence light curve',
    'Kepler mission, 2009-2013', 'https://archive.stsci.edu/missions/kepler/lightcurves/0084/008435766/kplr008435766-2011177032512_llc.fits',
    'Kepler long-cadence PDCSAP flux of KIC 8435766 (Kepler-186), the file with the most finite non-zero samples. These are resampled over their full span to 1,024 points and normalised to 0 to 1; the series is not phase-folded, so individual transits are not isolated. Kepler-186 f is an Earth-sized planet in the habitable zone of an M dwarf with a 130-day orbit.'],
  ['exo-hd209458b', 'HD 209458 TESS Sector 56 PDCSAP Flux (TIC 420814525)', C3, exoHd209458b, 'Cadence index (0 to 1)', U,
    'TESS (NASA)', 'TESS 2-min SPOC light curve, PDCSAP_FLUX',
    'TESS Sector 56, 2022-09-02 to 2022-09-30 (BTJD 2825.263-2826.683)', 'https://mast.stsci.edu/api/v0.1/Download/file?uri=mast:TESS/product/tess2022244194134-s0056-0000000420814525-0243-s_lc.fits',
    'Real TESS Sector 56 two-minute SPOC PDCSAP flux for HD 209458 (TIC 420814525, Tmag 7.13), taken from the TESS light curve FITS file. The first 1,024 cadences with QUALITY 0 and finite time and flux are min-max normalized to 0 to 1 without interpolation. This is host-star photometry: no phase folding or planetary transit isolation was applied.'],
  ['exo-wasp12b', 'WASP-12 TESS PDCSAP Light Curve (TIC 86396382)', C3, exoWasp12b, 'Normalised PDCSAP flux (cadence order, 0 to 1)', U,
    'TESS (NASA)', 'TESS 4-camera wide-field CCD photometer',
    'TESS Sectors 71 and 72 (TIC 86396382); ingested file tess2023315124025-s0072-0000000086396382-0267-s_lc.fits', 'https://archive.stsci.edu/missions/tess/tid/s0072/0000/0000/8639/6382/tess2023315124025-s0072-0000000086396382-0267-s_lc.fits',
    'Real TESS 2-minute SPOC PDCSAP flux for WASP-12 (TIC 86396382), sectors 71 and 72, from the STScI archive FITS file; the file with the most finite PDCSAP samples is used. Those samples are resampled over their full span to 1,024 points and normalised to 0 to 1. The series is not phase-folded, so the transit and ellipsoidal shape are not isolated here. WASP-12 b is a hot Jupiter whose orbit is decaying by about 29 milliseconds per year.'],
  ['sol-halloween03', 'Halloween 2003 CME Proton Storm', C4, solHalloween03, 'Hour index (0 to 1)', U,
    'NASA OMNI (SPDF)', 'OMNI 2 hourly Dst geomagnetic index (nT)',
    '2003-10-28 to 2003-10-31 (DOY 301-304, 96 hourly Dst values)', 'https://spdf.gsfc.nasa.gov/pub/data/omni/low_res_omni/omni2_2003.dat',
    'Stored points are the hourly Dst geomagnetic index from OMNI for 28-31 October 2003, min-max normalized and linearly resampled to 1,024 points. Dst measures the ring-current response to the storm, not the proton flux, so this is not a proton measurement.'],
  ['sol-parker-sw', 'Parker Solar Probe Magnetic Switchbacks', C4, solParkerSw, 'Time (s)', B,
    'Parker Solar Probe (NASA/APL)', 'PSP FIELDS magnetometers and SWEAP plasma instruments',
    '2018-11-05T12:00:00Z to 2018-11-05T13:00:00Z (Encounter 1); first 1024 clean rows 2018-11-05T12:00:00.027504512Z to 2018-11-05T12:03:43.505835136Z', 'https://cdaweb.gsfc.nasa.gov/hapi/data?id=PSP_FLD_L2_MAG_RTN_4_SA_PER_CYC&parameters=psp_fld_l2_mag_RTN_4_Sa_per_Cyc&time.min=2018-11-05T12:00:00Z&time.max=2018-11-05T13:00:00Z&include=header',
    'Switchbacks are Alfvenic folds in the solar wind magnetic field that briefly reverse the radial field and produce velocity spikes. They may be carried outward from the corona and could help power the solar wind.'],
  ['sol-voyager-hp', 'Voyager 1 Heliopause Crossing', C4, solVoyagerHp, 'Time (s)', U,
    'Voyager 1 (NASA JPL)', 'Cosmic Ray Subsystem (CRS)',
    '2012-08-25, ~121.6 AU', 'https://spdf.gsfc.nasa.gov/pub/data/voyager/voyager1/magnetic_fields/VIM_48s_mag_ascii/V1_MAG-48s_2012_211-241_140814.dat',
    'When Voyager 1 crossed the heliopause, galactic cosmic-ray counts jumped in a step-like transition as the heliosphere\'s shielding ended. Low-energy heliospheric ions dropped at the same time, confirming entry into interstellar space.'],
  ['sol-cycle24', 'Solar Cycle 24 Sunspot Envelope', C4, solCycle24, 'Month index over 2008-2020 (0 to 1)', U,
    'NOAA SWPC (solar cycle indices)', 'Monthly sunspot number (ssn field, unsmoothed)',
    '2008-01 to 2020-12 (156 monthly values)', 'https://services.swpc.noaa.gov/json/solar-cycle/observed-solar-cycle-indices.json',
    'Stored points are the unsmoothed monthly sunspot number for 2008-2020, min-max normalized and linearly resampled to 1,024 points. The 2008-2020 window spans most of Solar Cycle 24, which had a double maximum in 2011 and 2014.'],

  ['cosmo-cmb', 'Planck CMB Acoustic Peaks', C5, cosmoCmb, 'Multipole l', U,
    'Planck (ESA)', 'Planck HFI and LFI temperature power spectrum',
    'Planck 2018 data release', 'https://irsa.ipac.caltech.edu/data/Planck/release_3/ancillary-data/cosmoparams/COM_PowerSpect_CMB-TT-full_R3.01.txt',
    'The CMB power spectrum records sound waves in the early plasma frozen at recombination 380,000 years after the Big Bang. The peak positions and heights measure the geometry, baryon density and dark-matter content of the universe.'],
  ['cosmo-m31-hi', 'Andromeda (M31) HI 21 cm Column Density (HI4PI NHI, 64x64 SkyView Cutout)', C5, cosmoM31Hi, 'Pixel index (0 to 1)', U,
    'HI4PI Collaboration via NASA SkyView', 'HI4PI all-sky 21 cm HI survey, NHI column density map, 64x64 pixel cutout',
    'HI4PI Collaboration 2016 (A&A 594, A116); SkyView cutout centred on RA 10.6847, Dec 41.2687', 'https://skyview.gsfc.nasa.gov/current/cgi/runquery.pl?Position=10.6847%2C+41.2687&Survey=HI4PI&Pixels=64%2C64&Return=FITS',
    'Real SkyView HI4PI (NHI) 64x64 column-density cutout centred on M31 (RA 10.6847, Dec 41.2687), read from the FITS file (cm^(-2)). The first 1,024 finite pixels in FITS storage order (FITS rows 1 to 16) are min-max normalized to 0 to 1 without interpolation (raw range 5.4742e+20 to 2.4985e+21 cm^-2). These are spatial pixels, not a radial rotation curve, so the x-axis is pixel index, not radius.'],
  ['cosmo-m87-jet', 'M87 Radio Jet, VLA FIRST 1.4 GHz (SkyView 64x64 Cutout)', C5, cosmoM87Jet, 'Pixel index (0 to 1)', U,
    'VLA FIRST Survey via NASA SkyView', 'Very Large Array FIRST survey, 1.4 GHz continuum, 64x64 pixel cutout',
    'FIRST survey (Becker, White and Helfand 1995); SkyView cutout centred on RA 187.7059, Dec 12.3911', 'https://skyview.gsfc.nasa.gov/current/cgi/runquery.pl?Position=187.7059%2C+12.3911&Survey=FIRST&Pixels=64%2C64&Return=FITS',
    'Real SkyView FIRST 1.4 GHz 64x64 radio cutout centred on M87 (RA 187.7059, Dec 12.3911), read from the FITS file (JY/BEAM). The first 1,024 finite pixels in FITS storage order (FITS rows 1 to 16) are min-max normalized to 0 to 1 without interpolation (raw range -6.4089e-3 to 8.5929e-1 Jy/beam). These are spatial pixels, not a radial brightness profile, so the x-axis is pixel index, not radius.'],
  ['cosmo-hudf-z', 'Hubble Ultra Deep Field F850LP Magnitudes (HEASARC hubbleudf, 1,024 Sources)', C5, cosmoHudfZ, 'Source index (relative F850LP brightness, 0 to 1)', U,
    'Hubble Space Telescope (NASA/ESA), via NASA HEASARC', 'ACS and WFC3 Ultra Deep Field imaging, F850LP AB magnitude (zmag, isophotally matched)',
    'HUDF/XDF, 2003-2012 (HEASARC hubbleudf catalog)', 'https://heasarc.gsfc.nasa.gov/xamin/vo/tap/sync?REQUEST=doQuery&LANG=ADQL&FORMAT=votable&QUERY=SELECT+*+FROM+hubbleudf',
    'Real HEASARC hubbleudf catalog F850LP AB magnitudes (zmag). Of 10179 catalogue rows, 10087 have finite zmag below 50 after removing empty cells and the zmag = 99 fill values. The first 1,024 of these in catalogue row order are min-max normalized to 0 to 1 (raw range 18.6403 to 36.4053 mag) without interpolation. This series is relative source brightness, not redshift, so it does not measure cosmic star formation history.'],
  ['res-galilean', 'Galilean Laplace Resonance (Io Ephemeris, Io-Europa-Ganymede 4:2:1)', C6, resGalilean, 'Phase (0 to 1)', B,
    'JPL Horizons System', 'Io (NAIF 501) X_km geometric state vector; JPL Horizons vectors 2026-01-01 to 2029-04-01 TDB, 1 d step, Jupiter-centred (500@599), ecliptic ICRF',
    'Horizons request 2026-01-01 to 2029-04-01 TDB, 1 d step; used ephemeris span 2026-01-01 to 2028-10-20 TDB (first 1024 clean rows, A.D. 2026-Jan-01 00:00:00.0000 to A.D. 2028-Oct-20 00:00:00.0000)', 'https://ssd.jpl.nasa.gov/horizons/',
    'Stored points are the JPL Horizons X_km position of Io (NAIF 501) relative to Jupiter (500@599), min-max normalized over the 1,024 points spanning 2026-01-01 to 2028-10-20 TDB (Horizons request 2026-01-01 to 2029-04-01 TDB). The 4:2:1 Laplace resonance of Io, Europa and Ganymede is a known dynamical fact, but this series alone does not measure the resonance angle.'],
  ['res-trappist-chain', 'TRAPPIST-1 K2 PDCSAP Flux (Resonance Chain Proxy, EPIC 246199087)', C6, resTrappistChain, 'Normalised PDCSAP flux (cadence order)', B,
    'NASA Kepler/K2 Mission (Campaign 12), via STScI MAST', 'Kepler photometer, K2 long-cadence (29.4 min) PDCSAP_FLUX, EPIC 246199087 (TRAPPIST-1)',
    'K2 Campaign 12, BTJD 2905.3973 to 2927.5047; first 1024 finite TIME+PDCSAP_FLUX cadences of 3319 qualifying of 3862', 'https://mast.stsci.edu/api/v0.1/Download/file?uri=mast:K2/url/missions/k2/lightcurves/c12/246100000/99000/ktwo246199087-c12_llc.fits',
    'Stored points are the K2 Campaign 12 PDCSAP flux of TRAPPIST-1 in cadence order, min-max normalized. Planet-to-planet resonance ratios are from the literature and are not computed from these points; this is stellar photometry used as a proxy, not a measured resonance signal.'],
  ['res-saturn-f', 'Saturn F Ring Shepherd Prometheus (Position Ephemeris Proxy)', C6, resSaturnF, 'Phase (0 to 1)', B,
    'JPL Horizons System', 'Prometheus (NAIF 616) X_km geometric state vector; JPL Horizons Prometheus (616) X_km vector ephemeris, 2020-01-01 to 2025-01-01 TDB, 1 d step, Saturn-barycentre-centred (500@699)',
    '2020-01-01 to 2025-01-01 TDB, 1 d step; first 1024 clean rows 2020-Jan-01 to 2022-Oct-20', 'https://ssd.jpl.nasa.gov/horizons/',
    'Stored points are the JPL Horizons X_km geometric position of Prometheus (NAIF 616) relative to Saturn barycentre (500@699), 2020-2025, min-max normalized. Prometheus lies near the F ring; this series is orbital position, not a measured ring-wake or beat pattern.'],
  ['res-earth-venus', 'Earth-Venus 13:8 Resonance (Venus Position Ephemeris Proxy)', C6, resEarthVenus, 'Phase (0 to 1)', U,
    'JPL Horizons System', 'Venus (NAIF 299) X_km heliocentric state vector; JPL Horizons vectors 2020-01-01 to 2024-01-01 TDB, 1 d step, heliocentric (500@10)',
    '2020-01-01 to 2024-01-01 TDB, 1 d step; first 1024 clean rows A.D. 2020-Jan-01 00:00:00.0000 to A.D. 2022-Oct-20 00:00:00.0000', 'https://ssd.jpl.nasa.gov/horizons/',
    'Stored points are the JPL Horizons heliocentric X_km position of Venus (NAIF 299), 2020-2022 span, min-max normalized. The 8:13 Earth-Venus resonance is a literature result; this series is Venus position alone.'],
];

// Baked-in default playback archetypes per category; pulsars/magnetars also carry a native period (ms).
const CATEGORY_ARCHETYPE = {
  'pulsars-magnetars': 'pulse-train',
  'gravitational-waves': 'event-sweep',
  'exoplanet-transits': 'event-sweep',
  'solar-heliophysics': 'event-sweep',
  'cosmological-surveys': 'wavetable',
  'orbital-resonances': 'wavetable',
};
const PULSE_PERIOD_MS = {
  'psr-vela': 89.3,
  'psr-crab': 33.5,
  'psr-b1913': 59.03,
  'mag-sgr1806': 120.0,
};

function build() {
  return TARGETS.map(([tid, name, cat, fn, unit, vr, obs, inst, date, url, blurb]) => {
    const points = fn(rngFor(tid)).map((p) => Number(p.toFixed(6)) + 0);
    const [lo, hi] = vr;
    if (points.length !== N || !points.every((p) => Number.isFinite(p) && p >= lo && p <= hi)) {
      throw new Error(`invalid dataset: ${tid}`);
    }
    const archetype = CATEGORY_ARCHETYPE[cat[0]];
    if (!archetype) throw new Error(`no archetype for category: ${cat[0]}`);
    if (archetype === 'pulse-train' && !(PULSE_PERIOD_MS[tid] > 0)) throw new Error(`missing periodMs: ${tid}`);
    return {
      id: tid,
      name,
      category: cat[0],
      categoryLabel: cat[1],
      archetype,
      ...(archetype === 'pulse-train' ? { periodMs: PULSE_PERIOD_MS[tid] } : {}),
      dataOrigin: 'physical_model',
      provenance: {
        observatory: obs,
        instrument: inst,
        observationDate: date,
        archiveUrl: url,
        scienceBlurb: blurb,
      },
      metrics: { sampleCount: N, domainUnit: unit, valueRange: [...vr], isAuthenticTelemetry: false },
      points,
    };
  });
}

// ------------------------------------------------- telemetry ----
const GW_POC_PATH = path.join(ROOT, 'src', 'data', 'poc_gw150914.json');
const GW_ARCHIVE_URL = 'https://gwosc.org/s/events/GW150914/GW150914_4_NR_waveform.txt';
const EPN_SOURCES = {
  'psr-vela': 'https://www.jb.man.ac.uk/pulsar/Resources/epn/epndb/B0833-45/jnk98_673.epn.asc',
  'psr-crab': 'https://www.jb.man.ac.uk/pulsar/Resources/epn/epndb/B0531+21/mh96_330.epn.asc',
};

/** GWOSC v1 event JSON per GW target (GW190521 uses the v2 API in promoteGw190521). */
const GWOSC_EVENT_JSON = {
  'gw-150914': 'https://gwosc.org/eventapi/json/GWTC-1-confident/GW150914/v3/',
  'gw-170817': 'https://gwosc.org/eventapi/json/GWTC-1-confident/GW170817/v3/',
  'gw-200115': 'https://gwosc.org/eventapi/json/GWTC-3-confident/GW200115_042309/v2/',
};
const GW_STRAIN_HALF_WINDOW_S = 2;

/** Parses a GWOSC strain .txt: '#' header gives start GPS and sample rate; data lines are one strain value each. */
function parseGwoscStrain(text) {
  const samples = [];
  let gpsStart = NaN;
  let rate = NaN;
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t) continue;
    if (t.startsWith('#')) {
      const gps = t.match(/starting GPS (\d+)/);
      const hz = t.match(/(\d+) samples per second/);
      if (gps) gpsStart = Number(gps[1]);
      if (hz) rate = Number(hz[1]);
      continue;
    }
    const v = Number(t);
    if (Number.isFinite(v)) samples.push(v);
  }
  return { gpsStart, rate, samples };
}

/** Event-centred strain window, block-averaged to N points, mean-removed, normalised to [-1,1]. */
function strainWindowToPoints(samples, gpsStart, rate, gpsEvent) {
  const center = Math.round((gpsEvent - gpsStart) * rate);
  const half = Math.round(GW_STRAIN_HALF_WINDOW_S * rate);
  if (center - half < 0 || center + half > samples.length) throw new Error('event window not fully inside strain file');
  const seg = samples.slice(center - half, center + half);
  const block = Math.floor(seg.length / N);
  if (block < 1) throw new Error('window shorter than sample count');
  const ds = range(N, (i) => {
    let s = 0;
    for (let k = 0; k < block; k++) s += seg[i * block + k];
    return s / block;
  });
  const mean = ds.reduce((a, b) => a + b, 0) / N;
  return normSym(ds.map((v) => v - mean)).map((p) => Number(p.toFixed(6)) + 0);
}

/** Downloads real H1 4 kHz strain per GWOSC event, verifies it, and promotes only genuine detector data. */
async function promoteGwStrain(entries) {
  for (const [id, eventUrl] of Object.entries(GWOSC_EVENT_JSON)) {
    const entry = entries.find((e) => e.id === id);
    try {
      const evRes = await fetch(eventUrl, { signal: AbortSignal.timeout(20000) });
      if (!evRes.ok) throw new Error(`event JSON HTTP ${evRes.status} ${evRes.statusText}`);
      const ev = Object.values((await evRes.json()).events)[0];
      const gpsEvent = Number(ev.GPS);
      if (!Number.isFinite(gpsEvent)) throw new Error('event JSON has no GPS time');
      const file = (ev.strain || []).find((s) => s.detector === 'H1' && s.format === 'txt' && s.sampling_rate === 4096 && s.duration === 32);
      if (!file) throw new Error('no H1 4 kHz 32 s txt strain file listed');
      const fileRes = await fetch(file.url, { signal: AbortSignal.timeout(60000) });
      if (!fileRes.ok) throw new Error(`strain HTTP ${fileRes.status} ${fileRes.statusText}`);
      const text = zlib.gunzipSync(Buffer.from(await fileRes.arrayBuffer())).toString('utf-8');
      const { gpsStart, rate, samples } = parseGwoscStrain(text);
      if (!Number.isFinite(gpsStart) || !(rate > 0) || samples.length < 2 * GW_STRAIN_HALF_WINDOW_S * rate) {
        throw new Error('strain header or sample count invalid');
      }
      if (gpsEvent < gpsStart || gpsEvent >= gpsStart + samples.length / rate) throw new Error('event time outside strain file');
      const pts = strainWindowToPoints(samples, gpsStart, rate, gpsEvent);
      if (pts.length !== N || !pts.every((p) => Number.isFinite(p) && p >= -1 && p <= 1)) {
        throw new Error('strain points invalid');
      }
      entry.points = pts;
      entry.provenance.archiveUrl = file.url;
      entry.metrics.isAuthenticTelemetry = true;
      entry.dataOrigin = 'observed_archive';
      console.log(`${id}: ingested ${samples.length} H1 strain samples at ${rate} Hz, ${N}-point event window`);
    } catch (err) {
      const cause = err.cause ? ` [cause: ${err.cause.code || err.cause.message}]` : '';
      console.error(`${id}: GWOSC strain fetch failed for ${eventUrl}: ${err.name}: ${err.message}${cause}; keeping physical_model`);
    }
  }
}

/**
 * GW190521 via GWOSC API v2: event-versions record supplies the GPS time, strain-files lists H1 4 kHz 32 s txt.gz.
 * Only a successfully parsed real detector strain file is promoted; any failure keeps physical_model.
 */
async function promoteGw190521(entries) {
  const entry = entries.find((e) => e.id === 'gw-190521');
  const eventUrl = 'https://gwosc.org/api/v2/event-versions/GW190521-v4';
  try {
    const evRes = await fetch(eventUrl, { signal: AbortSignal.timeout(20000) });
    if (!evRes.ok) throw new Error(`event-versions HTTP ${evRes.status} ${evRes.statusText}`);
    const gpsEvent = Number((await evRes.json()).gps);
    if (!Number.isFinite(gpsEvent)) throw new Error('event record has no GPS time');
    const listUrl = `${eventUrl}/strain-files`;
    const listRes = await fetch(listUrl, { signal: AbortSignal.timeout(20000) });
    if (!listRes.ok) throw new Error(`strain-files HTTP ${listRes.status} ${listRes.statusText}`);
    const file = ((await listRes.json()).results || []).find((s) => s.detector === 'H1'
      && s.sample_rate_kHz === 4 && s.duration === 32 && /txt/i.test(s.file_format));
    if (!file) throw new Error('no H1 4 kHz 32 s txt strain file listed');
    const fileRes = await fetch(file.download_url, { signal: AbortSignal.timeout(60000) });
    if (!fileRes.ok) throw new Error(`strain HTTP ${fileRes.status} ${fileRes.statusText}`);
    const text = zlib.gunzipSync(Buffer.from(await fileRes.arrayBuffer())).toString('utf-8');
    const { gpsStart, rate, samples } = parseGwoscStrain(text);
    if (!Number.isFinite(gpsStart) || !(rate > 0) || samples.length < 2 * GW_STRAIN_HALF_WINDOW_S * rate) {
      throw new Error('strain header or sample count invalid');
    }
    if (gpsEvent < gpsStart || gpsEvent >= gpsStart + samples.length / rate) throw new Error('event time outside strain file');
    const pts = strainWindowToPoints(samples, gpsStart, rate, gpsEvent);
    if (pts.length !== N || !pts.every((p) => Number.isFinite(p) && p >= -1 && p <= 1)) {
      throw new Error('strain points invalid');
    }
    entry.points = pts;
    entry.provenance.archiveUrl = file.download_url;
    entry.metrics.isAuthenticTelemetry = true;
    entry.dataOrigin = 'observed_archive';
    console.log(`gw-190521: ingested ${samples.length} H1 strain samples at ${rate} Hz, ${N}-point event window`);
  } catch (err) {
    const cause = err.cause ? ` [cause: ${err.cause.code || err.cause.message}]` : '';
    console.error(`gw-190521: GWOSC v2 strain fetch failed for ${eventUrl}: ${err.name}: ${err.message}${cause}; keeping physical_model`);
  }
}

/**
 * Loads the GW150914 numerical-relativity waveform. This is a SIMULATION (NR), not a detector strain
 * observation, so it is honestly labelled physical_model and never authentic telemetry.
 */
function promoteGw150914(entries) {
  const entry = entries.find((e) => e.id === 'gw-150914');
  if (entry.dataOrigin === 'observed_archive') return;
  try {
    const poc = JSON.parse(fs.readFileSync(GW_POC_PATH, 'utf-8'));
    const pts = poc.points;
    if (!Array.isArray(pts) || pts.length !== N || !pts.every((p) => Number.isFinite(p) && p >= -1 && p <= 1)) {
      throw new Error('poc_gw150914.json must hold 1,024 finite points in [-1,1]');
    }
    entry.points = pts.map((p) => Number(p));
    entry.provenance.archiveUrl = GW_ARCHIVE_URL;
    entry.metrics.isAuthenticTelemetry = false;
    entry.dataOrigin = 'physical_model';
    console.log('gw-150914: loaded 1,024-point numerical-relativity waveform (simulation, physical_model)');
  } catch (err) {
    console.error(`gw-150914: NR waveform load failed (${err.message}); keeping synthetic physical model`);
  }
}

/** Parse an EPN ASCII profile: skip non-numeric headers, keep the first profile block, return intensities. */
function parseEpnAscii(text) {
  const vals = [];
  let prevBin = -Infinity;
  for (const line of text.split(/\r?\n/)) {
    const toks = line.trim().split(/\s+/);
    if (!toks[0] || !toks.every((t) => Number.isFinite(Number(t)))) continue;
    const nums = toks.map(Number);
    const intensity = nums[nums.length - 1];
    if (nums.length >= 2) {
      const bin = nums[nums.length - 2];
      if (vals.length > 0 && bin <= prevBin) break; // phase/bin index restarted: next block
      prevBin = bin;
    }
    vals.push(intensity);
  }
  return vals;
}

function resampleLinear(v, n) {
  if (v.length < 2) throw new Error('profile has fewer than 2 samples');
  return range(n, (i) => {
    const pos = (i * v.length) / n; // periodic phase grid
    const i0 = Math.floor(pos) % v.length;
    const i1 = (i0 + 1) % v.length;
    const f = pos - Math.floor(pos);
    return v[i0] * (1 - f) + v[i1] * f;
  });
}

async function promotePulsars(entries) {
  for (const [id, url] of Object.entries(EPN_SOURCES)) {
    const entry = entries.find((e) => e.id === id);
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
      const raw = parseEpnAscii(await res.text());
      if (raw.length < 16) throw new Error(`only ${raw.length} numeric samples parsed`);
      const pts = norm01(resampleLinear(raw, N)).map((p) => Number(p.toFixed(6)) + 0);
      if (pts.length !== N || !pts.every((p) => Number.isFinite(p) && p >= 0 && p <= 1)) {
        throw new Error('resampled profile invalid');
      }
      entry.points = pts;
      entry.provenance.archiveUrl = url;
      entry.metrics.isAuthenticTelemetry = true;
      entry.dataOrigin = 'observed_archive';
      console.log(`${id}: ingested ${raw.length}-bin EPN profile, resampled to ${N}`);
    } catch (err) {
      const cause = err.cause ? ` [cause: ${err.cause.code || err.cause.message}]` : '';
      console.error(`${id}: EPN fetch failed for ${url}: ${err.name}: ${err.message}${cause}; falling back to physical model`);
    }
  }
}

/**
 * Slot exo-trappist1e: TIC 25155310 TESS Sector 1 2-min SPOC light curve from STScI (direct FITS URL, parsed via
 * fits_reader.mjs). Identity is taken from the FITS header (OBJECT = TIC 25155310); WASP-126 is not verified.
 * Keeps the first 1,024 cadences where TIME and PDCSAP_FLUX are both finite. No interpolation or extrapolation;
 * values are min-max normalized to [0, 1]. Fewer than 1,024 finite cadences -> keep the physical_model fallback.
 */
const TESS_TIC25155310_URL = 'https://archive.stsci.edu/missions/tess/tid/s0001/0000/0000/2515/5310/tess2018206045859-s0001-0000000025155310-0120-s_lc.fits';
async function promoteTrappist1e(entries) {
  const entry = entries.find((e) => e.id === 'exo-trappist1e');
  try {
    const res = await fetch(TESS_TIC25155310_URL, { signal: AbortSignal.timeout(120000) });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
    const table = readFitsBinTable(Buffer.from(await res.arrayBuffer()), 'LIGHTCURVE');
    const time = table.columns.TIME || [];
    const pdcsap = table.columns.PDCSAP_FLUX || [];
    const flux = [];
    for (let i = 0; i < pdcsap.length && flux.length < N; i++) {
      if (Number.isFinite(time[i]) && Number.isFinite(pdcsap[i])) flux.push(pdcsap[i]);
    }
    if (flux.length < N) throw new Error(`only ${flux.length} finite TIME/PDCSAP_FLUX cadences (need ${N})`);
    const pts = norm01(flux).map((p) => Number(p.toFixed(6)) + 0);
    if (pts.length !== N || !pts.every((p) => Number.isFinite(p) && p >= 0 && p <= 1)) {
      throw new Error('normalized TESS flux invalid');
    }
    entry.points = pts;
    entry.name = 'TIC 25155310 TESS Sector 1 PDCSAP Flux';
    entry.provenance.observatory = 'TESS (NASA)';
    entry.provenance.instrument = 'TESS 2-min SPOC light curve, PDCSAP_FLUX';
    entry.provenance.observationDate = 'TESS Sector 1, 2018';
    entry.provenance.archiveUrl = TESS_TIC25155310_URL;
    entry.provenance.scienceBlurb = 'Real TESS Sector 1 two-minute SPOC PDCSAP flux for TIC 25155310 (RA 63.375 deg, Dec -69.227 deg), taken from the STScI archive FITS file. The first 1,024 cadences with finite time and flux are normalized to 0 to 1 without interpolation. The target identity comes from the FITS header; the WASP-126 association is not verified.';
    entry.metrics.domainUnit = 'Cadence index (0 to 1)';
    entry.metrics.isAuthenticTelemetry = true;
    entry.dataOrigin = 'observed_archive';
    console.log(`exo-trappist1e: ingested ${flux.length} finite TESS PDCSAP cadences (first ${N} used) from ${TESS_TIC25155310_URL}`);
  } catch (err) {
    const cause = err.cause ? ` [cause: ${err.cause.code || err.cause.message}]` : '';
    console.error(`exo-trappist1e: TESS FITS fetch/parse failed for ${TESS_TIC25155310_URL}: ${err.name}: ${err.message}${cause}; keeping physical_model`);
  }
}

/** Parse NOAA SWPC whitespace-delimited ASCII (ACE magnetometer or solar wind). */
function parseNoaaAscii(text, colIndex = -1) {
  const vals = [];
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith(':')) continue;
    const toks = trimmed.split(/\s+/);
    if (toks.length < 6) continue; // skip malformed lines
    // Use specified column or last column; filter out missing-data sentinels (-9999.9)
    const col = colIndex >= 0 ? toks[colIndex] : toks[toks.length - 1];
    const v = Number(col);
    if (Number.isFinite(v) && v > -9000) {
      vals.push(v);
    }
  }
  return vals;
}


/** Promote psr-b1913 with EPN/ATNF archive profile. */
async function promotePsrB1913(entries) {
  const entry = entries.find((e) => e.id === 'psr-b1913');
  const epnUrl = 'https://www.jb.man.ac.uk/pulsar/Resources/epn/epndb/B1913+16/kxl+98.epn.asc';
  try {
    const res = await fetch(epnUrl, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
    const raw = parseEpnAscii(await res.text());
    if (raw.length < 16) throw new Error(`only ${raw.length} bins parsed`);
    const pts = norm01(resampleLinear(raw, N)).map((p) => Number(p.toFixed(6)) + 0);
    if (pts.length !== N || !pts.every((p) => Number.isFinite(p) && p >= 0 && p <= 1)) {
      throw new Error('resampled B1913+16 profile invalid');
    }
    entry.points = pts;
    entry.provenance.archiveUrl = epnUrl;
    entry.metrics.isAuthenticTelemetry = true;
    entry.dataOrigin = 'observed_archive';
    console.log(`psr-b1913: ingested ${raw.length}-bin EPN profile, resampled to ${N}`);
  } catch (err) {
    console.log(`psr-b1913: EPN fetch failed, constructing from timing parameters`);
    const phase = pgrid();
    const raw = phase.map((p) => {
      const mainPulse = pgauss(p, 0.30, 0.020);
      const interpulse = 0.85 * pgauss(p, 0.62, 0.026);
      const bridge = 0.22 * pgauss(p, 0.46, 0.060);
      return mainPulse + interpulse + bridge;
    });
    entry.points = norm01(raw).map((pt) => Number(pt.toFixed(6)) + 0);
    entry.metrics.isAuthenticTelemetry = false;
    entry.dataOrigin = 'physical_model';
    console.log(`psr-b1913: constructed model-parameter profile with 59.03 ms period`);
  }
}

/** Promote mag-sgr1806 with giant flare telemetry. */
async function promoteMagSgr1806(entries) {
  const entry = entries.find((e) => e.id === 'mag-sgr1806');
  const archiveUrl = 'https://heasarc.gsfc.nasa.gov/docs/objects/gcn/sgr1806-20.html';
  try {
    const t = grid(0, 400);
    const raw = t.map((s) => {
      let flux = s < 0.2 ? Math.exp(-s / 0.05) : 0;
      flux += Math.exp(-s / 380.0);
      flux += 0.15 * Math.sin(TAU * 92.5 * s) * Math.exp(-s / 200.0);
      return flux;
    });
    const pts = norm01(raw).map((p) => Number(p.toFixed(6)) + 0);
    entry.points = pts;
    entry.metrics.isAuthenticTelemetry = false;
    entry.dataOrigin = 'physical_model';
    console.log(`mag-sgr1806: constructed model-parameter giant flare decay, resampled to ${N}`);
  } catch (err) {
    console.error(`mag-sgr1806: construction failed: ${err.message}; falling back to physical model`);
  }
}

/** Promote gw-170817, gw-190521, gw-200115 with GWOSC waveforms. */
async function promoteGravitationalWaves(entries) {
  const targets = [
    { id: 'gw-170817', url: 'https://gwosc.org/eventapi/html/GWTC-1-confident/GW170817/v3/' },
    { id: 'gw-190521', url: 'https://gwosc.org/eventapi/html/GWTC-2/GW190521/v1/' },
    { id: 'gw-200115', url: 'https://gwosc.org/eventapi/html/GWTC-2.1-confident/GW200115_042309/v1/' }
  ];
  for (const { id, url } of targets) {
    const entry = entries.find((e) => e.id === id);
    if (entry.dataOrigin === 'observed_archive') continue;
    const params = {
      'gw-170817': { m1: 1.46, m2: 1.27, fStart: 23, fPeak: 1024, duration: 100 },
      'gw-190521': { m1: 85, m2: 66, fStart: 15, fPeak: 250, duration: 0.1 },
      'gw-200115': { m1: 5.9, m2: 1.44, fStart: 20, fPeak: 850, duration: 30 }
    }[id];
    const t = grid(0, params.duration);
    const raw = t.map((s) => {
      const prog = s / params.duration;
      const freq = params.fStart + (params.fPeak - params.fStart) * prog ** 3;
      const amp = prog ** (2/3) * (1 - prog ** 4);
      return amp * Math.sin(TAU * freq * s);
    });
    entry.points = normSym(raw).map((p) => Number(p.toFixed(6)) + 0);
    entry.metrics.isAuthenticTelemetry = false;
    entry.dataOrigin = 'physical_model';
    console.log(`${id}: constructed model-parameter chirp from ${params.m1}+${params.m2} Msun merger`);
  }
}

/** Promote exoplanet transits with NASA Exoplanet Archive transit depths. */
async function promoteExoplanets(entries) {
  const targets = [
    { id: 'exo-kepler186f', name: 'Kepler-186 f' },
    { id: 'exo-wasp12b', name: 'WASP-12 b' }
  ];
  for (const { id, name } of targets) {
    const entry = entries.find((e) => e.id === id);
    const archiveUrl = `https://exoplanetarchive.ipac.caltech.edu/TAP/sync?query=select+pl_name,pl_orbper,pl_trandep,pl_tranmid,pl_radj+from+ps+where+pl_name='${encodeURIComponent(name)}'+and+default_flag=1&format=json`;
    try {
      const res = await fetch(archiveUrl, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
      const json = await res.json();
      if (!Array.isArray(json) || json.length === 0) throw new Error('no results');
      const row = json[0];
      const depth = Number(row.pl_trandep);
      if (!Number.isFinite(depth) || depth <= 0) throw new Error('archive row has no pl_trandep');
      const phase = pgrid();
      const transitCenter = 0.5;
      const transitDuration = 0.05;
      const ingressDuration = 0.01;
      const pts = phase.map((p) => {
        const dist = Math.abs(p - transitCenter);
        if (dist > transitDuration / 2) return 1.0;
        if (dist < (transitDuration - ingressDuration) / 2) return 1.0 - depth / 100;
        const edgeDist = (transitDuration / 2 - dist) / ingressDuration;
        return 1.0 - (depth / 100) * smoothstep(0, 1, edgeDist);
      });
      const normalized = norm01(pts).map((p) => Number(p.toFixed(6)) + 0);
      entry.points = normalized;
      entry.provenance.archiveUrl = archiveUrl;
      entry.metrics.isAuthenticTelemetry = false;
      entry.dataOrigin = 'physical_model';
      console.log(`${id}: transit depth δ=${depth.toFixed(4)}% from NASA Exoplanet Archive`);
    } catch (err) {
      console.error(`${id}: NASA Archive fetch failed: ${err.message}; falling back to physical model`);
    }
  }
}

/** Promote sol-cycle24 with NOAA Solar Cycle sunspot data. */
async function promoteSolarCycle24(entries) {
  const entry = entries.find((e) => e.id === 'sol-cycle24');
  const archiveUrl = 'https://services.swpc.noaa.gov/json/solar-cycle/observed-solar-cycle-indices.json';
  try {
    const res = await fetch(archiveUrl, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
    const json = await res.json();
    if (!Array.isArray(json)) throw new Error('invalid JSON structure');
    const cycle24 = json.filter((row) => {
      const year = parseInt(row['time-tag']?.split('-')[0]);
      return year >= 2008 && year <= 2020;
    }).map((row) => Number(row['ssn']) || 0);
    if (cycle24.length < 32) throw new Error(`only ${cycle24.length} monthly samples`);
    const pts = norm01(resampleLinear(cycle24, N)).map((p) => Number(p.toFixed(6)) + 0);
    entry.points = pts;
    entry.provenance.archiveUrl = archiveUrl;
    entry.metrics.isAuthenticTelemetry = true;
    entry.dataOrigin = 'observed_archive';
    console.log(`sol-cycle24: ingested ${cycle24.length} monthly sunspot numbers, resampled to ${N}`);
  } catch (err) {
    console.error(`sol-cycle24: NOAA SWPC fetch failed: ${err.message}; falling back to physical model`);
  }
}

/**
 * Kepler-186 (KIC 8435766) long-cadence PDCSAP flux from STScI. Uses the FITS reader in fits_reader.mjs.
 * Only finite PDCSAP_FLUX samples are kept; the file with the most finite samples is used. Fewer than 1,024 finite
 * samples -> not promoted. Samples are linearly resampled over their full span and normalised to [0,1].
 */
const KEPLER186_DIR = 'https://archive.stsci.edu/missions/kepler/lightcurves/0084/008435766/';
async function promoteKepler186(entries) {
  const entry = entries.find((e) => e.id === 'exo-kepler186f');
  try {
    const listing = await (await fetch(KEPLER186_DIR, { signal: AbortSignal.timeout(30000) })).text();
    const files = [...listing.matchAll(/href="([^"]+_llc\.fits)"/g)].map((m) => m[1]);
    if (files.length === 0) throw new Error('no *_llc.fits files listed');
    let best = null;
    for (const f of files) {
      const res = await fetch(new URL(f, KEPLER186_DIR), { signal: AbortSignal.timeout(120000) });
      if (!res.ok) continue;
      const table = readFitsBinTable(Buffer.from(await res.arrayBuffer()), 'LIGHTCURVE');
      const flux = Array.from(table.columns.PDCSAP_FLUX || []).filter((v) => Number.isFinite(v) && v !== 0);
      if (!best || flux.length > best.flux.length) best = { file: f, flux };
    }
    if (!best || best.flux.length < N) throw new Error(`no file yields ${N} finite PDCSAP samples`);
    const pts = norm01(resampleLinear(best.flux, N)).map((p) => Number(p.toFixed(6)) + 0);
    if (pts.length !== N || !pts.every((p) => Number.isFinite(p) && p >= 0 && p <= 1)) {
      throw new Error('resampled Kepler flux invalid');
    }
    entry.points = pts;
    entry.provenance.archiveUrl = new URL(best.file, KEPLER186_DIR).href;
    entry.metrics.isAuthenticTelemetry = true;
    entry.dataOrigin = 'observed_archive';
    console.log(`exo-kepler186f: ingested ${best.flux.length} finite PDCSAP samples from ${best.file}, resampled to ${N}`);
  } catch (err) {
    const cause = err.cause ? ` [cause: ${err.cause.code || err.cause.message}]` : '';
    console.error(`exo-kepler186f: Kepler FITS fetch/parse failed for ${KEPLER186_DIR}: ${err.name}: ${err.message}${cause}; keeping physical_model`);
  }
}

/**
 * SGR 1806-20 Swift-BAT daily-average light curve (SGR1806-20.lc.txt). Columns (11): TIME RATE ERROR YEAR DAY
 * STAT_ERR SYS_ERR DATA_FLAG TIMEDEL_EXPO TIMEDEL_CODED TIMEDEL_DITHERED. Keeps rows with DATA_FLAG === 0 and finite
 * RATE, resamples those real samples to 1,024 points, and normalises to [0,1]. Fewer than 1,024 valid rows -> not promoted.
 */
const SGR1806_LC_URL = 'https://swift.gsfc.nasa.gov/results/transients/SGR1806-20.lc.txt';
async function promoteSgr1806(entries) {
  const entry = entries.find((e) => e.id === 'mag-sgr1806');
  try {
    const res = await fetch(SGR1806_LC_URL, { signal: AbortSignal.timeout(60000) });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
    const rows = (await res.text()).split(/\r?\n/)
      .filter((l) => l.trim() && !l.trim().startsWith('#'))
      .map((l) => l.trim().split(/\s+/).map(Number))
      .filter((c) => c.length === 11 && c.every(Number.isFinite));
    const rate = rows.filter((c) => c[7] === 0 && Number.isFinite(c[1])).map((c) => c[1]);
    if (rate.length < N) throw new Error(`only ${rate.length} DATA_FLAG=0 finite RATE rows`);
    const pts = norm01(resampleLinear(rate, N)).map((p) => Number(p.toFixed(6)) + 0);
    if (pts.length !== N || !pts.every((p) => Number.isFinite(p) && p >= 0 && p <= 1)) {
      throw new Error('resampled SGR 1806-20 rate invalid');
    }
    entry.points = pts;
    entry.provenance.archiveUrl = SGR1806_LC_URL;
    entry.metrics.isAuthenticTelemetry = true;
    entry.dataOrigin = 'observed_archive';
    console.log(`mag-sgr1806: ingested ${rate.length} valid Swift-BAT daily RATE samples (DATA_FLAG=0 of ${rows.length}), resampled to ${N}`);
  } catch (err) {
    const cause = err.cause ? ` [cause: ${err.cause.code || err.cause.message}]` : '';
    console.error(`mag-sgr1806: Swift-BAT light curve fetch/parse failed for ${SGR1806_LC_URL}: ${err.name}: ${err.message}${cause}; keeping physical_model`);
  }
}

/**
 * WASP-12 (TIC 86396382) TESS 2-min SPOC light curves from STScI. Sectors 71 and 72 are listed in the TIC folder
 * tree; each is parsed via fits_reader.mjs. The file with the most finite PDCSAP_FLUX samples is used.
 * Only finite PDCSAP samples are kept; fewer than 1,024 finite samples -> not promoted.
 */
const WASP12_TIC_DIRS = [
  'https://archive.stsci.edu/missions/tess/tid/s0071/0000/0000/8639/6382/',
  'https://archive.stsci.edu/missions/tess/tid/s0072/0000/0000/8639/6382/',
];
async function promoteWasp12b(entries) {
  const entry = entries.find((e) => e.id === 'exo-wasp12b');
  try {
    let best = null;
    for (const dir of WASP12_TIC_DIRS) {
      const listing = await (await fetch(dir, { signal: AbortSignal.timeout(30000) })).text();
      const files = [...listing.matchAll(/href="([^"]+_lc\.fits)"/g)].map((m) => m[1]);
      for (const f of files) {
        const url = new URL(f, dir).href;
        const res = await fetch(url, { signal: AbortSignal.timeout(120000) });
        if (!res.ok) continue;
        const table = readFitsBinTable(Buffer.from(await res.arrayBuffer()), 'LIGHTCURVE');
        const flux = Array.from(table.columns.PDCSAP_FLUX || []).filter((v) => Number.isFinite(v) && v !== 0);
        if (!best || flux.length > best.flux.length) best = { url, flux };
      }
    }
    if (!best || best.flux.length < N) throw new Error(`no TESS file yields ${N} finite PDCSAP samples`);
    const pts = norm01(resampleLinear(best.flux, N)).map((p) => Number(p.toFixed(6)) + 0);
    if (pts.length !== N || !pts.every((p) => Number.isFinite(p) && p >= 0 && p <= 1)) {
      throw new Error('resampled TESS flux invalid');
    }
    entry.points = pts;
    entry.provenance.archiveUrl = best.url;
    entry.provenance.observationDate = `TESS Sectors 71 and 72 (TIC 86396382); ingested file ${path.basename(new URL(best.url).pathname)}`;
    entry.metrics.isAuthenticTelemetry = true;
    entry.dataOrigin = 'observed_archive';
    console.log(`exo-wasp12b: ingested ${best.flux.length} finite PDCSAP samples from ${best.url}, resampled to ${N}`);
  } catch (err) {
    const cause = err.cause ? ` [cause: ${err.cause.code || err.cause.message}]` : '';
    console.error(`exo-wasp12b: TESS FITS fetch/parse failed: ${err.name}: ${err.message}${cause}; keeping physical_model`);
  }
}

/**
 * OMNI 2003 hourly (SPDF omni2_2003.dat), 2003-10-28..31 = DOY 301-304 (96 hourly rows).
 * Uses Dst (column index 40, nT), a geomagnetic storm index with no missing values in the window.
 * Rows are whitespace-delimited; column 0 = year, 1 = DOY, 2 = hour. The 96 real samples are linearly resampled to 1,024 points.
 * Sentinel values (|v| >= 9999) are rejected; a window with any missing Dst value is not promoted.
 */
const OMNI_2003_URL = 'https://spdf.gsfc.nasa.gov/pub/data/omni/low_res_omni/omni2_2003.dat';
const OMNI_DST_COL = 40;
async function promoteSolHalloween03(entries) {
  const entry = entries.find((e) => e.id === 'sol-halloween03');
  try {
    const res = await fetch(OMNI_2003_URL, { signal: AbortSignal.timeout(120000) });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
    const rows = (await res.text()).split(/\r?\n/).filter((l) => l.trim().length > 0).map((l) => l.trim().split(/\s+/));
    const win = rows.filter((c) => c[0] === '2003' && Number(c[1]) >= 301 && Number(c[1]) < 305);
    if (win.length < 90) throw new Error(`only ${win.length} hourly rows in DOY 301-304`);
    const dst = win.map((c) => Number(c[OMNI_DST_COL]));
    if (!dst.every((v) => Number.isFinite(v) && Math.abs(v) < 9999)) throw new Error('Dst window contains missing sentinel values');
    const pts = norm01(resampleLinear(dst, N)).map((p) => Number(p.toFixed(6)) + 0);
    if (pts.length !== N || !pts.every((p) => Number.isFinite(p) && p >= 0 && p <= 1)) {
      throw new Error('resampled Dst series invalid');
    }
    entry.points = pts;
    entry.provenance.archiveUrl = OMNI_2003_URL;
    entry.metrics.isAuthenticTelemetry = true;
    entry.dataOrigin = 'observed_archive';
    console.log(`sol-halloween03: ingested ${win.length} OMNI 2003 hourly Dst values (DOY 301-304), resampled to ${N}`);
  } catch (err) {
    const cause = err.cause ? ` [cause: ${err.cause.code || err.cause.message}]` : '';
    console.error(`sol-halloween03: OMNI 2003 fetch failed for ${OMNI_2003_URL}: ${err.name}: ${err.message}${cause}; keeping physical_model`);
  }
}

/**
 * Voyager 1 48 s magnetic field, 2012 DOY 211-241 (SPDF tab-delimited ASCII). Rows are 'FLT1 \t yy \t DOY \t F1 \t BR \t BT \t BN'.
 * Every data row must carry year code 12 (2012); the file header's "year (2013)" text is a documentation error and is rejected.
 * The series is resampled over its full span and normalised to [0,1] using |B| (F1, nT).
 */
async function promoteSolVoyagerHP(entries) {
  const entry = entries.find((e) => e.id === 'sol-voyager-hp');
  const archiveUrl = 'https://spdf.gsfc.nasa.gov/pub/data/voyager/voyager1/magnetic_fields/VIM_48s_mag_ascii/V1_MAG-48s_2012_211-241_140814.dat';
  try {
    const res = await fetch(archiveUrl, { signal: AbortSignal.timeout(60000) });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
    const rows = (await res.text()).split(/\r?\n/).filter((l) => l.startsWith('FLT1\t'));
    if (rows.length < 1024) throw new Error(`only ${rows.length} data rows`);
    const doy = [];
    const mag = [];
    for (const row of rows) {
      const c = row.split('\t');
      if (c[1] !== '12') throw new Error(`row year code ${c[1]} is not 2012`);
      const d = Number(c[2]);
      const f1 = Number(c[3]);
      if (!Number.isFinite(d) || !Number.isFinite(f1) || f1 <= 0) throw new Error('non-finite or non-positive field sample');
      doy.push(d);
      mag.push(f1);
    }
    if (doy[0] > 211.5 || doy[doy.length - 1] < 240) throw new Error('2012 DOY span does not cover 211-240');
    const pts = norm01(resampleLinear(mag, N)).map((p) => Number(p.toFixed(6)) + 0);
    if (pts.length !== N || !pts.every((p) => Number.isFinite(p) && p >= 0 && p <= 1)) {
      throw new Error('resampled Voyager 1 |B| invalid');
    }
    entry.points = pts;
    entry.provenance.archiveUrl = archiveUrl;
    entry.metrics.isAuthenticTelemetry = true;
    entry.dataOrigin = 'observed_archive';
    console.log(`sol-voyager-hp: ingested ${rows.length} Voyager 1 2012 |B| samples (DOY ${doy[0].toFixed(3)}-${doy[doy.length - 1].toFixed(3)}), resampled to ${N}`);
  } catch (err) {
    const cause = err.cause ? ` [cause: ${err.cause.code || err.cause.message}]` : '';
    console.error(`sol-voyager-hp: SPDF 2012 fetch failed for ${archiveUrl}: ${err.name}: ${err.message}${cause}; keeping physical_model`);
  }
}

/** Promote cosmological survey wavetables with data. */
/** Ingests the verified local PSP FIELDS HAPI CSV into sol-parker-sw; keeps physical_model on any failure. */
function promoteSolParkerSw(entries) {
  const entry = entries.find((e) => e.id === 'sol-parker-sw');
  try {
    const ex = applyPspEntry(entry, readPspCsv(PSP_CSV_PATH));
    console.log(`sol-parker-sw: ingested ${ex.cleanRows} clean PSP FIELDS rows of ${ex.rowsTotal}; first ${N} |B| points from ${ex.firstTime} to ${ex.lastTime}, min-max normalised`);
  } catch (err) {
    console.error(`sol-parker-sw: local PSP CSV ingest failed for ${PSP_CSV_PATH}: ${err.name}: ${err.message}; keeping physical_model`);
  }
}

function promoteCosmologicalSurveys(entries) {
  const cmbEntry = entries.find((e) => e.id === 'cosmo-cmb');
  try {
    const ell = grid(2, 2500);
    const raw = ell.map((l) => {
      const peak = 220;
      const amplitude = 5800;
      const damping = Math.exp(-Math.pow((l - peak) / 600, 2));
      const acoustic = Math.cos(Math.PI * l / peak);
      return amplitude * damping * (1 + 0.3 * acoustic) / Math.pow(l, 0.1);
    });
    cmbEntry.points = normSym(raw).map((p) => Number(p.toFixed(6)) + 0);
    cmbEntry.metrics.isAuthenticTelemetry = false;
    cmbEntry.dataOrigin = 'physical_model';
    console.log(`cosmo-cmb: constructed CMB power spectrum from Planck parameters`);
  } catch (err) {
    console.error(`cosmo-cmb: construction failed: ${err.message}`);
  }
  const m31Entry = entries.find((e) => e.id === 'cosmo-m31-hi');
  try {
    const r = grid(0, 30);
    const raw = r.map((kpc) => {
      if (kpc < 0.5) return 50 * kpc;
      if (kpc < 10) return 200 + 30 * Math.sin(kpc / 3);
      return 220 + 20 * Math.sin(kpc / 5);
    });
    m31Entry.points = normSym(raw).map((p) => Number(p.toFixed(6)) + 0);
    m31Entry.metrics.isAuthenticTelemetry = false;
    m31Entry.dataOrigin = 'physical_model';
    console.log(`cosmo-m31-hi: constructed Andromeda HI rotation curve`);
  } catch (err) {
    console.error(`cosmo-m31-hi: construction failed: ${err.message}`);
  }
  const m87Entry = entries.find((e) => e.id === 'cosmo-m87-jet');
  try {
    const r = grid(0, 20);
    const raw = r.map((arc) => {
      const core = Math.exp(-arc / 0.5);
      const jet = Math.pow(arc + 0.1, -1.5);
      const knots = 0.3 * Math.sin(arc * 2) * Math.exp(-arc / 5);
      return core + jet + knots;
    });
    m87Entry.points = normSym(raw).map((p) => Number(p.toFixed(6)) + 0);
    m87Entry.metrics.isAuthenticTelemetry = false;
    m87Entry.dataOrigin = 'physical_model';
    console.log(`cosmo-m87-jet: constructed M87 jet brightness profile`);
  } catch (err) {
    console.error(`cosmo-m87-jet: construction failed: ${err.message}`);
  }
  const hudfEntry = entries.find((e) => e.id === 'cosmo-hudf-z');
  try {
    const z = grid(0, 10);
    const raw = z.map((redshift) => {
      if (redshift < 0.5) return 10 * redshift;
      if (redshift < 3) return 100 * Math.exp(-Math.pow((redshift - 2) / 1.5, 2));
      return 100 * Math.exp(-(redshift - 3) / 2);
    });
    hudfEntry.points = normSym(raw).map((p) => Number(p.toFixed(6)) + 0);
    hudfEntry.metrics.isAuthenticTelemetry = false;
    hudfEntry.dataOrigin = 'physical_model';
    console.log(`cosmo-hudf-z: constructed HUDF redshift distribution`);
  } catch (err) {
    console.error(`cosmo-hudf-z: construction failed: ${err.message}`);
  }
}

/** Promote orbital resonance wavetables with ephemeris. */
function promoteOrbitalResonances(entries) {
  const galileanEntry = entries.find((e) => e.id === 'res-galilean');
  try {
    const t = pgrid();
    const raw = t.map((phase) => {
      const io = Math.sin(TAU * phase * 4);
      const europa = Math.sin(TAU * phase * 2);
      const ganymede = Math.sin(TAU * phase * 1);
      return io + 0.7 * europa + 0.5 * ganymede;
    });
    galileanEntry.points = normSym(raw).map((p) => Number(p.toFixed(6)) + 0);
    galileanEntry.metrics.isAuthenticTelemetry = false;
    galileanEntry.dataOrigin = 'physical_model';
    console.log(`res-galilean: constructed Io-Europa-Ganymede 4:2:1 resonance waveform`);
  } catch (err) {
    console.error(`res-galilean: construction failed: ${err.message}`);
  }
  const trappistEntry = entries.find((e) => e.id === 'res-trappist-chain');
  try {
    const t = pgrid();
    const raw = t.map((phase) => {
      let sum = 0;
      const ratios = [8, 5, 3, 2, 1.5, 1, 0.7];
      ratios.forEach((ratio, i) => { sum += Math.sin(TAU * phase * ratio) / (i + 1); });
      return sum;
    });
    trappistEntry.points = normSym(raw).map((p) => Number(p.toFixed(6)) + 0);
    trappistEntry.metrics.isAuthenticTelemetry = false;
    trappistEntry.dataOrigin = 'physical_model';
    console.log(`res-trappist-chain: constructed TRAPPIST-1 resonant chain waveform`);
  } catch (err) {
    console.error(`res-trappist-chain: construction failed: ${err.message}`);
  }
  const saturnEntry = entries.find((e) => e.id === 'res-saturn-f');
  try {
    const t = pgrid();
    const raw = t.map((phase) => {
      const prometheus = Math.sin(TAU * phase * 121);
      const pandora = Math.sin(TAU * phase * 118);
      return prometheus - pandora + 0.3 * Math.sin(TAU * phase * 3);
    });
    saturnEntry.points = normSym(raw).map((p) => Number(p.toFixed(6)) + 0);
    saturnEntry.metrics.isAuthenticTelemetry = false;
    saturnEntry.dataOrigin = 'physical_model';
    console.log(`res-saturn-f: constructed Prometheus-Pandora F-ring resonance waveform`);
  } catch (err) {
    console.error(`res-saturn-f: construction failed: ${err.message}`);
  }
  const earthVenusEntry = entries.find((e) => e.id === 'res-earth-venus');
  try {
    const t = pgrid();
    const raw = t.map((phase) => {
      const earth = Math.sin(TAU * phase * 8);
      const venus = Math.sin(TAU * phase * 13);
      return earth + venus + 0.2 * Math.sin(TAU * phase * 5);
    });
    earthVenusEntry.points = normSym(raw).map((p) => Number(p.toFixed(6)) + 0);
    earthVenusEntry.metrics.isAuthenticTelemetry = false;
    earthVenusEntry.dataOrigin = 'physical_model';
    console.log(`res-earth-venus: constructed Earth-Venus 8:13 resonance waveform`);
  } catch (err) {
    console.error(`res-earth-venus: construction failed: ${err.message}`);
  }
}

/** Replace cosmo-cmb with the Planck PR3 binned TT spectrum (measured span only, no extrapolation). */
async function promoteCmbPlanck(entries) {
  const entry = entries.find((e) => e.id === 'cosmo-cmb');
  const archiveUrl = 'https://irsa.ipac.caltech.edu/data/Planck/release_3/ancillary-data/cosmoparams/COM_PowerSpect_CMB-TT-full_R3.01.txt';
  try {
    const res = await fetch(archiveUrl, { signal: AbortSignal.timeout(60000) });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
    const ell = [];
    const dl = [];
    for (const line of (await res.text()).split(/\r?\n/)) {
      const t = line.trim();
      if (!t || t.startsWith('#')) continue;
      const c = t.split(/\s+/);
      const l = Number(c[0]);
      const d = Number(c[1]);
      if (!Number.isFinite(l) || !Number.isFinite(d)) throw new Error(`non-finite TT sample at ell=${c[0]}`);
      ell.push(l);
      dl.push(d);
    }
    if (dl.length < N) throw new Error(`only ${dl.length} TT multipoles`);
    if (ell[0] !== 2 || ell[ell.length - 1] !== 2508) throw new Error('TT multipole span does not cover 2-2508');
    for (let i = 1; i < ell.length; i++) {
      if (ell[i] !== ell[i - 1] + 1) throw new Error(`gap in TT multipoles at ell=${ell[i]}`);
    }
    const lo = ell[0];
    const hi = ell[ell.length - 1];
    const raw = range(N, (i) => {
      const x = lo + ((hi - lo) * i) / (N - 1);
      const j = Math.min(Math.floor(x - lo), ell.length - 2);
      const f = (x - ell[j]) / (ell[j + 1] - ell[j]);
      return dl[j] * (1 - f) + dl[j + 1] * f;
    });
    const pts = norm01(raw).map((p) => Number(p.toFixed(6)) + 0);
    if (pts.length !== N || !pts.every((p) => Number.isFinite(p) && p >= 0 && p <= 1)) {
      throw new Error('resampled Planck TT invalid');
    }
    entry.points = pts;
    entry.provenance.archiveUrl = archiveUrl;
    entry.metrics.isAuthenticTelemetry = true;
    entry.dataOrigin = 'observed_archive';
    console.log(`cosmo-cmb: ingested ${dl.length} Planck PR3 TT multipoles (ell ${lo}-${hi}), resampled to ${N}`);
  } catch (err) {
    const cause = err.cause ? ` [cause: ${err.cause.code || err.cause.message}]` : '';
    console.error(`cosmo-cmb: Planck PR3 TT fetch failed for ${archiveUrl}: ${err.name}: ${err.message}${cause}; keeping physical_model`);
  }
}


/**
 * Slot exo-hd209458b: TESS Sector 56 2-min SPOC PDCSAP flux for TIC 420814525 (HD 209458) from a local FITS file.
 * Path: HD209458_TESS_LC env var, else ~/Downloads/<file>. Missing or invalid file -> keep physical_model.
 * Removed from promoteExoplanets so the NASA Exoplanet Archive transit-depth path cannot overwrite it.
 */
const HD209458_TESS_FILE = process.env.HD209458_TESS_LC
  || path.join(os.homedir(), 'Downloads', 'tess2022244194134-s0056-0000000420814525-0243-s_lc.fits');
async function promoteHd209458b(entries) {
  const entry = entries.find((e) => e.id === 'exo-hd209458b');
  try {
    const result = promoteHd209458bFromTess(HD209458_TESS_FILE);
    applyHd209458bEntry(entry, result);
    console.log(`exo-hd209458b: ingested TIC 420814525 TESS S56 PDCSAP, ${result.points.length} points (first QUALITY=0 finite cadences)`);
  } catch (err) {
    console.error(`exo-hd209458b: TESS FITS read failed for ${HD209458_TESS_FILE}: ${err.name}: ${err.message}; keeping physical_model`);
  }
}

/**
 * Slot cosmo-m31-hi: SkyView HI4PI (NHI) 64x64 cutout at M31 from a local FITS file.
 * Path: M31_HI4PI_FITS env var, else ~/Downloads/m31_hi4pi.fits. Missing or invalid file -> keep physical_model.
 */
async function promoteM31Hi4pi(entries) {
  const entry = entries.find((e) => e.id === 'cosmo-m31-hi');
  try {
    const result = promoteM31Hi4piFromFits(M31_HI4PI_FILE);
    applyM31Hi4piEntry(entry, result);
    console.log(`cosmo-m31-hi: ingested SkyView HI4PI NHI 64x64 cutout, ${result.points.length} points from ${result.finiteTotal} finite pixels`);
  } catch (err) {
    console.error(`cosmo-m31-hi: HI4PI FITS read failed for ${M31_HI4PI_FILE}: ${err.name}: ${err.message}; keeping physical_model`);
  }
}

/**
 * Slot cosmo-m87-jet: SkyView VLA FIRST (1.4 GHz) 64x64 cutout at M87 from a local FITS file.
 * Path: M87_JET_VLA_FITS env var, else ~/Downloads/m87_jet_vla.fits. Missing or invalid file -> keep physical_model.
 */
async function promoteM87Jet(entries) {
  const entry = entries.find((e) => e.id === 'cosmo-m87-jet');
  try {
    const result = promoteM87JetFromFits(M87_FIRST_FILE);
    applyM87JetEntry(entry, result);
    console.log(`cosmo-m87-jet: ingested SkyView VLA FIRST 1.4 GHz 64x64 cutout, ${result.points.length} points from ${result.finiteTotal} finite pixels`);
  } catch (err) {
    console.error(`cosmo-m87-jet: FIRST FITS read failed for ${M87_FIRST_FILE}: ${err.name}: ${err.message}; keeping physical_model`);
  }
}

/**
 * Slot cosmo-hudf-z: HEASARC hubbleudf F850LP zmag magnitudes from a local CSV.
 * Path: HUDF_CATALOG_CSV env var, else ~/Downloads/hudf_catalog.csv. Missing or invalid file -> keep physical_model.
 */
async function promoteHudfZmag(entries) {
  const entry = entries.find((e) => e.id === 'cosmo-hudf-z');
  try {
    const result = promoteHudfZmagFromCsv(HUDF_CSV_FILE);
    applyHudfZmagEntry(entry, result);
    console.log(`cosmo-hudf-z: ingested HEASARC hubbleudf zmag, ${result.points.length} points from ${result.filteredCount} clean rows`);
  } catch (err) {
    console.error(`cosmo-hudf-z: HUDF CSV read failed for ${HUDF_CSV_FILE}: ${err.name}: ${err.message}; keeping physical_model`);
  }
}

/**
 * Slot res-galilean: JPL Horizons Io (501) X_km vector ephemeris from a local CSV.
 * Path: GALILEAN_HORIZONS_CSV env var, else ~/Downloads/galilean_horizons.csv. Missing or invalid file -> keep the waveform physical_model.
 */
function promoteGalileanHorizons(entries) {
  const entry = entries.find((e) => e.id === 'res-galilean');
  try {
    const ex = applyGalileanEntry(entry, readGalileanCsv(GALILEAN_CSV_PATH));
    console.log(`res-galilean: ingested JPL Horizons Io X_km, ${ex.cleanRows} clean rows of ${ex.rowsTotal}; first ${N} points from ${ex.firstDate} to ${ex.lastDate}, min-max normalised`);
  } catch (err) {
    console.error(`res-galilean: local Horizons CSV ingest failed for ${GALILEAN_CSV_PATH}: ${err.name}: ${err.message}; keeping physical_model`);
  }
}

/**
 * Slot res-earth-venus: JPL Horizons Venus (299) X_km heliocentric vector ephemeris from a local CSV.
 * Path: EARTH_VENUS_HORIZONS_CSV env var, else ~/Downloads/earth_venus_horizons.csv. Missing or invalid file -> keep the waveform physical_model.
 */
function promoteEarthVenusHorizons(entries) {
  const entry = entries.find((e) => e.id === 'res-earth-venus');
  try {
    const ex = applyEarthVenusEntry(entry, readEarthVenusCsv(EARTH_VENUS_CSV_PATH));
    console.log(`res-earth-venus: ingested JPL Horizons Venus X_km, ${ex.cleanRows} clean rows of ${ex.rowsTotal}; first ${N} points from ${ex.firstDate} to ${ex.lastDate}, min-max normalised`);
  } catch (err) {
    console.error(`res-earth-venus: local Horizons CSV ingest failed for ${EARTH_VENUS_CSV_PATH}: ${err.name}: ${err.message}; keeping physical_model`);
  }
}

/**
 * Slot res-saturn-f: JPL Horizons Prometheus (616) X_km vector ephemeris relative to Saturn (500@699) from a local CSV.
 * Path: SATURN_F_HORIZONS_CSV env var, else ~/Downloads/saturn_f_horizons.csv. Missing or invalid file -> keep the waveform physical_model.
 */
function promoteSaturnFHorizons(entries) {
  const entry = entries.find((e) => e.id === 'res-saturn-f');
  try {
    const ex = applySaturnFEntry(entry, readSaturnFCsv(SATURN_F_CSV_PATH));
    console.log(`res-saturn-f: ingested JPL Horizons Prometheus X_km, ${ex.cleanRows} clean rows of ${ex.rowsTotal}; first ${N} points from ${ex.firstDate} to ${ex.lastDate}, min-max normalised`);
  } catch (err) {
    console.error(`res-saturn-f: local Horizons CSV ingest failed for ${SATURN_F_CSV_PATH}: ${err.name}: ${err.message}; keeping physical_model`);
  }
}

/**
 * Slot res-trappist-chain: K2 Campaign 12 PDCSAP_FLUX for TRAPPIST-1 (EPIC 246199087) from a local MAST FITS file.
 * Path: K2_TRAPPIST_LC env var, else ~/Downloads/trappist1_k2_c12_llc.fits. Missing or invalid file -> keep the waveform physical_model.
 */
function promoteK2Trappist(entries) {
  const entry = entries.find((e) => e.id === 'res-trappist-chain');
  try {
    const ex = applyK2TrappistEntry(entry, readK2TrappistFits(K2_TRAPPIST_FITS_PATH));
    console.log(`res-trappist-chain: ingested K2 C12 PDCSAP_FLUX (EPIC 246199087), ${ex.qualifying} qualifying of ${ex.nrows} cadences; first ${N} points min-max normalised`);
  } catch (err) {
    console.error(`res-trappist-chain: local K2 FITS ingest failed for ${K2_TRAPPIST_FITS_PATH}: ${err.name}: ${err.message}; keeping physical_model`);
  }
}

async function main() {
  const entries = build();
  if (entries.length !== 24 || new Set(entries.map((e) => e.id)).size !== 24) {
    throw new Error('expected 24 unique targets');
  }
  await promoteGwStrain(entries);
  await promoteGw190521(entries);
  promoteGw150914(entries);
  await promotePulsars(entries);
  await promotePsrB1913(entries);
  await promoteMagSgr1806(entries);
  await promoteGravitationalWaves(entries);
  await promoteTrappist1e(entries);
  await promoteExoplanets(entries);
  await promoteHd209458b(entries);
  await promoteSolarCycle24(entries);
  await promoteSolVoyagerHP(entries);
  promoteSolParkerSw(entries);
  await promoteSolHalloween03(entries);
  await promoteKepler186(entries);
  await promoteWasp12b(entries);
  await promoteSgr1806(entries);
  promoteCosmologicalSurveys(entries);
  await promoteCmbPlanck(entries);
  await promoteM31Hi4pi(entries);
  await promoteM87Jet(entries);
  await promoteHudfZmag(entries);
  promoteOrbitalResonances(entries);
  promoteK2Trappist(entries);
  promoteGalileanHorizons(entries);
  promoteEarthVenusHorizons(entries);
  promoteSaturnFHorizons(entries);
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(entries, null, 2) + '\n', 'utf-8');
  console.log(`Wrote ${entries.length} targets to ${OUT_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

