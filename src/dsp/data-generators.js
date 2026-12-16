// ⚠️ DEPRECATED: This file is retained for legacy procedural fallback generation only.
// Runtime components MUST import from '../data/telemetryLoader.js' instead.
// All telemetry data now sources EXCLUSIVELY from 'telemetryRegistry.json'.

import telemetryRegistry from '../data/telemetryRegistry.json';

// --- CANONICAL TELEMETRY REGISTRY (single source of truth for the 24 stock targets) ---

/** The 6 locked stock categories, in display order. */
export const STOCK_CATEGORIES = Object.freeze([
  Object.freeze({ id: 'pulsars-magnetars', label: 'Pulsars & Magnetars' }),
  Object.freeze({ id: 'gravitational-waves', label: 'Gravitational Waves' }),
  Object.freeze({ id: 'exoplanet-transits', label: 'Exoplanet Transits' }),
  Object.freeze({ id: 'solar-heliophysics', label: 'Solar & Heliophysics' }),
  Object.freeze({ id: 'cosmological-surveys', label: 'Cosmological Surveys' }),
  Object.freeze({ id: 'orbital-resonances', label: 'Orbital Resonances' })
]);

const REGISTRY_BY_ID = new Map(telemetryRegistry.map((t) => [t.id, t]));

/** Canonical 24-target list, ordered by the 6 locked categories (registry order within a category). */
export const STOCK_TARGETS = Object.freeze(
  STOCK_CATEGORIES.flatMap((cat) =>
    telemetryRegistry
      .filter((t) => t.category === cat.id)
      .map((t) => Object.freeze({ id: t.id, name: t.name, category: t.category, categoryLabel: cat.label }))
  )
);

/** Targets grouped by category: [{ id, label, targets: [...] }] in locked category order. */
export const STOCK_TARGETS_BY_CATEGORY = Object.freeze(
  STOCK_CATEGORIES.map((cat) =>
    Object.freeze({ id: cat.id, label: cat.label, targets: STOCK_TARGETS.filter((t) => t.category === cat.id) })
  )
);

/** Legacy (pre-registry) dataset ids -> canonical registry ids, so old tracks / sessions keep a valid dataset. */
export const LEGACY_DATASET_ALIASES = Object.freeze({
  'pulsar-vela': 'psr-vela',
  'pulsar-crab': 'psr-crab',
  'pulsar-grs1915': 'psr-b1913',
  'magnetar-sgr': 'mag-sgr1806',
  'frb-repeater': 'mag-sgr1806',
  'ligo-chirp': 'gw-150914',
  'ligo-neutron': 'gw-170817',
  'ligo-gw190412': 'gw-200115',
  'ligo-gw190521': 'gw-190521',
  'exo-trappist': 'exo-trappist1e',
  'exo-kepler': 'exo-kepler186f',
  'exo-wasp': 'exo-wasp12b',
  'exo-hd189733b': 'exo-hd209458b',
  'sdo-quiet': 'sol-cycle24',
  'sdo-flare': 'sol-halloween03',
  'sdo-cme': 'sol-halloween03',
  'solar-parker': 'sol-parker-sw',
  'voyager-plasma': 'sol-voyager-hp',
  'cmb-planck': 'cosmo-cmb',
  'smbh-perseus': 'cosmo-m87-jet',
  'quasar-3c273': 'cosmo-m87-jet',
  'plasma-juno': 'res-galilean',
  'plasma-cassini': 'res-saturn-f',
  'transient-kic': 'res-earth-venus'
});

/** True when `id` is one of the 24 canonical registry ids. */
export const isStockTargetId = (id) => REGISTRY_BY_ID.has(id);

/** Maps a legacy id to its canonical registry id; canonical ids pass through; anything else returns unchanged. */
export function resolveDatasetId(id) {
  if (REGISTRY_BY_ID.has(id)) return id;
  return Object.prototype.hasOwnProperty.call(LEGACY_DATASET_ALIASES, id) ? LEGACY_DATASET_ALIASES[id] : id;
}

