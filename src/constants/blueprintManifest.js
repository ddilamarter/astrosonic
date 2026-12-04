// Canonical element inventory (BOM) for the AstroSonic console.
// Consumed by src/test/blueprintContract.test.jsx. Any UI drift (renamed/removed ids)
// must be an intentional edit here.
import { STOCK_TARGETS } from '../data/telemetryLoader.js';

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

export { ARCHETYPE_DSP_MAPPING } from './moduleDspPhysics.js';

// Canonical processing modules (keys of MODULE_REGISTRY).
export const MODULE_KEYS = Object.freeze([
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
  'PITCH',
  'DYN',
  'FLT',
  'DRV',
  'EQ',
  'DLY',
  'FIELD',
  'RHYTHM',
  '[REV]'
]);


// ---- Zone catalogs (queried via data-slot / data-module-id) ----

// Zone C0: Header / Conductor transport. Cataloged by the real DOM ids in Header.jsx.
export const ZONE_C0 = HEADER_ELEMENTS;

// Zone C0 data-slot coordinates (Global Conductor controls).
export const ZONE_C0_SLOTS = Object.freeze({
  logo: 'c0-logo',
  presetSelect: 'c0-preset-select',
  presetSave: 'c0-preset-save',
  help: 'c0-help-btn',
  settings: 'c0-settings-btn'
});

// Zone C0 canonical 10-feature hierarchy (HITL-verified). Feature keys map to live DOM hooks.
// Control ids are the real Header.jsx ids; `hooks` lists every id/data-slot that must mount.
export const ZONE_C0_HIERARCHY = Object.freeze({
  sections: Object.freeze([
    Object.freeze({
      label: 'Global Conductor & Transport',
      features: Object.freeze([
        Object.freeze({ key: 'logo', label: 'Logo & Version Label', hooks: Object.freeze(['c0-logo']), text: ['ASTROSONIC', 'v1.0'] }),
        Object.freeze({ key: 'playStop', label: 'Play / Stop', hooks: Object.freeze(['playBtn']) }),
        Object.freeze({ key: 'tempo', label: 'Tempo', hooks: Object.freeze(['tempoInput', 'tapTempoBtn']) }),
        Object.freeze({ key: 'keyControl', label: 'Key Control', hooks: Object.freeze(['scaleSelect']) }),
        Object.freeze({ key: 'barsControl', label: 'Bars Control', hooks: Object.freeze(['loopLengthSelect', 'loopLengthBadge']) }),
        Object.freeze({ key: 'globalVolume', label: 'Global Volume', hooks: Object.freeze(['masterVolSlider', 'masterVolBadge']) }),
        Object.freeze({ key: 'presetManagement', label: 'Preset Management', hooks: Object.freeze(['c0-preset-select', 'c0-preset-save']) }),
        Object.freeze({ key: 'sessionManagement', label: 'Session Management', hooks: Object.freeze(['openSessionBtn', 'saveSessionBtn']) }),
        Object.freeze({ key: 'help', label: 'Help', hooks: Object.freeze(['c0-help-btn']) }),
        Object.freeze({ key: 'settings', label: 'Settings', hooks: Object.freeze(['c0-settings-btn']) })
      ])
    })
  ])
});

// Observatory slots (unified Sanitizer Vault / StagingBay workflow).
export const ZONE_OBSERVATORY_SLOTS = Object.freeze({
  catalogView: 'observatory-catalog-view'
});

// Zone C1 track-level clone control (rendered once per track strip).
export const ZONE_C1_CLONE_SLOT = 'c1-track-clone-btn';

// Zone C1 track-level TILT fader (Option A): center-detented, -100..+100 %.
export const ZONE_C1_TILT_SLOT = 'c1-tilt-fader';

// Shaper Split header DRY/WET mix control family (slot `c2-module-mix`). Rendered inline in the left bay header
// of the 5 eligible modules (02 PITCH, 05 FILTER, 06 OVERDRIVE, 08 PAN, 09 RHYTHM, 10 DELAY). Deliberately NOT part of
// MODULE_BOM, so C2_FACEPLATE_SCHEMA and its Tier 2 readouts are unchanged.
export const ZONE_C2_MIX_SLOT = 'c2-module-mix';
export const SHAPER_HEADER_MIX_MODULES = Object.freeze(['pitch', 'filter', 'overdrive', 'pan', 'density', 'delay', 'reverb', 'arpeggiator']);
// Per-module DRY/WET default (and double-click reset). 06 OVERDRIVE defaults to 50% parallel grit; 10 DELAY keeps its
// factory 30% send; all others 100%.
export const SHAPER_HEADER_MIX_DEFAULTS = Object.freeze({ pitch: 100, filter: 100, overdrive: 50, pan: 100, density: 100, delay: 30, reverb: 30, arpeggiator: 100 });

