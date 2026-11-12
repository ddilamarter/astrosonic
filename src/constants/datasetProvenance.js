// Astrophysical provenance for each built-in dataset id (see DatasetLibrary STATIC_DATASET_GROUPS).
// Descriptive metadata only: AstroSonic's generators render the signal; cite the primary source for measured values.

import { loadStockDataset } from '../data/telemetryLoader.js';

const p = (object, mission, instrument, archive, url) =>
  Object.freeze({ object, mission, instrument, archive, url });

const BASE_PROVENANCE = Object.freeze({
  'sdo-quiet': p('Quiet Sun photosphere', 'Solar Dynamics Observatory (NASA)', 'HMI / AIA', 'Joint Science Operations Center', 'https://sdo.gsfc.nasa.gov'),
  'sdo-flare': p('X-class solar flare, 6 Sep 2017', 'GOES / Solar Dynamics Observatory (NASA, NOAA)', 'GOES XRS / AIA', 'NOAA NCEI', 'https://www.ncei.noaa.gov/products/goes-solar-x-ray-flux'),
  'sdo-cme': p('Coronal mass ejection', 'SOHO (ESA/NASA) / SDO', 'LASCO / AIA', 'SOHO Science Archive', 'https://soho.nascom.nasa.gov'),
  'solar-parker': p('Solar wind switchbacks', 'Parker Solar Probe (NASA)', 'FIELDS / SWEAP', 'NASA SPDF', 'https://parkersolarprobe.jhuapl.edu'),
  'pulsar-vela': p('PSR B0833-45 (Vela Pulsar)', 'Radio pulsar timing', 'Radio telescope pulsar timing', 'ATNF Pulsar Catalogue', 'https://www.atnf.csiro.au/research/pulsar/psrcat/'),
  'pulsar-crab': p('PSR B0531+21 (Crab Pulsar)', 'Radio pulsar timing', 'Radio telescope pulsar timing', 'ATNF Pulsar Catalogue', 'https://www.atnf.csiro.au/research/pulsar/psrcat/'),
  'magnetar-sgr': p('SGR 1806-20 giant flare, 27 Dec 2004', 'Rossi X-ray Timing Explorer (NASA)', 'PCA', 'HEASARC', 'https://heasarc.gsfc.nasa.gov'),
  'pulsar-grs1915': p('GRS 1915+105 microquasar', 'Rossi X-ray Timing Explorer (NASA)', 'PCA', 'HEASARC', 'https://heasarc.gsfc.nasa.gov'),
  'ligo-chirp': p('GW150914 binary black hole merger', 'LIGO (Hanford and Livingston)', 'Interferometric strain', 'Gravitational Wave Open Science Center', 'https://gwosc.org'),
  'ligo-neutron': p('GW170817 binary neutron star merger', 'LIGO / Virgo', 'Interferometric strain', 'Gravitational Wave Open Science Center', 'https://gwosc.org'),
  'ligo-gw190412': p('GW190412 asymmetric binary black hole merger', 'LIGO / Virgo', 'Interferometric strain', 'Gravitational Wave Open Science Center', 'https://gwosc.org'),
  'ligo-gw190521': p('GW190521 intermediate-mass black hole merger', 'LIGO / Virgo', 'Interferometric strain', 'Gravitational Wave Open Science Center', 'https://gwosc.org'),
  'exo-trappist': p('TRAPPIST-1 b transit', 'Transit photometry (Spitzer / ground-based)', 'Time-series photometry', 'NASA Exoplanet Archive', 'https://exoplanetarchive.ipac.caltech.edu'),
  'exo-kepler': p('Kepler-22 b transit', 'Kepler (NASA)', 'Kepler photometer', 'MAST', 'https://archive.stsci.edu/kepler/'),
  'exo-wasp': p('WASP-12 b hot Jupiter', 'SuperWASP / Hubble Space Telescope', 'Transit and phase-curve photometry', 'NASA Exoplanet Archive', 'https://exoplanetarchive.ipac.caltech.edu'),
  'exo-hd189733b': p('HD 189733 b hot Jupiter', 'Hubble / Spitzer', 'Transit and spectroscopic photometry', 'MAST / NASA Exoplanet Archive', 'https://archive.stsci.edu'),
  'cmb-planck': p('Cosmic Microwave Background anisotropy', 'Planck (ESA)', 'LFI / HFI', 'Planck Legacy Archive', 'https://pla.esac.esa.int'),
  'voyager-plasma': p('Interstellar plasma beyond the heliopause', 'Voyager 1 (NASA)', 'Plasma Wave Subsystem (PWS)', 'NASA SPDF', 'https://voyager.jpl.nasa.gov'),
  'plasma-juno': p('Jovian auroral whistler-mode chorus', 'Juno (NASA)', 'Waves', 'NASA PDS', 'https://pds.nasa.gov'),
  'plasma-cassini': p('Saturn ring plasma and dust impacts', 'Cassini (NASA/ESA/ASI)', 'RPWS / CDA', 'NASA PDS', 'https://pds.nasa.gov'),
  'smbh-perseus': p('Perseus Cluster core (NGC 1275)', 'Chandra X-ray Observatory (NASA)', 'ACIS', 'Chandra Data Archive', 'https://cxc.harvard.edu'),
  'frb-repeater': p('FRB 20121102A repeating fast radio burst', 'Arecibo Observatory', 'Radio dynamic spectra', 'Published burst catalogues', 'https://www.cfa.harvard.edu'),
  'quasar-3c273': p('3C 273 quasar', 'Multiwavelength monitoring', 'Optical / X-ray light curves', 'NASA/IPAC Extragalactic Database', 'https://ned.ipac.caltech.edu'),
  'transient-kic': p('Red giant p-mode oscillations', 'Kepler (NASA)', 'Kepler photometer (asteroseismology)', 'MAST', 'https://archive.stsci.edu/kepler/')
});

