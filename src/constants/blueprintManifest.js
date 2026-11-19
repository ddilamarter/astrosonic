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

// Zone C0 data-slot coordinates (Global Conductor preset controls).
export const ZONE_C0_SLOTS = Object.freeze({
  presetSelect: 'c0-preset-select',
  presetSave: 'c0-preset-save'
});

// Track dataset picker controls (DatasetPickerPopover). The legacy Ingest Lab slots were retired with IngestLabView.jsx.
export const ZONE_INGEST_SLOTS = Object.freeze({
  popoverNewDataset: 'popover-new-dataset-btn',
  popoverModifyDataset: 'popover-modify-dataset-btn'
});

// Observatory slots (unified Sanitizer Vault / StagingBay workflow).
export const ZONE_OBSERVATORY_SLOTS = Object.freeze({
  catalogView: 'observatory-catalog-view'
});

// Zone C1 track-level clone control (rendered once per track strip).
export const ZONE_C1_CLONE_SLOT = 'c1-track-clone-btn';

// Zone C1 track-level TILT fader (Option A): center-detented, -100..+100 %.
export const ZONE_C1_TILT_SLOT = 'c1-tilt-fader';

// Volca Split header DRY/WET mix control family (slot `c2-module-mix`). Rendered inline in the left bay header
// of the 5 eligible modules (02 PITCH, 05 FILTER, 06 OVERDRIVE, 08 PAN, 09 RHYTHM, 10 DELAY). Deliberately NOT part of
// MODULE_BOM, so C2_FACEPLATE_SCHEMA and its Tier 2 readouts are unchanged.
export const ZONE_C2_MIX_SLOT = 'c2-module-mix';
export const VOLCA_HEADER_MIX_MODULES = Object.freeze(['pitch', 'filter', 'overdrive', 'pan', 'density', 'delay', 'reverb']);
// Per-module DRY/WET default (and double-click reset). 06 OVERDRIVE defaults to 50% parallel grit; 10 DELAY keeps its
// factory 30% send; all others 100%.
export const VOLCA_HEADER_MIX_DEFAULTS = Object.freeze({ pitch: 100, filter: 100, overdrive: 50, pan: 100, density: 100, delay: 30, reverb: 30 });

// Canonical Module 10 (Delay) feedback ceiling (gain) and its percent-scale equivalent.
export const DELAY_FEEDBACK_MAX = 0.88;
export const DELAY_FEEDBACK_MAX_PCT = 88;

// The 10 canonical module destination prefixes (each must be reachable via LIVE_TARGET_DESTINATIONS).
export const CANONICAL_DESTINATION_PREFIXES = Object.freeze([
  '01 SCU', '02 PIT', '03 DYN', '04 RVB', '05 FLT', '06 OVD', '07 EQ', '08 PAN', '09 RHYTHM', '10 DLY'
]);

// Zone C1: Track Manager. Every rendered track strip must contain all required child slots.
export const ZONE_C1 = Object.freeze({
  strip: 'c1-track-strip',
  children: Object.freeze([
    'c1-dataset-trigger',
    'c1-mute-btn',
    'c1-solo-btn',
    'c1-vol-fader',
    'c1-pan-fader',
    'c1-tilt-fader'
  ])
});

// Zone C2 creative-module strips (Phase 2B declutter): 03 VELOCITY and 07 EQ are retired from the
// faceplate. The DSP / CV-destination registry (MODULE_KEYS, MODULE_BOM) is intentionally unchanged.
export const C2_STRIP_MODULE_KEYS = Object.freeze([
  'sculpt',
  'pitch',
  'reverb',
  'filter',
  'overdrive',
  'pan',
  'density',
  'delay'
]);

