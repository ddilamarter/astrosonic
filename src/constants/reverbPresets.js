/**
 * Reverb preset manifest: single source of truth for Module 08 (Cosmic Reverb).
 * Carries both UI metadata and DSP engine parameters.
 */
export const ALG_PRESETS = [
  {
    id: 'intimate_studio',
    name: 'Intimate Studio Room',
    sizeScale: 0.6,
    decayMul: 0.7,
    dampMul: 0.8,
    preDelayMs: 8,
    width: 0.6,
    gain: 1.1,
    apCount: 4,
    apGain: 0.5,
  },
  {
    id: 'vintage_plate',
    name: 'Vintage 140 Plate',
    sizeScale: 0.85,
    decayMul: 0.85,
    dampMul: 0.3,
    preDelayMs: 12,
    width: 0.8,
    gain: 1.0,
    apCount: 4,
    apGain: 0.6,
  },
  {
    id: 'spring_tank',
    name: 'Spring Tank Reverb',
    sizeScale: 0.5,
    decayMul: 0.9,
    dampMul: 0.9,
    preDelayMs: 4,
    width: 0.4,
    gain: 1.15,
    apCount: 4,
    apGain: 0.7,
  },
  {
    id: 'concert_hall',
    name: 'Concert Hall',
    sizeScale: 1.0,
    decayMul: 1.0,
    dampMul: 0.5,
    preDelayMs: 20,
    width: 0.9,
    gain: 1.0,
    apCount: 4,
    apGain: 0.5,
  },
  {
    id: 'cathedral',
    name: 'Stone Cathedral',
    sizeScale: 1.4,
    decayMul: 1.3,
    dampMul: 0.4,
    preDelayMs: 32,
    width: 1.0,
    gain: 0.95,
    apCount: 4,
    apGain: 0.55,
  },
  {
    id: 'gated_space',
    name: 'Gated Spatial Chamber',
    sizeScale: 0.75,
    decayMul: 1.1,
    dampMul: 0.25,
    preDelayMs: 10,
    width: 0.85,
    gain: 1.2,
    apCount: 4,
    apGain: 0.6,
    isGated: true,
  },
  {
    id: 'deep_abyss',
    name: 'Deep Sub-Trench Abyss',
    sizeScale: 1.8,
    decayMul: 1.6,
    dampMul: 0.7,
    preDelayMs: 45,
    width: 1.0,
    gain: 0.9,
    apCount: 4,
    apGain: 0.5,
  },
  {
    id: 'metallic_resonator',
    name: 'Metallic Resonator',
    sizeScale: 0.4,
    decayMul: 1.4,
    dampMul: 0.08,
    preDelayMs: 2,
    width: 0.5,
    gain: 1.25,
    apCount: 4,
    apGain: 0.8,
  },
  {
    id: 'diffuse_nebula',
    name: 'Diffuse Nebula Cloud',
    sizeScale: 1.3,
    decayMul: 1.2,
    dampMul: 0.6,
    preDelayMs: 28,
    width: 1.0,
    gain: 0.95,
    apCount: 4,
    apGain: 0.65,
  },
  {
    id: 'infinite_void',
    name: 'Infinite Cosmic Void',
    sizeScale: 2.2,
    decayMul: 2.0,
    dampMul: 0.2,
    preDelayMs: 60,
    width: 1.0,
    gain: 0.85,
    apCount: 4,
    apGain: 0.5,
  },
];

export const CONV_PRESETS = [
  { id: 'deep_space', name: 'Deep Space Void (4.8s)', duration: 4.8 },
  { id: 'observatory', name: 'Observatory Dome (2.4s)', duration: 2.4 },
  { id: 'nebula', name: 'Nebular Dispersion (6.2s)', duration: 6.2 },
  { id: 'subsurface', name: 'Sub-Surface Ocean (3.1s)', duration: 3.1 },
  { id: 'metallic', name: 'Metallic Chassis (1.1s)', duration: 1.1 },
];

export const LEGACY_REVERB_MAP = {
  station: 'intimate_studio',
  cavern: 'cathedral',
  void: 'infinite_void',
  shimmer: 'diffuse_nebula',
};

// Freeze at the top level and per preset so the manifest is immutable at runtime
ALG_PRESETS.forEach((p) => Object.freeze(p));
CONV_PRESETS.forEach((p) => Object.freeze(p));
Object.freeze(ALG_PRESETS);
Object.freeze(CONV_PRESETS);
Object.freeze(LEGACY_REVERB_MAP);