/**
 * Loads a stock target from the telemetry registry (accepts legacy ids via the alias map).
 * Returns null for unknown ids (e.g. custom_ ingests).
 */
export function loadStockDataset(id) {
  const entry = REGISTRY_BY_ID.get(resolveDatasetId(id));
  if (!entry) return null;
  const { observatory, instrument, observationDate, archiveUrl, scienceBlurb } = entry.provenance;
  const { sampleCount, domainUnit, valueRange } = entry.metrics;
  return {
    id: entry.id,
    name: entry.name,
    category: entry.category,
    categoryLabel: entry.categoryLabel,
    archetype: entry.archetype,
    ...(entry.periodMs != null ? { periodMs: entry.periodMs } : {}),
    datapoints: entry.points.slice(),
    provenance: { observatory, instrument, observationDate, archiveUrl, scienceBlurb },
    metrics: { sampleCount, domainUnit, valueRange: [...valueRange] }
  };
}

/**
 * Registry points normalized to [0,1] using the target's declared valueRange (Float32Array).
 * Direct registry ids only; legacy ids return null so their procedural renderers stay untouched.
 */
export function getStockSamples(id) {
  const entry = REGISTRY_BY_ID.get(id);
  if (!entry) return null;
  const [lo, hi] = entry.metrics.valueRange;
  const span = hi - lo || 1;
  const out = new Float32Array(entry.points.length);
  for (let i = 0; i < out.length; i++) out[i] = Math.max(0, Math.min(1, (entry.points[i] - lo) / span));
  return out;
}

/**
 * Native rotation periods (seconds) of single-rotation EPN pulse profiles. The magnetar giant flare is a
 * time-domain light curve (not a single rotation profile), so it is intentionally absent and phrase-stretches.
 */
export const PULSAR_NATIVE_PERIODS_SEC = Object.freeze({
  'psr-vela': 0.0893,   // PSR B0833-45, ~11.2 Hz
  'psr-crab': 0.0335,   // PSR B0531+21, ~29.85 Hz
  'psr-b1913': 0.05903  // PSR B1913+16, ~16.9 Hz
});

export const REPEAT_MODES = Object.freeze({ NATIVE: 'native-period', STRETCH: 'phrase-stretch' });

/**
 * Resolves how a dataset fills a loop phrase. Pulsar-category datasets with a known rotation period tile at
 * that period ('native-period'); everything else (GW chirps, flares, transits, custom) is stretched across the
 * phrase. `override` ('native-period' | 'phrase-stretch') forces a mode when it is valid for the dataset.
 */
export function getRepeatInfo(id, override = null) {
  const entry = REGISTRY_BY_ID.get(id);
  const periodSec = (entry && entry.category === 'pulsars-magnetars' && PULSAR_NATIVE_PERIODS_SEC[id]) || 0;
  if (override === REPEAT_MODES.STRETCH || !periodSec) return { repeatMode: REPEAT_MODES.STRETCH, periodSec: 0 };
  return { repeatMode: REPEAT_MODES.NATIVE, periodSec };
}

/**
 * Whole number of rotations that fit the loop (>= 1). Rounded to an integer so the loop seam is phase-continuous;
 * the effective period is loopSeconds / cycles (within half a period of the true value).
 */
export function tileCycleCount(loopSeconds, periodSec) {
  const loop = Number(loopSeconds);
  const period = Number(periodSec);
  if (!(loop > 0) || !(period > 0)) return 1;
  return Math.max(1, Math.round(loop / period));
}

/** Tiles a single-rotation profile `cycles` times into `length` samples (linear read). Pure; Float32Array. */
export function tilePulseTrain(samples, length, cycles) {
  const out = new Float32Array(Math.max(0, length | 0));
  const n = samples ? samples.length : 0;
  if (n < 1 || out.length === 0) return out;
  const last = n - 1;
  for (let i = 0; i < out.length; i++) {
    const pos = (((i * cycles) / out.length) % 1) * last;
    const i0 = Math.floor(pos);
    const i1 = Math.min(last, i0 + 1);
    out[i] = samples[i0] + (samples[i1] - samples[i0]) * (pos - i0);
  }
  return out;
}

