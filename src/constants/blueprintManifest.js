// Canonical element inventory (BOM) for the AstroSonic console.
// Consumed by src/test/blueprintContract.test.jsx. Any UI drift (renamed/removed ids)
// must be an intentional edit here.

export const HEADER_ELEMENTS = Object.freeze([
  Object.freeze({ id: 'conductorTransport', tag: 'div' }),
  Object.freeze({ id: 'playBtn', tag: 'button' }),
  Object.freeze({ id: 'playBtnText', tag: 'span' }),
  Object.freeze({ id: 'transportStateBadge', tag: 'span' }),
  Object.freeze({ id: 'tempoInput', tag: 'input' }),
  Object.freeze({ id: 'tapTempoBtn', tag: 'button' }),
  Object.freeze({ id: 'scaleSelect', tag: 'select' }),
  Object.freeze({ id: 'loopLengthSelect', tag: 'select' }),
  Object.freeze({ id: 'loopLengthBadge', tag: 'span' }),
  Object.freeze({ id: 'masterVolSlider', tag: 'input' }),
  Object.freeze({ id: 'masterVolBadge', tag: 'span' }),
  Object.freeze({ id: 'openSessionBtn', tag: 'button' }),
  Object.freeze({ id: 'saveSessionBtn', tag: 'button' })
]);

export { getModulePhysicsNarrative, ARCHETYPE_DSP_MAPPING } from './moduleDspPhysics.js';

// Canonical processing modules (keys of MODULE_REGISTRY).
export const MODULE_KEYS = Object.freeze([
  'sculpt',
  'pitch',
  'velocity',
  'reverb',
  'filter',
  'overdrive',
  'eq',
  'pan',
  'density',
  'delay'
]);

// Signal flow ribbon labels in order.
export const SIGNAL_FLOW_LABELS = Object.freeze([
  'SCULPT',
  'PITCH',
  'DYN',
  'FLT',
  'DRV',
  'EQ',
  'DLY',
  'PAN',
  'RHYTHM',
  '[REV]'
]);


// ---- Zone catalogs (queried via data-slot / data-module-id) ----

// Zone C0: Header / Conductor transport. Cataloged by the real DOM ids in Header.jsx.
export const ZONE_C0 = HEADER_ELEMENTS;

// Zone C1: Track Manager. Every rendered track strip must contain all required child slots.
export const ZONE_C1 = Object.freeze({
  strip: 'c1-track-strip',
  children: Object.freeze([
    'c1-dataset-trigger',
    'c1-mute-btn',
    'c1-solo-btn',
    'c1-vol-fader',
    'c1-pan-fader'
  ])
});

// Zone C2: Center column. One module strip per MODULE_REGISTRY key, each with a power toggle.
export const ZONE_C2 = Object.freeze({
  topLevel: Object.freeze(['c2-visualizer', 'c2-master-bypass', 'c2-signal-flow']),
  visualizerSourceToggle: 'c2-vis-source',
  visualizerSourceOptions: Object.freeze(['track', 'master']),
  moduleStrip: 'c2-module-strip',
  modulePower: 'c2-module-power',
  modules: MODULE_KEYS
});

// Zone C3: Master bus (includes the Event Horizon Ceiling selector).
export const ZONE_C3 = Object.freeze({
  slots: Object.freeze([
    'c3-master-rack',
    'c3-stereo-width',
    'c3-mono-maker',
    'c3-limiter-mode',
    'c3-export-wav',
    'c3-export-midi',
    'c3-provenance-lab',
    'c3-bundle-manifest',
    'c3-auto-manifest-toggle',
    'c3-provenance-lab-btn'
  ])
});

// Zone C2 faceplate schema: exact Tier 2 readout labels (in render order) for every insert module.
export const C2_FACEPLATE_SCHEMA = Object.freeze({
  sculpt: Object.freeze(['SMOOTH', 'INVERT']),
  pitch: Object.freeze(['OCTAVE', 'SLEW', 'DEPTH', 'SNAP']),
  velocity: Object.freeze(['FLOOR', 'DEPTH', 'DRIVE', 'SMOOTH']),
  reverb: Object.freeze(['DECAY', 'DAMP', 'MIX']),
  filter: Object.freeze(['CUTOFF', 'RES']),
  overdrive: Object.freeze(['DRIVE', 'TONE']),
  eq: Object.freeze(['60', '250', '1K', '4K', '12K']),
  pan: Object.freeze(['WIDTH', 'OFFSET']),
  density: Object.freeze(['DEPTH', 'GATE', 'THRESH']),
  delay: Object.freeze(['FEEDBACK', 'MIX'])
});

export const BLUEPRINT_MANIFEST = Object.freeze({
  header: HEADER_ELEMENTS,
  zoneC0: ZONE_C0,
  zoneC1: ZONE_C1,
  zoneC2: ZONE_C2,
  zoneC3: ZONE_C3,
  modules: MODULE_KEYS,
  signalFlow: SIGNAL_FLOW_LABELS
});