// Canonical Module 10 (Delay) feedback ceiling (gain) and its percent-scale equivalent.
export const DELAY_FEEDBACK_MAX = 0.88;
export const DELAY_FEEDBACK_MAX_PCT = 88;

// The 10 canonical module destination prefixes (each must be reachable via LIVE_TARGET_DESTINATIONS).
export const CANONICAL_DESTINATION_PREFIXES = Object.freeze([
  '02 PIT', '03 DYN', '04 RVB', '05 FLT', '06 OVD', '07 EQ', '08 PAN', '09 RHYTHM', '10 DLY'
]);

// Verified live Web Audio CV destinations (relocated from the retired Amalgamation Lab view; DSP contract only).
export const LIVE_TARGET_DESTINATIONS = Object.freeze([
  { value: '03 DYN Threshold', label: 'DYNAMICS Threshold [DUCK PUNCH]' },
  { value: '09 RHYTHM Gate', label: 'RHYTHM Gate [HARD CHOP]' },
  { value: '05 FLT Cutoff', label: 'FILTER Cutoff [WIDE SWEEP]' },
  { value: '05 FLT Reso', label: 'FILTER Reso [RESONANCE PEAK]' },
  { value: '08 PAN Offset', label: 'Stereo Field Position [STEREO SWEEP]' },
  { value: '04 RVB Space', label: 'REVERB Space (Wet Bloom)' },
  { value: '07 EQ Formant', label: 'EQ Formant (Mid Presence)' },
  { value: '02 PIT Detune', label: 'PITCH Detune (Cosmic Vibrato)' },
  { value: '06 OVD Drive', label: 'OVERDRIVE Drive (Harmonic Grit)' },
  { value: '10 DLY Time', label: 'DELAY Time (Time Warp)' },
  { value: '10 DLY Feedback', label: 'DELAY Feedback (Echo Wash)' },
]);

// Zone C1: Track Manager. Every rendered track strip must contain all required child slots.
export const ZONE_C1 = Object.freeze({
  strip: 'c1-track-strip',
  children: Object.freeze([
    'c1-track-title',
    'c1-dataset-trigger',
    'c1-track-clone-btn',
    'c1-mute-btn',
    'c1-solo-btn',
    'c1-vol-fader',
    'c1-pan-fader',
    'c1-tilt-fader'
  ])
});

// Zone C1 canonical 2-feature hierarchy (HITL-verified). Feature keys map to live DOM hooks.
// `hooks` lists every data-slot that must mount on the surface; `stripHooks` lists per-track-strip hooks
// (`c1-track-remove-btn` is intentionally excluded because it only renders when tracks.length > 1).
export const ZONE_C1_HIERARCHY = Object.freeze({
  sections: Object.freeze([
    Object.freeze({
      label: 'Observatory & Track Manager',
      features: Object.freeze([
        Object.freeze({
          key: 'observatory',
          label: 'Observatory',
          hooks: Object.freeze([
            'c1-observatory',
            'c1-dataset-count',
            'c1-active-dataset',
            'c1-observatory-launcher'
          ]),
          // Dynamic parity: c1-dataset-count renders `${stockDatasets.length} Sets` (canonical STOCK_TARGETS, 24 today).
          countLabel: `${STOCK_TARGETS.length} Sets`,
          text: ['Telemetry & Observatory', 'Active Dataset']
        }),
        Object.freeze({
          key: 'trackManager',
          label: 'Track Manager',
          hooks: Object.freeze([
            'c1-track-manager',
            'c1-track-count',
            'c1-add-track-btn'
          ]),
          stripHooks: Object.freeze(['c1-track-strip', 'c1-track-title', 'c1-dataset-trigger', 'c1-track-clone-btn', 'c1-mute-btn', 'c1-solo-btn', 'c1-vol-fader', 'c1-pan-fader', 'c1-tilt-fader']),
          text: ['Track Manager', '+ Add Track'],
          // Quick dataset picker (opened via c1-dataset-trigger). Assign-only: the header, close ×, and categorized list.
          // [ + NEW DATA SET ] and [ ⚙ MODIFY CURRENT DATA ] are retired; dataset management lives in Observatory.
          popover: Object.freeze({
            trigger: 'c1-dataset-trigger',
            slot: 'dataset-picker-popover',
            title: 'ASSIGN DATASET // TRACK',
            retiredButtons: Object.freeze(['[ + NEW DATA SET ]', '[ ⚙ MODIFY CURRENT DATA ]'])
          })
        })
      ])
    })
  ])
});

