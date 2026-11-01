// DSP provenance telemetry: dataset-aware astrophysics narratives for every insert module.
// Consumed by the Tier 1 <Tooltip /> of each Zone C2 module strip (MappingDeck / CosmicReverbCard).

import { MODULE_REGISTRY } from './moduleRegistry.js';

const freezeAll = (o) => Object.freeze(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Object.freeze(v)])));

const EQ_UTILITY = 'Precision tonal shaping across five bands inside the global filter boundaries.';
const PAN_UTILITY = 'Steers audio movement across the stereo field in real time.';
const DELAY_UTILITY = 'Adds BPM-locked echoes that wrap seamlessly across the loop boundary.';
const REVERB_UTILITY = 'Places the track inside a simulated orbital, lunar, or cavernous space.';
const DENSITY_UTILITY = 'Converts data spikes into rapid note rolls and arpeggios.';

export const ARCHETYPE_DSP_MAPPING = Object.freeze({
  pulsar: freezeAll({
    sculpt: { physics: 'Slew and smoothing shape raw relativistic pulse arrival trains into punchy metric transients.', utility: 'Tames jagged data steps into controllable attack and release contours.' },
    pitch: { physics: "Base pitch and glide lock directly to the collapsed star's sub-millisecond rotational clock.", utility: 'Maps spin-period energy onto a musical register with portamento control.' },
    velocity: { physics: 'Transient amplitude variance models magnetospheric flare spikes across rotation cycles.', utility: 'Turns data flux into strike force, punch, and dynamic expansion.' },
    reverb: { physics: 'Simulates interstellar plasma dispersion and wave reflections inside the supernova remnant.', utility: REVERB_UTILITY },
    filter: { physics: 'Resonant bandpass tracking isolates high-frequency harmonic overtones of the magnetic beacon.', utility: 'Opens and closes brightness in step with data energy.' },
    overdrive: { physics: "Relativistic magnetic saturation emulating the star's trillion-Gauss surface field.", utility: 'Adds analog-style harmonic grit, bloom, and density.' },
    eq: { physics: 'Accentuates the sub-harmonic thump and the 3.5 kHz transient click of the radio beam.', utility: EQ_UTILITY },
    pan: { physics: "Stereo modulation sweeps the relativistic lighthouse beam across Earth's line of sight.", utility: PAN_UTILITY },
    density: { physics: 'Metric ratchet slicer quantizes the stellar spin period into rhythmic beat divisions.', utility: DENSITY_UTILITY },
    delay: { physics: 'Models microsecond dispersion delay as pulse trains traverse ionized galactic gas.', utility: DELAY_UTILITY }
  }),
  exoplanet: freezeAll({
    sculpt: { physics: 'Cubic spline interpolation smooths optical photon count variances across the transit curve.', utility: 'Rounds noisy light-curve samples into ambient swells.' },
    pitch: { physics: 'Orbital period and transit duration scale cosmic time into musical pitch registers.', utility: 'Maps stellar flux depth onto melodic and bass registers.' },
    velocity: { physics: 'Stellar baseline flux establishes sustained RMS floor; transit ingress modulates dynamics.', utility: 'Sets a dynamic floor and ducks note strength during transits.' },
    reverb: { physics: 'Deep Space Void convolution IR simulates the acoustic vacuum of the host planetary system.', utility: REVERB_UTILITY },
    filter: { physics: 'Cutoff frequency tracks the planetary transit curve, filtering down during ingress/egress occultation.', utility: 'Darkens or brightens tone as the planet crosses the stellar disk.' },
    overdrive: { physics: 'Warm soft-clip saturation smoothing high-frequency telescope sensor noise.', utility: 'Adds gentle tape-style warmth without harsh clipping.' },
    eq: { physics: 'Harmonic balance sculpting warm atmospheric pad tones from optical light curve dips.', utility: EQ_UTILITY },
    pan: { physics: "Stereo sweep tracks the planet's spatial transit as it passes directly across the stellar disk.", utility: PAN_UTILITY },
    density: { physics: 'Metric clock subdivisions represent orbital resonance ratios and transit harmonics.', utility: DENSITY_UTILITY },
    delay: { physics: 'Ping-pong echoes model gravitational resonance reflections between orbiting sister planets.', utility: DELAY_UTILITY }
  }),
  high_energy: freezeAll({
    sculpt: { physics: 'Fast-attack slew captures the impulsive rise and slow decay of ionizing radiation bursts.', utility: 'Shapes violent flux jumps into controllable swells and decays.' },
    pitch: { physics: 'Soft X-ray flux intensity scales logarithmically into pitch as coronal energy release builds.', utility: 'Converts energy peaks into lead melodies and basslines.' },
    velocity: { physics: 'Coronal mass ejection wavefront intensity drives strike force and transient punch.', utility: 'Turns extreme data flux into dynamic accents and expansion.' },
    reverb: { physics: 'Models shock-front reverberation as plasma rebounds through the heliospheric magnetic cavity.', utility: REVERB_UTILITY },
    filter: { physics: 'Cutoff opens with magnetic turbulence, exposing bright harmonics during reconnection events.', utility: 'Opens up bright harmonics during high-energy space events.' },
    overdrive: { physics: 'Hard-driven saturation emulates telemetry clipping from detector overload under extreme radiation.', utility: 'Adds aggressive harmonic grit and density.' },
    eq: { physics: 'Boosts the low-end plasma rumble and the upper-band crackle of ionizing radiation.', utility: EQ_UTILITY },
    pan: { physics: 'Stereo motion follows the outward-propagating coronal ejection wavefront.', utility: PAN_UTILITY },
    density: { physics: 'Ratcheted subdivisions scale with magnetic turbulence intensity during flare peaks.', utility: DENSITY_UTILITY },
    delay: { physics: 'Feedback echoes model the light-travel delay of radiation arriving after the initial burst.', utility: DELAY_UTILITY }
  }),
  gravitational: freezeAll({
    sculpt: { physics: 'Smoothing conditions the relativistic spacetime strain (h) into a continuous, chirping waveform.', utility: 'Removes interferometer jitter while keeping the merger envelope.' },
    pitch: { physics: 'Chirping inspiral acceleration sweeps pitch upward as the binary orbit rapidly decays.', utility: 'Maps strain frequency onto a rising musical register.' },
    velocity: { physics: 'Strain amplitude growth toward coalescence drives dynamics, peaking at the merger.', utility: 'Turns strain growth into crescendo and impact.' },
    reverb: { physics: 'Event horizon ringdown is modeled as the decaying resonance of the settling remnant black hole.', utility: REVERB_UTILITY },
    filter: { physics: 'Cutoff climbs with orbital frequency, revealing higher harmonics through the inspiral.', utility: 'Opens brightness in step with data energy.' },
    overdrive: { physics: 'Saturation emulates nonlinear strain compression at the instant of coalescence.', utility: 'Adds harmonic weight and density to the merger peak.' },
    eq: { physics: 'Emphasizes the sub-bass strain band where ground-based interferometers are most sensitive.', utility: EQ_UTILITY },
    pan: { physics: 'Stereo placement mimics the arrival-time offset between the two interferometer sites.', utility: PAN_UTILITY },
    density: { physics: 'Subdivisions tighten with the shrinking orbital period as the inspiral accelerates.', utility: DENSITY_UTILITY },
    delay: { physics: 'Echo timing reflects the interferometer baseline delay between detector arrivals.', utility: DELAY_UTILITY }
  }),
  asteroseismology: freezeAll({
    sculpt: { physics: 'Smoothing conditions the micro-magnitude brightness flicker of acoustic standing waves into a continuous oscillation envelope.', utility: 'Rounds noisy stellar flux samples into smooth, ringing swells.' },
    pitch: { physics: 'Large frequency separation of the radial p-mode comb scales the stellar acoustic cavity resonance into a musical register.', utility: 'Maps oscillation frequency onto a harmonic overtone series.' },
    velocity: { physics: 'Convective turbulence stochastically excites and damps each p-mode, so oscillation amplitude swells and fades like struck-bell strikes.', utility: 'Turns mode amplitude into soft strike force and dynamic bloom.' },
    reverb: { physics: 'Models sound waves refracting and reflecting inside the red giant interior, a resonant spherical acoustic cavity.', utility: REVERB_UTILITY },
    filter: { physics: 'Cutoff tracks the frequency of maximum oscillation power (nu_max), isolating the dominant acoustic mode envelope.', utility: 'Opens and closes brightness around the strongest stellar resonance.' },
    overdrive: { physics: 'Gentle saturation emulates nonlinear mode coupling as convective turbulence drives the oscillations.', utility: 'Adds warm harmonic bloom without harsh clipping.' },
    eq: { physics: 'Accentuates the Gaussian power envelope of p-modes centered on nu_max while relaxing the granulation noise floor.', utility: EQ_UTILITY },
    pan: { physics: 'Stereo drift separates low-degree radial and dipole acoustic modes across the stellar sound field.', utility: PAN_UTILITY },
    density: { physics: 'Subdivisions follow the regular spacing of consecutive radial overtones in the standing-wave pattern.', utility: DENSITY_UTILITY },
    delay: { physics: 'Echoes model acoustic waves travelling across the stellar interior and returning in phase as a standing wave.', utility: DELAY_UTILITY }
  })
});