/** Track-state payload for a stock selection: the full datapoints array plus its provenance object. */
export function getStockTrackFields(id) {
  const ds = loadStockDataset(id);
  // `points` / `telemetryData` are aliases of the same array so legacy consumers never read undefined.
  return ds ? { datapoints: ds.datapoints, points: ds.datapoints, telemetryData: ds.datapoints, provenance: ds.provenance, archetype: ds.archetype, periodMs: ds.periodMs } : {};
}


export const nerdBlurbs = {
    'sdo-quiet': "Data from the Solar Dynamics Observatory tracking 14 days of superheated plasma boiling on the sun's surface. The slow, bubbling random-walk of the magnetic flux creates naturally evolving, organic swells.",
    'sdo-flare': "Raw x-ray flux data from a massive X-class solar flare in September 2017. The sudden, violent electromagnetic tearing creates intense, chaotic transient spikes perfect for aggressive distortion.",
    'sdo-cme': "Coronal Mass Ejection shock front density data. Billions of tons of magnetized plasma blasted across the solar system, forming a slow-building supersonic bow shock with massive low-frequency turbulent compression.",
    'pulsar-vela': "Radio emission data from a collapsed, spinning neutron star 1,000 light-years away. Because it rotates exactly 11.19 times per second, its beam of radiation acts as a mathematically perfect cosmic metronome.",
    'pulsar-crab': "Optical and radio data from the remnant of a supernova recorded in 1054 AD. It spins 30 times per second, emitting a dense, machine-gun-like pulse of radiation with a remarkably sharp attack.",
    'magnetar-sgr': "Telemetry from the record-breaking 2004 hyper-flare on Magnetar SGR 1806-20. The star's crust fractured in a colossal starquake, ringing with Quasi-Periodic Oscillations (QPOs) like a cosmic bell.",
    'ligo-chirp': "The exact strain data from LIGO detecting two black holes colliding. As they spiral inward, they orbit faster and faster until merging, creating a classic, accelerating exponential 'chirp' in both frequency and amplitude.",
    'ligo-neutron': "Strain data from two neutron stars tearing each other apart. Because neutron stars are less massive than black holes, the inward spiral takes longer and sweeps into a much higher, denser frequency band.",
    'exo-trappist': "A light curve from an Earth-sized planet passing in front of an ultra-cool dwarf star. The physical blockage of starlight creates a smooth, U-shaped dip in volume, perfect for heavy, rhythmic sidechain ducking.",
    'exo-kepler': "Transit photometry data from the Kepler Space Telescope. The planet crosses the star's disc at a sharp angle, creating a steep, V-shaped attenuation envelope amidst a sea of high-frequency stellar noise.",
    'exo-wasp': "High-precision photometry of Hot Jupiter WASP-12b orbiting so close to its star that tidal gravitational forces have stretched the planet into an egg. The light curve shows continuous phase-curve modulation and asymmetric transit ingress.",
    'cmb-planck': "Microwave temperature anisotropy map from the ESA Planck satellite. Captures sound waves echoing through the plasma of the infant universe 380,000 years after the Big Bang, tuned to fundamental acoustic peaks.",
    'voyager-plasma': "Plasma Wave Science (PWS) instrument data from Voyager 1 crossing the Heliopause into interstellar space. Density jumps trigger electron plasma oscillations that whistle into eerie cosmic glissandos.",
    'smbh-perseus': "Chandra X-ray Observatory observations of ripples in the Perseus galaxy cluster's gas. Generated by a supermassive black hole blasting sound waves 57 octaves below middle C, transposed into an infrasonic sub-bass drone.",
    'frb-repeater': "Radio dispersion data from repeating Fast Radio Burst FRB 121102. Passing through intergalactic plasma delays lower frequencies, generating consecutive downward-sweeping radio pulses dubbed the 'sad trombone' effect.",
    'quasar-3c273': "Optical reverberation mapping of Quasar 3C 273, the first quasar ever identified. Energetic x-rays from the central supermassive black hole heat the swirling accretion disk, producing relativistic turbulent optical flickers.",
  'solar-parker': {
    source: 'NASA Parker Solar Probe / SWEAP Telemetry',
    blurb: 'Alfvénic magnetic switchback where solar wind abruptly doubles in speed and reverses direction. Stepped sample-and-hold pitch modulation over convective solar plasma.'
  },
  'pulsar-grs1915': {
    source: 'NASA RXTE / PCA X-ray Timing Explorer',
    blurb: 'Microquasar GRS 1915+105 "Heartbeat". Cyclic accretion-ejection instability around a 14-solar-mass black hole producing organic low-frequency double pulses.'
  },
  'ligo-gw190412': {
    source: 'LIGO-Virgo Collaboration O3 Strain Record',
    blurb: 'Asymmetric binary black hole merger (30 M☉ and 8 M☉). Emits a prominent (l=3, m=3) multipole overtone ringing at a musical 3:2 perfect fifth above the chirp fundamental.'
  },
  'ligo-gw190521': {
    source: 'LIGO-Virgo Collaboration Gravitational Wave Telemetry',
    blurb: 'Intermediate-mass black hole collision creating a 142 M☉ remnant. Deep, earth-shaking sub-60Hz transient impact followed by rapid ringdown decay.'
  },
  'exo-hd189733b': {
    source: 'HST & Spitzer Exoplanet Transit Photometry',
    blurb: 'Scorched gas giant with 5,400 mph winds and horizontal silicate glass rain. Extreme Doppler shifts, violent tearing wind filters, and deep transit absorption notches.'
  },
};