// Celestial Sizzle: a 5-part liner note per dataset (hook / source / instrument / physics / what to listen for).
const sz = (...parts) => parts.join(' ');

const SIZZLE_A = {
  'sdo-quiet': sz(
    'The calm before the storm: our Sun at rest.',
    'This signal follows the quiet photosphere, the visible surface of the star that holds 99.86% of the Solar System\'s mass.',
    'NASA\'s Solar Dynamics Observatory images it every few seconds with HMI and AIA.',
    'Granulation and five-minute p-mode oscillations ripple through the brightness as convection cells boil and fall.',
    'Listen for a gentle, breathing shimmer: the Sun\'s resting heartbeat.'
  ),
  'sdo-flare': sz(
    'A star unleashing enormous energy in minutes.',
    'On 6 September 2017 the Sun produced an X9.3 flare, the strongest of its 24th cycle.',
    'GOES X-ray sensors and SDO\'s AIA caught the burst as it erupted from active region 2673.',
    'Magnetic reconnection heated plasma to tens of millions of degrees, spiking soft X-ray flux by orders of magnitude.',
    'Listen for a fast build, a violent peak and a long, decaying roar.'
  ),
  'sdo-cme': sz(
    'A billion tons of solar atmosphere hurled across the Solar System.',
    'Coronal mass ejections are the largest explosions in the heliosphere.',
    'SOHO\'s LASCO coronagraph blocks the Sun\'s disk to reveal the expanding cloud, while SDO watches the launch.',
    'Plasma and magnetic field erupt outward at hundreds to thousands of kilometres per second.',
    'Listen for a swelling wavefront that rises, expands and thins into the dark.'
  ),
  'solar-parker': sz(
    'Humanity\'s closest brush with a star.',
    'Parker Solar Probe flies through the Sun\'s corona, nearer than any spacecraft before it.',
    'The FIELDS and SWEAP instruments sample magnetic fields and particles in situ.',
    'Switchbacks are sudden kinks where the magnetic field folds back on itself, flipping direction in seconds.',
    'Listen for abrupt reversals and jagged turbulence riding a steady wind.'
  ),
  'pulsar-vela': sz(
    'Radio pulse timing measurements capturing the rapid, ultra-dense magnetic beacon of a collapsed stellar core.',
    'Recorded by the Parkes Radio Telescope and NASA\'s Fermi Gamma-ray Space Telescope during the high-energy timing campaign of March 2014.',
    'The dataset spans 12 continuous hours of observation, capturing over 480,000 individual rotations.',
    'Because raw microsecond intervals exceed human auditory resolution, the pulse train is time-dilated and frequency-scaled into a locked metric clock, preserving the pulsar\u2019s sub-millisecond rotational stability as a precise rhythmic engine.',
    'Fun fact: A single sugar-cube-sized sample of Vela\u2019s neutron star material would weigh approximately 1 billion tons on Earth, spinning faster than a commercial aircraft turbine at over 11 rotations per second.'
  ),
  'pulsar-crab': sz(
    'The remains of a supernova that humans watched in 1054 CE.',
    'PSR B0531+21 powers the Crab Nebula from its heart.',
    'Radio and optical timing catalogued by the ATNF track every pulse.',
    'This neutron star spins about thirty times a second, with a main pulse and an interpulse each rotation.',
    'Listen for a fast, double-hit heartbeat of stellar wreckage.'
  ),
  'magnetar-sgr': sz(
    'The brightest blast ever recorded from beyond our Solar System.',
    'On 27 December 2004, magnetar SGR 1806-20 unleashed a giant flare that briefly disturbed Earth\'s upper atmosphere.',
    'The Rossi X-ray Timing Explorer\'s PCA captured the burst.',
    'A crustal quake in a field a thousand trillion times stronger than Earth\'s released a tremendous energy in a fraction of a second.',
    'Listen for a searing spike followed by a ringing, rotating tail.'
  ),
  'pulsar-grs1915': sz(
    'A black hole that plays in loops and patterns.',
    'GRS 1915+105 is a microquasar where a black hole devours a companion star.',
    'RXTE\'s PCA recorded its X-ray brightness with exceptional time resolution.',
    'The accretion disk repeatedly empties and refills, producing structured cycles and quasi-periodic oscillations.',
    'Listen for evolving, almost musical phrases that repeat and mutate.'
  ),
  'ligo-chirp': sz(
    'The first time humanity heard spacetime itself ring.',
    'GW150914 was two black holes, about 36 and 29 solar masses, colliding 1.3 billion light-years away.',
    'LIGO\'s Hanford and Livingston interferometers measured strain far smaller than a proton\'s width.',
    'As the pair spiralled together, frequency and amplitude rose rapidly until merger and ringdown.',
    'Listen for the signature chirp: a rising whoop that ends in a sudden thud.'
  ),
  'ligo-neutron': sz(
    'The collision that forged gold.',
    'GW170817 was two neutron stars merging 130 million light-years away, seen in gravitational waves and light.',
    'LIGO and Virgo detected the inspiral for about 100 seconds, far longer than a black hole merger.',
    'Lower-mass objects spiral slowly, sweeping a long, climbing chirp before the final plunge.',
    'Listen for an extended rising sweep that accelerates into a rapid finish.'
  ),
  'ligo-gw190412': sz(
    'A lopsided dance between unequal black holes.',
    'GW190412 paired a roughly 30 solar mass black hole with one about a third of that size.',
    'LIGO and Virgo measured the strain across their detectors.',
    'The mass imbalance reveals higher harmonics beyond the main tone, a richer overtone structure.',
    'Listen for a chirp with extra colour layered above its fundamental.'
  ),
  'ligo-gw190521': sz(
    'A heavyweight merger that forged an intermediate-mass black hole.',
    'GW190521 combined objects of about 85 and 66 solar masses into one of roughly 142.',
    'LIGO and Virgo caught it as an extremely brief burst.',
    'Because the masses are so great, only the final few cycles fall within the detectors\' sensitive band.',
    'Listen for a short, deep, punchy burst rather than a long chirp.'
  )
};