const CUSTOM_PHYSICS_TEMPLATE = 'Sonifies raw user-ingested time-series sensor data through the {moduleTitle} DSP stage.';
const CUSTOM_UTILITY = Object.freeze({
  sculpt: 'Rounds jagged data spikes into controllable contours.',
  pitch: 'Converts data energy into melodic and bass registers.',
  velocity: 'Turns data flux into strike force and dynamic expansion.',
  reverb: REVERB_UTILITY,
  filter: 'Opens and closes brightness in step with data energy.',
  overdrive: 'Adds analog-style harmonic grit and density.',
  eq: EQ_UTILITY,
  pan: PAN_UTILITY,
  density: DENSITY_UTILITY,
  delay: DELAY_UTILITY
});

// Flagship per-dataset overrides (take precedence over the archetype narrative).
const VELA_PITCH = { physics: "Base pitch and glide lock to Vela's 89 ms rotation, the 11 Hz lighthouse sweep of a neutron star." };
const GW_PITCH = { physics: 'GW150914 chirp: strain frequency sweeps from 35 Hz to 250 Hz in 0.2 s as two black holes merge.' };
export const FLAGSHIP_OVERRIDES = Object.freeze({
  'vela-pulsar': Object.freeze({ pitch: VELA_PITCH }),
  'pulsar-vela': Object.freeze({ pitch: VELA_PITCH }),
  'kepler-186f': Object.freeze({
    filter: { physics: "Cutoff tracks Kepler-186f's transit curve across its M-dwarf host, closing during ingress/egress occultation." }
  }),
  'ligo-chirp': Object.freeze({ pitch: GW_PITCH }),
  gw150914: Object.freeze({ pitch: GW_PITCH })
});