// Registry science blurbs (keyed by canonical id) so the visualizer readout covers all 24 targets.
telemetryRegistry.forEach((t) => {
  nerdBlurbs[t.id] = { source: t.provenance.observatory, blurb: t.provenance.scienceBlurb };
});

// Legacy preset ids alias to canonical registry targets, so their readout reuses the registry blurb (no stale physics).
['plasma-juno', 'plasma-cassini', 'transient-kic'].forEach((legacy) => {
  nerdBlurbs[legacy] = nerdBlurbs[LEGACY_DATASET_ALIASES[legacy]];
});

export const scalePitchClasses = {
    cMinorPent: [0, 3, 5, 7, 10],
    gMinorPent: [0, 2, 5, 7, 10],
    aMinor: [0, 2, 4, 5, 7, 9, 11],
    dDorian: [0, 2, 4, 5, 7, 9, 11],
    cMajorPent: [0, 2, 4, 7, 9],
    eMinor: [0, 2, 4, 6, 7, 9, 11],
    fLydian: [0, 2, 4, 5, 7, 9, 11],
    cosmicPhrygian: [0, 2, 3, 6, 7, 9, 10],
    wholeTone: [0, 2, 4, 6, 8, 10],
    // Modes & Exotic (practical keys). Mirrors scaleConstants.js.
    cDorian: [0, 2, 3, 5, 7, 9, 10],
    eDorian: [1, 2, 4, 6, 7, 9, 11],
    fsDorian: [1, 3, 4, 6, 8, 9, 11],
    ePhrygian: [0, 2, 4, 5, 7, 9, 11],
    fsPhrygian: [1, 2, 4, 6, 7, 9, 11],
    cLydian: [0, 2, 4, 6, 7, 9, 11],
    eLydian: [1, 3, 4, 6, 8, 10, 11],
    gLydian: [1, 2, 4, 6, 7, 9, 11],
    gMixolydian: [0, 2, 4, 5, 7, 9, 11],
    aMixolydian: [1, 2, 4, 6, 7, 9, 11],
    dMixolydian: [0, 2, 4, 6, 7, 9, 11],
    bLocrian: [0, 2, 4, 5, 7, 9, 11],
    cHarmonicMinor: [0, 2, 3, 5, 7, 8, 11],
    aHarmonicMinor: [0, 2, 4, 5, 8, 9, 11],
    bHarmonicMinor: [1, 2, 4, 6, 7, 10, 11],
    cMelodicMinor: [0, 2, 3, 5, 7, 9, 11],
    aMelodicMinor: [0, 2, 4, 6, 8, 9, 11],
    cPhrygianDominant: [0, 1, 4, 5, 7, 8, 10],
    ePhrygianDominant: [0, 2, 4, 5, 8, 9, 11],
    cHirajoshi: [0, 2, 3, 7, 8],
    aHirajoshi: [0, 4, 5, 9, 11],
    cWholeTone: [0, 2, 4, 6, 8, 10],
    // Beginner key set (12 roots, C through B). Existing keys above are unchanged.
    dbMinorPent: [1, 4, 6, 8, 11],
    dMinorPent: [0, 2, 5, 7, 9],
    ebMinorPent: [1, 3, 6, 8, 10],
    eMinorPent: [2, 4, 7, 9, 11],
    fMinorPent: [0, 3, 5, 8, 10],
    fsMinorPent: [1, 4, 6, 9, 11],
    abMinorPent: [1, 3, 6, 8, 11],
    aMinorPent: [0, 2, 4, 7, 9],
    bbMinorPent: [1, 3, 5, 8, 10],
    bMinorPent: [2, 4, 6, 9, 11],
    cNaturalMinor: [0, 2, 3, 5, 7, 8, 10],
    dbNaturalMinor: [1, 3, 4, 6, 8, 9, 11],
    dNaturalMinor: [0, 2, 4, 5, 7, 9, 10],
    ebNaturalMinor: [1, 3, 5, 6, 8, 10, 11],
    fNaturalMinor: [0, 1, 3, 5, 7, 8, 10],
    fsNaturalMinor: [1, 2, 4, 6, 8, 9, 11],
    gNaturalMinor: [0, 2, 3, 5, 7, 9, 10],
    abNaturalMinor: [1, 3, 4, 6, 8, 10, 11],
    bbNaturalMinor: [0, 1, 3, 5, 6, 8, 10],
    bNaturalMinor: [1, 2, 4, 6, 7, 9, 11],
    cMajor: [0, 2, 4, 5, 7, 9, 11],
    dbMajor: [0, 1, 3, 5, 6, 8, 10],
    dMajor: [1, 2, 4, 6, 7, 9, 11],
    ebMajor: [0, 2, 3, 5, 7, 8, 10],
    eMajor: [1, 3, 4, 6, 8, 9, 11],
    fMajor: [0, 2, 4, 5, 7, 9, 10],
    fsMajor: [1, 3, 5, 6, 8, 10, 11],
    gMajor: [0, 2, 4, 6, 7, 9, 11],
    abMajor: [0, 1, 3, 5, 7, 8, 10],
    aMajor: [1, 2, 4, 6, 8, 9, 11],
    bbMajor: [0, 2, 3, 5, 7, 9, 10],
    bMajor: [1, 3, 4, 6, 8, 10, 11]
};