const SIZZLE_B = {
  'exo-trappist': sz(
    'Seven Earth-sized worlds around one dim red star.',
    'TRAPPIST-1 b is the innermost planet of that system, about 40 light-years away.',
    'Spitzer and ground-based telescopes watched its starlight dip as the planet crossed in front.',
    'A transit blocks a small fraction of the light, repeating every 1.5 days.',
    'Listen for small, regular dips in an otherwise steady tone.'
  ),
  'exo-kepler': sz(
    'One of the first worlds found in a star\'s habitable zone.',
    'Kepler-22 b is a super-Earth about 600 light-years away that orbits a Sun-like star.',
    'NASA\'s Kepler photometer stared at one patch of sky for years to catch each transit.',
    'The light curve shows brief, shallow dimming every 290 days.',
    'Listen for sparse, patient dips that speak of a long, slow orbit.'
  ),
  'exo-wasp': sz(
    'A planet being torn apart by its own star.',
    'WASP-12 b is a hot Jupiter so close that tides stretch it into an egg shape.',
    'SuperWASP found it and Hubble measured its transit and phase curve.',
    'It orbits in about a day, and the star slowly strips its atmosphere away.',
    'Listen for deep, frequent dips and a smooth swell as the dayside rotates into view.'
  ),
  'exo-hd189733b': sz(
    'A deep blue world where it may rain glass.',
    'HD 189733 b is a hot Jupiter about 64 light-years away with silicate clouds and supersonic winds.',
    'Hubble and Spitzer measured its transit and thermal emission.',
    'Its day side is scorching while powerful winds redistribute heat around the planet.',
    'Listen for regular transit dips with a gentle undulation between them.'
  ),
  'cmb-planck': sz(
    'The oldest light in the universe.',
    'The Cosmic Microwave Background is the afterglow of the Big Bang, released about 380,000 years after it.',
    'ESA\'s Planck satellite mapped it with its LFI and HFI instruments.',
    'Tiny temperature differences of about one part in 100,000 seeded every galaxy that followed.',
    'Listen for a quiet, dense texture of faint ripples: the universe\'s baby picture.'
  ),
  'voyager-plasma': sz(
    'The sound of space beyond the Sun\'s reach.',
    'In 2012 Voyager 1 crossed the heliopause into interstellar space and kept transmitting.',
    'Its Plasma Wave Subsystem detects oscillations of electrons in the surrounding medium.',
    'Solar outbursts drive the plasma to ring at a frequency set by its density, a faint hum.',
    'Listen for a thin, steady tone that rises as denser plasma sweeps past.'
  ),
  'plasma-juno': sz(
    'Jupiter\'s aurora, singing.',
    'Juno orbits through the planet\'s intense polar magnetosphere.',
    'Its Waves instrument records radio and plasma emission along the field lines.',
    'Whistler-mode chorus is created by electrons spiralling in the magnetic field, dispersing into rising tones.',
    'Listen for chirps and tweets, much like a dawn chorus of birds.'
  ),
  'plasma-cassini': sz(
    'Dust and plasma around the rings of Saturn.',
    'Cassini dived through the gap between Saturn and its rings in its Grand Finale.',
    'RPWS and the Cosmic Dust Analyzer logged waves and impacts.',
    'Every ring particle striking the spacecraft creates a tiny plasma puff, heard as a click or pop.',
    'Listen for crackling hail layered over a low plasma wash.'
  ),
  'smbh-perseus': sz(
    'A black hole\'s deep note, played across millions of light-years.',
    'The Perseus Cluster\'s central galaxy, NGC 1275, hosts a supermassive black hole.',
    'Chandra\'s ACIS images hot gas disturbed by its jets.',
    'Pressure waves rippling through the cluster gas have been likened to a note some 57 octaves below middle C.',
    'Listen for a slow, immense, resonant rumble.'
  ),
  'frb-repeater': sz(
    'A mysterious flash from a distant galaxy that keeps coming back.',
    'FRB 20121102A was the first repeating fast radio burst, about 3 billion light-years away.',
    'Arecibo recorded the bursts as radio dynamic spectra.',
    'Each burst lasts milliseconds, and many drift downward in frequency as they arrive.',
    'Listen for sharp, irregular pings with a falling glide.'
  ),
  'quasar-3c273': sz(
    'The first quasar ever identified, still brilliant after billions of years of light travel.',
    '3C 273 is powered by a supermassive black hole feeding on matter at its core.',
    'Optical and X-ray monitoring record its flickering over decades.',
    'Material falling into the disk produces irregular, stochastic variability across timescales.',
    'Listen for a restless, red-noise drift with sudden brightenings.'
  ),
  'transient-kic': sz(
    'The sound of a star ringing like a bell.',
    'Red giants oscillate in many pressure modes all at once.',
    'Kepler\'s photometer tracked tiny brightness changes in these stars for years.',
    'Asteroseismology turns those oscillations into measurements of stellar mass, radius and age.',
    'Listen for overlapping tones that beat against each other in a shimmering chord.'
  )
};