export const TARGET_NAMES = Object.freeze({
  // Legacy / alias ids
  'vela-pulsar': 'Vela Pulsar',
  'crab-pulsar': 'Crab Pulsar',
  'kepler-186f': 'Kepler-186f',
  'trappist-1': 'TRAPPIST-1',
  'wasp-12b': 'WASP-12b',
  'solar-flare-x': 'X-Class Solar Flare',
  'sgr-magnetar': 'SGR Magnetar',
  gw150914: 'GW150914',
  // Solar Dynamics (SDO)
  'sdo-quiet': 'Quiet Sun Convection',
  'sdo-flare': 'X-Class Solar Flare (2017)',
  'sdo-cme': 'Coronal Mass Ejection Shockwave',
  'solar-parker': 'Parker Solar Probe Switchback',
  // Pulsars & Magnetars
  'pulsar-vela': 'Vela Pulsar',
  'pulsar-crab': 'Crab Pulsar',
  'magnetar-sgr': 'SGR 1806-20',
  'pulsar-grs1915': 'GRS 1915+105',
  // Gravitational Waves (LIGO)
  'ligo-chirp': 'LIGO GW150914',
  'ligo-neutron': 'LIGO GW170817',
  'ligo-gw190412': 'GW190412',
  'ligo-gw190521': 'GW190521',
  // Exoplanet Photometry
  'exo-trappist': 'TRAPPIST-1b',
  'exo-kepler': 'Kepler-22b',
  'exo-wasp': 'WASP-12b',
  'exo-hd189733b': 'HD 189733 b',
  // Primordial & Interstellar
  'cmb-planck': 'Planck CMB Anisotropy',
  'voyager-plasma': 'Voyager 1 Heliopause',
  'plasma-juno': 'Juno Jovian Aurora',
  'plasma-cassini': 'Cassini Saturn Ring Rain',
  // Deep Cosmic Transients
  'smbh-perseus': 'Perseus Cluster SMBH',
  'frb-repeater': 'FRB 20121102A',
  'quasar-3c273': '3C 273 Quasar',
  'transient-kic': 'Kepler Red Giant (KIC 11026764)'
});