export const scaleRootMidi = {
    cMinorPent: 60,
    gMinorPent: 55,
    aMinor: 57,
    dDorian: 62,
    cMajorPent: 60,
    eMinor: 64,
    fLydian: 65,
    cosmicPhrygian: 62,
    wholeTone: 60,
    cDorian: 60,
    eDorian: 64,
    fsDorian: 66,
    ePhrygian: 64,
    fsPhrygian: 66,
    cLydian: 60,
    eLydian: 64,
    gLydian: 67,
    gMixolydian: 67,
    aMixolydian: 69,
    dMixolydian: 62,
    bLocrian: 71,
    cHarmonicMinor: 60,
    aHarmonicMinor: 69,
    bHarmonicMinor: 71,
    cMelodicMinor: 60,
    aMelodicMinor: 69,
    cPhrygianDominant: 60,
    ePhrygianDominant: 64,
    cHirajoshi: 60,
    aHirajoshi: 69,
    cWholeTone: 60,
    dbMinorPent: 61,
    dMinorPent: 62,
    ebMinorPent: 63,
    eMinorPent: 64,
    fMinorPent: 65,
    fsMinorPent: 66,
    abMinorPent: 68,
    aMinorPent: 69,
    bbMinorPent: 70,
    bMinorPent: 71,
    cNaturalMinor: 60,
    dbNaturalMinor: 61,
    dNaturalMinor: 62,
    ebNaturalMinor: 63,
    fNaturalMinor: 65,
    fsNaturalMinor: 66,
    gNaturalMinor: 67,
    abNaturalMinor: 68,
    bbNaturalMinor: 70,
    bNaturalMinor: 71,
    cMajor: 60,
    dbMajor: 61,
    dMajor: 62,
    ebMajor: 63,
    eMajor: 64,
    fMajor: 65,
    fsMajor: 66,
    gMajor: 67,
    abMajor: 68,
    aMajor: 69,
    bbMajor: 70,
    bMajor: 71
};