// Zone C2: Center column. One module strip per creative module (8), each with a power toggle.
export const ZONE_C2 = Object.freeze({
  topLevel: Object.freeze(['c2-visualizer', 'c2-master-bypass', 'c2-mod-lab-launcher']),
  visualizerSourceToggle: 'c2-vis-source',
  visualizerSourceOptions: Object.freeze(['track', 'master']),
  moduleStrip: 'c2-module-strip',
  modulePower: 'c2-module-power',
  modules: C2_STRIP_MODULE_KEYS
});

// Zone C3: Master Bus Console (Chassis-Core archetype). Every control carries a stable data-slot.
// `slots` are always mounted. `tabGatedSlots` mount only on their processor tab (COMP default / EQ).
export const ZONE_C3 = Object.freeze({
  slots: Object.freeze([
    'c3-master-rack',
    'c3-master-meter',
    'c3-comp-eq-bay',
    'c3-comp-view',
    'c3-master-spatial',
    'c3-master-limiter',
    'c3-stereo-width',
    'c3-mono-maker',
    'c3-limiter-mode',
    'c3-export-dock',
    'c3-export-wav',
    'c3-export-midi',
    'c3-bundle-manifest',
    'c3-auto-manifest-toggle'
  ]),
  tabGatedSlots: Object.freeze(['c3-eq-view', 'c3-eq-curve']),
  // Master COMP 2 x 3 grid: ATTACK | RELEASE | FILTER (top) / THRESHOLD | MAKEUP | RATIO (bottom).
  compKnobSlots: Object.freeze([
    'master-comp-attack',
    'master-comp-release',
    'master-comp-filter',
    'master-comp-thresh',
    'master-comp-makeup',
    'master-comp-ratio',
  ]),
  // Power jewels on the SPATIAL and LIMITER headers (decoupled, stopPropagation).
  powerJewelSlots: Object.freeze(['master-spatial-enabled', 'master-limiter-enabled']),
});