function archetypeForStockId(id) {
  const s = String(id || '').toLowerCase();
  if (/transient-kic|^kic[-_]/.test(s)) return 'asteroseismology';
  if (/pulsar|grs1915|vela|crab/.test(s)) return 'pulsar';
  if (/^exo-|^kepler-|trappist|wasp|hd189/.test(s)) return 'exoplanet';
  if (/^ligo|^gw\d/.test(s)) return 'gravitational';
  if (/^sdo|^solar|flare|magnetar|^sgr|^frb|quasar|smbh|cme/.test(s)) return 'high_energy';
  return null;
}

function humanize(id) {
  return String(id || 'Dataset').replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Resolves the narrative for a module + dataset.
 * @returns {{ physics: string, utility: string, targetName: string }}
 */
export function getModulePhysicsNarrative(moduleId, datasetId, customDatasets = []) {
  const id = datasetId || 'vela-pulsar';
  const moduleTitle = MODULE_REGISTRY?.[moduleId]?.title || String(moduleId || 'DSP').toUpperCase();
  const isCustom = typeof id === 'string' && id.startsWith('custom_');

  let archetype;
  let targetName;
  if (isCustom) {
    const custom = (customDatasets || []).find((d) => d?.id === id);
    archetype = 'custom';
    targetName = custom?.title || custom?.metadata?.title || custom?.name || custom?.metadata?.name || 'Custom Dataset';
  } else {
    archetype = archetypeForStockId(id) || 'custom';
    targetName = TARGET_NAMES[id] || humanize(id);
  }

  let physics;
  let utility;
  if (archetype !== 'custom') {
    const entry = ARCHETYPE_DSP_MAPPING[archetype]?.[moduleId];
    physics = entry?.physics;
    utility = entry?.utility;
    const override = FLAGSHIP_OVERRIDES[id]?.[moduleId];
    if (override?.physics) physics = override.physics;
    if (override?.utility) utility = override.utility;
  }

  if (!physics) physics = CUSTOM_PHYSICS_TEMPLATE.replace('{moduleTitle}', moduleTitle);
  if (!utility) utility = CUSTOM_UTILITY[moduleId] || 'Shapes the sonified data stream in real time.';
  return { physics, utility, targetName };
}