export function getNearestScaleFreq(freq, scaleKey) {
    if (freq <= 10) return freq;
    const midi = 69 + 12 * Math.log2(freq / 440);
    const roundedMidi = Math.round(midi);
    const semitone = ((roundedMidi % 12) + 12) % 12;
    const allowed = scalePitchClasses[scaleKey] || [0, 2, 3, 5, 7, 8, 10];
    let minDiff = 999, bestDiff = 0;
    for (let i = 0; i < allowed.length; i++) {
        const pc = allowed[i];
        let diff = pc - semitone;
        if (diff > 6) diff -= 12; 
        if (diff < -6) diff += 12;
        if (Math.abs(diff) < minDiff) { 
            minDiff = Math.abs(diff); 
            bestDiff = diff; 
        }
    }
    return 440 * Math.pow(2, ((roundedMidi + bestDiff) - 69) / 12);
}
// -- Playback archetypes (Ingest Lab Mode A) ----------------------------------
export const ARCHETYPES = Object.freeze({ SWEEP: 'event-sweep', PULSE: 'pulse-train', WAVETABLE: 'wavetable' });
export const DEFAULT_PULSE_PERIOD_MS = 89.3;
export const PULSE_PERIOD_MIN_MS = 1.0;
export const PULSE_PERIOD_MAX_MS = 2000.0;

/** Clamps a rotational period (ms) into [1.0, 2000.0]; non-numeric input falls back to 89.3 ms. */
export function clampPeriodMs(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return DEFAULT_PULSE_PERIOD_MS;
  return Math.min(PULSE_PERIOD_MAX_MS, Math.max(PULSE_PERIOD_MIN_MS, n));
}

/** Returns a valid archetype id, or the fallback when `value` is unknown. */
export function normalizeArchetype(value, fallback = ARCHETYPES.SWEEP) {
  return Object.values(ARCHETYPES).includes(value) ? value : fallback;
}

/** Stock pulsars default to 'pulse-train'; everything else (including custom uploads) to 'event-sweep'. */
export function defaultArchetypeForId(id) {
  const baked = REGISTRY_BY_ID.get(resolveDatasetId(id));
  if (baked && Object.values(ARCHETYPES).includes(baked.archetype)) return baked.archetype;
  return getRepeatInfo(id).repeatMode === REPEAT_MODES.NATIVE ? ARCHETYPES.PULSE : ARCHETYPES.SWEEP;
}

/** Default rotational period (ms) for a stock id (its native period) or 89.3 ms. */
export function defaultPeriodMsForId(id) {
  const baked = REGISTRY_BY_ID.get(resolveDatasetId(id));
  if (baked && Number(baked.periodMs) > 0) return clampPeriodMs(baked.periodMs);
  const { periodSec } = getRepeatInfo(id);
  return periodSec > 0 ? clampPeriodMs(periodSec * 1000) : DEFAULT_PULSE_PERIOD_MS;
}