// Zone C2 creative-module strips (Phase 2B declutter): 03 VELOCITY and 07 EQ are retired from the
// faceplate. The DSP / CV-destination registry (MODULE_KEYS, MODULE_BOM) is intentionally unchanged.
export const C2_STRIP_MODULE_KEYS = Object.freeze([
  'pitch',
  'reverb',
  'filter',
  'overdrive',
  'pan',
  'density',
  'delay',
  'arpeggiator'
]);

// Zone C2: Center column. One module strip per creative module (8), each with a power toggle.
export const ZONE_C2 = Object.freeze({
  topLevel: Object.freeze(['c2-visualizer', 'c2-master-bypass']),
  visualizerSourceToggle: 'c2-vis-source',
  visualizerSourceOptions: Object.freeze(['track', 'master']),
  moduleStrip: 'c2-module-strip',
  modulePower: 'c2-module-power',
  modules: C2_STRIP_MODULE_KEYS
});

// Streamlined Zone C2 faceplate: every DSP card's Tier 2 renders ONE uniform live `WET <N>%` readout (this slot).
// Multi-parameter faceplate readouts are retired; the full parameter set lives in the MODULE_BOM drawer windows.
export const C2_WET_READOUT_SLOT = 'c2-wet-readout';

// Canonical static Zone C2 `?` help copy, keyed by module id (8 entries, one per faceplate card).
// Rendered verbatim by MappingDeck.jsx (7 strips) and CosmicReverbCard.jsx (Reverb).
export const ZONE_C2_MODULE_TOOLTIPS = Object.freeze({
  pitch: 'Shifts octave register, scales pitch modulation depth, snaps notes to the active key, controls portamento glide or 5th/octave stepping, and shapes pitch contours with Vocal Glide.',
  filter: 'Sculpts brightness and resonance using Lowpass, Bandpass, or Highpass modes across a bounded frequency corridor with rhythmic Vocal Wah sweeps.',
  overdrive: 'Adds harmonic saturation and grit using Tweed, Octal, or Fuzz amp circuits with drive range, Mid Focus Sweep, Harmonic Warmth, and Grit Pulse shaping.',
  density: 'Slices continuous telemetry into rhythmic patterns and gates using musical note divisions, data-driven peak velocity accents, gate length, activity threshold, and Ratchet Pulse shaping.',
  delay: 'Generates tempo-synced stereo echoes (1/16 to 1/2, including dotted eighths) with feedback control and rhythmic Dub Throw swells.',
  arpeggiator: 'Steps through the active C0 scale degrees in UP, DOWN, or ALT order at a tempo-synced note division, with steps per cycle, a cascading delay-style tail across extra notes, and lightweight shimmer detune.',
  reverb: 'Places the track inside a continuous morphable acoustic space—from tight studio rooms to infinite ambient clouds—with Pre-Delay, Decay, Size, Diffusion, EQ damping, and Space Bloom shaping.',
  pan: 'Shapes stereo width and left-right placement using raw telemetry (DATA), mono-safe mid/side widening (MID WIDEN), or rhythmic panning (ORBIT) within a bounded stereo corridor.'
});

