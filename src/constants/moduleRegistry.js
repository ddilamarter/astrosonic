export const MODULE_REGISTRY = {
  // Canonical Module 01: consolidated Data Sculpting (Slew Limiting + Invert Curve)
  sculpt: { id: '01', title: 'Sculpting', key: 'sculpt', hasMode: false },
  pitch: { id: '01', title: 'Pitch', key: 'pitch', hasMode: false },
  velocity: { id: '02', title: 'Dynamics', key: 'velocity', hasMode: true },
  reverb: { id: '03', title: 'Reverb', key: 'reverb', hasMode: true, routing: 'POST-FX' },
  filter: { id: '04', title: 'Filter', key: 'filter', hasMode: true },
  overdrive: { id: '05', title: 'Overdrive', key: 'overdrive', hasMode: true },
  eq: { id: '06', title: '5-Band EQ', key: 'eq', hasMode: true },
  pan: { id: '07', title: 'Stereo Field', key: 'pan', hasMode: true },
  density: { id: '08', title: 'Rhythm', key: 'density', hasMode: true },
  delay: { id: '08', title: 'Delay', key: 'delay', hasMode: true },
  // S1 Slew / S2 Invert are consolidated into 'sculpt'; S3 (Timeline Scale) lives in Header C0.5.
};

// Sanitized (non-trademarked) display labels. Internal ids stay untouched because the DSP consumes them.
export const EQ_TOPOLOGY_LABELS = Object.freeze({
  api: { badge: 'AMER', name: 'AMER (Proportional Q)' },
  baxandall: { badge: 'BAX', name: 'BAX (Smooth Curve)' },
  pultec: { badge: 'PULS', name: 'PULS (Asymmetric Q)' }
});

// 06 OVERDRIVE circuit display labels (Tweed / Octal / Fuzz). Legacy silicon/klone ids alias to tube.
export const OVERDRIVE_DISPLAY = Object.freeze({
  tube: { badge: 'TWED', name: 'Tweed' },
  octal: { badge: 'OCTL', name: 'Octal' },
  germanium: { badge: 'FUZZ', name: 'Fuzz' }
});

// Static Signal Flow Ribbon (10 nodes, display only):
// Sculpt -> Pitch -> Dyn -> Flt -> Drv -> EQ -> Dly -> Pan -> Rhythm -> [Rev] (post-fx)
export const SIGNAL_FLOW_NODES = Object.freeze([
  Object.freeze({ label: 'SCULPT' }),
  Object.freeze({ label: 'PITCH' }),
  Object.freeze({ label: 'DYN' }),
  Object.freeze({ label: 'FLT' }),
  Object.freeze({ label: 'DRV' }),
  Object.freeze({ label: 'EQ' }),
  Object.freeze({ label: 'DLY' }),
  Object.freeze({ label: 'PAN' }),
  Object.freeze({ label: 'RHYTHM' }),
  Object.freeze({ label: '[REV]', post: true })
]);

// Metric delay time divisions (beats; 1 beat = 1 quarter note at the current tempo)
export const DELAY_TIMES = Object.freeze({
  '1/16': 0.25,
  '1/8': 0.5,
  '1/8D': 0.75,
  '1/4': 1.0,
  '1/2': 2.0
});

// Immutable single source of truth: freeze every entry, then the registry itself.
Object.values(MODULE_REGISTRY).forEach(Object.freeze);
Object.freeze(MODULE_REGISTRY);