// Canonical drawer/faceplate bill of materials: every drawer control (key, label, unit) per insert module.
// Tier 2 faceplate readouts and drawer faders must both expose exactly these keys.
// Each entry also carries the EOSS manifest fields (dataSlot, bay, def, min, max) rendered by Help > Controls.
export const MODULE_BOM = Object.freeze({
  sculpt: Object.freeze([
    Object.freeze({ key: 'slewAttack', label: 'SMOOTH', unit: 'ms' }),
    Object.freeze({ key: 'bite', label: 'BITE', unit: '%' }),
    Object.freeze({ key: 'invert', label: 'INVERT', unit: 'bool' })
  ]),
  pitch: Object.freeze([
    Object.freeze({ key: 'register', label: 'OCTAVE', unit: 'int' }),
    Object.freeze({ key: 'glide', label: 'SLEW', unit: 'ms' }),
    Object.freeze({ key: 'depth', label: 'DEPTH', unit: '%' }),
    Object.freeze({ key: 'snap', label: 'SNAP', unit: '%' })
  ]),
  velocity: Object.freeze([
    Object.freeze({ key: 'floor', label: 'FLOOR', unit: '%' }),
    Object.freeze({ key: 'depth', label: 'DEPTH', unit: '%' }),
    Object.freeze({ key: 'curve', label: 'DRIVE', unit: '%' }),
    Object.freeze({ key: 'smooth', label: 'SMOOTH', unit: 'ms' })
  ]),
  reverb: Object.freeze([
    Object.freeze({ key: 'preDelay', label: 'PRE', unit: 'ms' }),
    Object.freeze({ key: 'decay', label: 'DECAY', unit: 's' }),
    Object.freeze({ key: 'size', label: 'SIZE', unit: '%' }),
    Object.freeze({ key: 'lowCut', label: 'LOCUT', unit: 'Hz' }),
    Object.freeze({ key: 'damping', label: 'DAMP', unit: '%' })
  ]),
  filter: Object.freeze([
    Object.freeze({
      key: 'mode',
      label: 'MODE',
      unit: 'enum',
      type: 'enum',
      options: Object.freeze(['lowpass', 'bandpass', 'highpass']),
      default: 'lowpass',
      description: 'Filter slope topology'
    }),
    Object.freeze({ key: 'cutoff', label: 'CUTOFF', unit: 'Hz', min: 65, max: 4800, default: 2500, step: 1, dataSlot: 'c2-drawer-fader', bay: 'Anchor' }),
    Object.freeze({ key: 'cutoffHigh', label: 'HIGH', unit: 'Hz', min: 65, max: 5000, default: 3400, step: 1, dataSlot: 'c2-drawer-fader', bay: 'Anchor' }),
    Object.freeze({ key: 'resonance', label: 'RES', unit: 'Q', min: 0.1, max: 10, default: 1.5, step: 0.1, dataSlot: 'c2-drawer-fader', bay: 'Anchor' })
  ]),
  overdrive: Object.freeze([
    Object.freeze({ key: 'driveMin', label: 'DRIVE MIN', unit: '%', min: 0, max: 100, default: 15, step: 1, dataSlot: 'c2-drawer-fader', bay: 'Anchor' }),
    Object.freeze({ key: 'driveMax', label: 'DRIVE MAX', unit: '%', min: 0, max: 100, default: 85, step: 1, dataSlot: 'c2-drawer-fader', bay: 'Anchor' }),
    Object.freeze({ key: 'tone', label: 'TONE', unit: 'Hz', min: 300, max: 2500, default: 800, step: 50, dataSlot: 'c2-drawer-fader', bay: 'Anchor' }),
    Object.freeze({ key: 'warmth', label: 'WARM', unit: '%', min: 0, max: 20, default: 5, step: 1, dataSlot: 'c2-drawer-fader', bay: 'Anchor' })
  ]),
  eq: Object.freeze([
    Object.freeze({ key: 'low', label: '60', unit: 'dB' }),
    Object.freeze({ key: 'lowMid', label: '250', unit: 'dB' }),
    Object.freeze({ key: 'mid', label: '1K', unit: 'dB' }),
    Object.freeze({ key: 'highMid', label: '4K', unit: 'dB' }),
    Object.freeze({ key: 'high', label: '12K', unit: 'dB' })
  ]),
  pan: Object.freeze([
    Object.freeze({ key: 'panLeft', label: 'PAN L', unit: '%', min: -100, max: 100, default: -50, step: 1, dataSlot: 'c2-drawer-fader', bay: 'Anchor' }),
    Object.freeze({ key: 'panRight', label: 'PAN R', unit: '%', min: -100, max: 100, default: 50, step: 1, dataSlot: 'c2-drawer-fader', bay: 'Anchor' })
  ]),
  density: Object.freeze([
    Object.freeze({ key: 'depth', label: 'DEPTH', unit: '%' }),
    Object.freeze({ key: 'gate', label: 'GATE', unit: '%' }),
    Object.freeze({ key: 'thresh', label: 'THRESH', unit: '%' })
  ]),
  delay: Object.freeze([
    Object.freeze({ key: 'feedback', label: 'FEEDBACK', unit: '%' })
  ])
});

// Zone C2 faceplate schema: exact Tier 2 readout labels (in render order), derived from MODULE_BOM.
// Enum params (e.g. filter `mode`) render as the faceplate badge, not as numeric readouts.
export const C2_FACEPLATE_SCHEMA = Object.freeze(
  Object.fromEntries(
    Object.entries(MODULE_BOM).map(([id, params]) => [
      id,
      Object.freeze(params.filter((p) => p.type !== 'enum').map((p) => p.label))
    ])
  )
);
export const BLUEPRINT_MANIFEST = Object.freeze({
  header: HEADER_ELEMENTS,
  zoneC0: ZONE_C0,
  zoneC1: ZONE_C1,
  zoneC2: ZONE_C2,
  zoneC3: ZONE_C3,
  modules: MODULE_KEYS,
  signalFlow: SIGNAL_FLOW_LABELS
});