// Zone C2 canonical 2-part surface hierarchy (HITL-verified). `hooks` must mount; `text` must render.
// `grid` is the RULE THE COSMOS 4x2 card matrix in DOM (row-major) order: row 0-3 top-to-bottom, col 0 = left, 1 = right.
// Column reading: Left (empty spacer), Pitch, Filter, Overdrive | Right Rhythm, Delay, Reverb, Stereo Field.
// `faceplate` is the streamlined 56px card spec: the 7 DSP cards carry a header mode/preset/octave pill (left of
// EDIT) and a single bottom-row `WET <N>%` readout.
export const ZONE_C2_HIERARCHY = Object.freeze({
  sections: Object.freeze([
    Object.freeze({
      label: 'Visualizer',
      features: Object.freeze([
        Object.freeze({
          key: 'visualizer',
          label: 'Visualizer',
          hooks: Object.freeze(['c2-visualizer', 'c2-vis-info-btn', 'c2-vis-loop-badge', 'c2-vis-toggle', 'c2-vis-source']),
          text: Object.freeze(['Phrase Waveform', 'TRACK', 'MASTER'])
        })
      ])
    }),
    Object.freeze({
      label: 'RULE THE COSMOS',
      features: Object.freeze([
        Object.freeze({
          key: 'masterBypass',
          label: 'Master FX Bypass',
          hooks: Object.freeze(['c2-master-bypass']),
          text: Object.freeze(['[ FX ACTIVE ]'])
        }),
        Object.freeze({
          key: 'moduleGrid',
          label: '8-Module 4x2 Grid',
          hooks: Object.freeze(['c2-module-strip', C2_WET_READOUT_SLOT]),
          faceplate: Object.freeze({
            height: 56,
            powerLedSlot: 'c2-module-power',
            dspHeaderPill: Object.freeze({
              pitch: 'octave',
              filter: 'mode',
              overdrive: 'circuit',
              density: 'division',
              delay: 'timeDivision',
              reverb: 'presetName',
              pan: 'spatialMode'
            }),
            bottomRow: 'WET {mix}%',
            defaultMix: Object.freeze({ pitch: 100, filter: 100, overdrive: 50, density: 100, delay: 30, reverb: 30, pan: 100, arpeggiator: 100 }),
            retiredReadouts: Object.freeze(['PRE', 'DECAY', 'SIZE', 'DIFF', 'MOD', 'LOCUT', 'DAMP', 'OCTAVE', 'SLEW', 'DEPTH', 'SNAP', 'CUTOFF', 'HIGH', 'RES', 'DRIVE MIN', 'DRIVE MAX', 'TONE', 'WARM', 'GATE', 'THRESH', 'FEEDBACK', 'FIELD L', 'FIELD R'])
          }),
          grid: Object.freeze([
            Object.freeze({ row: 0, col: 0, label: 'Spacer', moduleId: null }),
            Object.freeze({ row: 0, col: 1, label: 'Rhythm', moduleId: 'density' }),
            Object.freeze({ row: 1, col: 0, label: 'Pitch', moduleId: 'pitch' }),
            Object.freeze({ row: 1, col: 1, label: 'Delay', moduleId: 'delay' }),
            Object.freeze({ row: 2, col: 0, label: 'Filter', moduleId: 'filter' }),
            Object.freeze({ row: 2, col: 1, label: 'Reverb', moduleId: 'reverb' }),
            Object.freeze({ row: 3, col: 0, label: 'Overdrive', moduleId: 'overdrive' }),
            Object.freeze({ row: 3, col: 1, label: 'Stereo Field', moduleId: 'pan' })
          ])
        })
      ])
    })
  ])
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
    'c3-auto-manifest-toggle',
    'c3-meter-mode',
    'c3-comp-tab',
    'c3-eq-tab',
    'c3-comp-power',
    'c3-eq-power',
    'c3-spatial-power',
    'c3-limiter-power'
  ]),
  tabGatedSlots: Object.freeze(['c3-eq-view', 'c3-eq-curve']),
  // Canonical hierarchy: 2 sections / 6 features. MASTER BUS hosts 5 processor features; EXPORT & RENDER hosts 1.
  hierarchy: Object.freeze({
    sections: Object.freeze([
      Object.freeze({ id: 'MASTER_BUS', label: 'Master Bus', features: Object.freeze(['BUS METER', 'Master COMP', 'Master EQ', 'SPATIAL', 'LIMITER']) }),
      Object.freeze({ id: 'EXPORT_RENDER', label: 'Export & Render', features: Object.freeze(['EXPORT & RENDER']) })
    ])
  }),
  // Processor bay tab selector (data-param hook shared by the COMP and EQ tabs).
  bayTabParam: 'master-bay-tab',
  // EQ knob set (mounts only on the Master EQ tab).
  eqKnobSlots: Object.freeze(['master-eq-sub', 'master-eq-low', 'master-eq-mid', 'master-eq-air']),
  spatialKnobSlots: Object.freeze(['c3-stereo-width', 'c3-mono-maker']),
  limiterKnobSlots: Object.freeze(['master-limiter-push', 'master-limiter-ceil']),
  limiterModeSlot: 'c3-limiter-mode',
  exportControlSlots: Object.freeze(['c3-export-wav', 'c3-export-midi', 'c3-auto-manifest-toggle']),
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
    Object.freeze({ key: 'diffusion', label: 'DIFF', unit: '%' }),
    Object.freeze({ key: 'lowCut', label: 'LOCUT', unit: 'Hz' }),
    Object.freeze({ key: 'highDamp', label: 'DAMP', unit: 'Hz' })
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
    Object.freeze({ key: 'panLeft', label: 'FIELD L', unit: '%', min: -100, max: 100, default: -50, step: 1, dataSlot: 'c2-drawer-fader', bay: 'Anchor' }),
    Object.freeze({ key: 'panRight', label: 'FIELD R', unit: '%', min: -100, max: 100, default: 50, step: 1, dataSlot: 'c2-drawer-fader', bay: 'Anchor' })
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

// Arpeggiator (MOD_ARPEGGIATOR) is a DSP-only extension: it is NOT part of MODULE_BOM / MODULE_KEYS (C2_FACEPLATE_SCHEMA unchanged).

// Zone C2 faceplate schema: exact drawer/BOM parameter labels per module (in order), derived from MODULE_BOM.
// Enum params (e.g. filter `mode`) are excluded. NOT rendered on the faceplate since the WET readout streamlining.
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