const SIZZLE = Object.freeze({ ...SIZZLE_A, ...SIZZLE_B });

export const DATASET_PROVENANCE = Object.freeze(
  Object.fromEntries(
    Object.entries(BASE_PROVENANCE).map(([id, rec]) => [id, Object.freeze({ ...rec, sizzle: SIZZLE[id] })])
  )
);

export const DEFAULT_SIZZLE =
  'Scientific telemetry sonified directly into musical parameters. Data points have been normalized, scaled, and translated through AstroSonic\'s 10-module DSP matrix to preserve physical variance while ensuring musical playability.';

// Alias ids accepted by getProvenanceForDataset (canonical catalog id on the right).
const PROVENANCE_ALIASES = Object.freeze({ 'vela-pulsar': 'pulsar-vela' });

/**
 * Celestial Sizzle record for a dataset id. Built-ins return their DATASET_PROVENANCE record;
 * custom ids resolve from `customDatasets`; anything else returns a record carrying DEFAULT_SIZZLE.
 */
export function getProvenanceForDataset(datasetId, customDatasets = []) {
  const key = PROVENANCE_ALIASES[datasetId] || datasetId;
  if (DATASET_PROVENANCE[key]) return DATASET_PROVENANCE[key];
  const stock = loadStockDataset(datasetId);
  if (stock) {
    return {
      target: stock.name,
      facility: stock.provenance.observatory,
      modality: stock.provenance.instrument,
      coordinates: stock.provenance.observationDate,
      context: stock.provenance.scienceBlurb,
      sizzle: stock.provenance.scienceBlurb
    };
  }
  if (typeof datasetId === 'string' && datasetId.startsWith('custom_')) {
    const custom = (customDatasets || []).find((d) => d?.id === datasetId);
    if (custom) {
      return {
        target: custom.metadata?.target || custom.title || 'User Dataset',
        facility: custom.metadata?.facility || 'User Ingest Archive',
        modality: custom.metadata?.modality || (String(custom.format || '').toUpperCase() + ' Sonified Data'),
        coordinates: custom.metadata?.coordinates || 'Custom Field',
        context: custom.desc || 'Custom scientific dataset ingested into AstroSonic.',
        sizzle: custom.metadata?.sizzle || custom.desc || 'Custom astronomical data stream sonified through the 10-module DSP engine.',
        isCustom: true,
        customId: custom.id
      };
    }
  }
  return { sizzle: DEFAULT_SIZZLE };
}

