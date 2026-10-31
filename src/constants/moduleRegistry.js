export const MODULE_REGISTRY = {
  pitch: { id: '01', title: 'Pitch', key: 'pitch', hasMode: false },
  velocity: { id: '02', title: 'Dynamics', key: 'velocity', hasMode: true },
  filter: { id: '03', title: 'Filter', key: 'filter', hasMode: true },
  overdrive: { id: '04', title: 'Overdrive', key: 'overdrive', hasMode: true },
  eq: { id: '05', title: '5-Band EQ', key: 'eq', hasMode: true },
  pan: { id: '06', title: 'Stereo Field', key: 'pan', hasMode: true },
  density: { id: '07', title: 'Rhythm', key: 'density', hasMode: true },
  reverb: { id: '08', title: 'Reverb', key: 'reverb', hasMode: true },
  // Data Sculpting (C2.2.9 - C2.2.11)
  slew: { id: 'S1', title: 'Slew Limiting', key: 'slew', hasMode: false },
  invert: { id: 'S2', title: 'Invert Curve', key: 'invert', hasMode: false },
  // S3 (Timeline Scale / timestretch) retired: 0.5-16 bar options now live in Header C0.5.
};

// Immutable single source of truth: freeze every entry, then the registry itself.
Object.values(MODULE_REGISTRY).forEach(Object.freeze);
Object.freeze(MODULE_REGISTRY);