const UNKNOWN = Object.freeze({
  object: 'Unknown',
  mission: 'Unknown',
  instrument: 'Unknown',
  archive: 'Not recorded',
  url: ''
});

/**
 * Provenance record for a dataset id. Custom ingests resolve from their stored metadata
 * (format / points / dateAdded); unknown ids return an explicit "Unknown" record.
 */
export function getDatasetProvenance(id, customDatasets = []) {
  if (DATASET_PROVENANCE[id]) return DATASET_PROVENANCE[id];
  const stock = loadStockDataset(id);
  if (stock) {
    return Object.freeze({
      object: stock.name,
      mission: stock.provenance.observatory,
      instrument: stock.provenance.instrument,
      archive: stock.provenance.observationDate,
      url: stock.provenance.archiveUrl
    });
  }
  const custom = (customDatasets || []).find((d) => d?.id === id);
  if (custom) {
    return Object.freeze({
      object: custom.title || id,
      mission: 'User-supplied dataset',
      instrument: custom.format ? `${custom.format}${custom.points ? `, ${custom.points} points` : ''}` : 'Custom ingest',
      archive: custom.dateAdded ? `Ingested ${custom.dateAdded}` : 'Local vault (IndexedDB)',
      url: ''
    });
  }
  return UNKNOWN;
}
