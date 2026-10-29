import { create } from 'zustand';

export const useAppStore = create((set, get) => ({
  // --- GLOBAL TRANSPORT STATE ---
  isPlaying: false,
  bpm: 120,
  totalBars: 1,
  scale: 'gMinorPent',
  masterVolume: 80,
  currentDataType: 'sdo-quiet',

  // --- PARAMETER MAPPING ENGINE (COLUMN 2) ---
  pitch: {
    enabled: false,
    depth: 50,
    register: 0,
    snap: 0,
    glide: 0
  },
  velocity: {
    enabled: true,
    mode: 'expander',
    depth: 100,
    floor: 0,
    curve: 0,
    smooth: 0
  },
  filter: {
    enabled: false,
    mode: 'lowpass',
    depth: 100,
    cutoff: 200,
    res: 10
  },
  density: {
    enabled: false,
    depth: 75,
    grid: 8,
    gate: 50,
    thresh: 20
  },
  pan: {
    enabled: true,
    mode: 'data',
    depth: 100,
    offset: 0
  },
  overdrive: {
    enabled: false,
    drive: 50,
    tone: 800,
    warmth: 5,
    mix: 50
  },
  sculpt: {
    slewEnabled: false,
    slewAttack: 100,
    slewDecay: 500,
    invert: false
  },

  // --- MASTER RACK & EFFECTS (COLUMN 3) ---
  eq: {
    enabled: true,
    topology: 'api',
    bands: [0, 0, 0, 0, 0] // 60, 250, 1000, 4000, 12000
  },
  spatial: {
    stereoWidth: 100,
    monoBass: 140
  },
  reverb: {
    enabled: true,
    mode: 'freeverb',
    preset: 'station',
    decay: 2.0,
    damp: 6000,
    wet: 30,
    irPreset: 'hangar',
    irPreDelay: 0,
    customIrName: null
  },

  // --- UI / PRESENTATION STATE ---
  theme: 'default',
  visMode: 'timeline', // 'timeline' | 'spectrum' | 'spectrogram'
  searchQuery: '',
  infoBlurbOpen: false,
  drawersOpen: {
    pitch: false,
    velocity: true,
    filter: false,
    overdrive: false,
    eq: true,
    pan: true,
    density: false,
    slew: false,
    reverb: true
  },

  // --- ACTIONS ---
  setPlaying: (isPlaying) => set({ isPlaying }),
  togglePlay: () => set((state) => ({ isPlaying: !state.isPlaying })),
  setBpm: (bpm) => set({ bpm: Math.max(40, Math.min(240, Number(bpm) || 120)) }),
  setTotalBars: (totalBars) => set({ totalBars: Number(totalBars) || 1 }),
  setScale: (scale) => set({ scale }),
  setMasterVolume: (masterVolume) => set({ masterVolume: Math.max(0, Math.min(100, Number(masterVolume) || 0)) }),
  setDataType: (currentDataType) => set({ currentDataType }),

  updatePitch: (updates) => set((s) => ({ pitch: { ...s.pitch, ...updates } })),
  updateVelocity: (updates) => set((s) => ({ velocity: { ...s.velocity, ...updates } })),
  updateFilter: (updates) => set((s) => ({ filter: { ...s.filter, ...updates } })),
  updateDensity: (updates) => set((s) => ({ density: { ...s.density, ...updates } })),
  updatePan: (updates) => set((s) => ({ pan: { ...s.pan, ...updates } })),
  updateOverdrive: (updates) => set((s) => ({ overdrive: { ...s.overdrive, ...updates } })),
  updateSculpt: (updates) => set((s) => ({ sculpt: { ...s.sculpt, ...updates } })),

  updateEqBand: (index, val) => set((s) => {
    const nextBands = [...s.eq.bands];
    nextBands[index] = Number(val);
    return { eq: { ...s.eq, bands: nextBands } };
  }),
  setEqTopology: (topology) => set((s) => ({ eq: { ...s.eq, topology } })),
  setEqEnabled: (enabled) => set((s) => ({ eq: { ...s.eq, enabled } })),

  updateSpatial: (updates) => set((s) => ({ spatial: { ...s.spatial, ...updates } })),
  updateReverb: (updates) => set((s) => ({ reverb: { ...s.reverb, ...updates } })),

  setTheme: (theme) => {
    set({ theme });
    if (theme === 'default') {
      document.body.removeAttribute('data-theme');
    } else {
      document.body.setAttribute('data-theme', theme);
    }
  },
  setVisMode: (visMode) => set({ visMode }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  toggleInfoBlurb: () => set((s) => ({ infoBlurbOpen: !s.infoBlurbOpen })),
  toggleDrawer: (drawerId) => set((s) => ({
    drawersOpen: { ...s.drawersOpen, [drawerId]: !s.drawersOpen[drawerId] }
  })),

  // Consolidated Config Snapshot helper for Audio DSP & Exporters
  getConfigSnapshot: () => {
    const s = get();
    return {
      scale: s.scale,
      tempo: s.bpm,
      timeStretch: s.totalBars,

      mapPitch: s.pitch.enabled,
      pitchDepth: s.pitch.depth,
      pitchRegister: s.pitch.register,
      pitchSnap: s.pitch.snap,
      pitchGlide: s.pitch.glide,

      mapVelocity: s.velocity.enabled,
      velTopology: s.velocity.mode,
      velDepth: s.velocity.depth,
      velFloor: s.velocity.floor,
      velCurve: s.velocity.curve,
      velSmooth: s.velocity.smooth,

      mapFilter: s.filter.enabled,
      filtDepth: s.filter.depth,
      filtCutoff: s.filter.cutoff,
      filtRes: s.filter.res,
      filtType: s.filter.mode,

      enableOverdrive: s.overdrive.enabled,
      overdriveDrive: s.overdrive.drive,
      overdriveTone: s.overdrive.tone,
      overdriveWarmth: s.overdrive.warmth / 100,
      overdriveMix: s.overdrive.mix,

      enableEQ: s.eq.enabled,
      eqTopology: s.eq.topology,
      eqBands: s.eq.bands,

      enableReverb: s.reverb.enabled,
      reverbMode: s.reverb.mode,
      reverbDecay: s.reverb.decay,
      reverbDamp: s.reverb.damp,
      reverbWet: s.reverb.wet / 100,
      irPreDelay: s.reverb.irPreDelay,

      mapPan: s.pan.enabled,
      panDepth: s.pan.depth,
      panOffset: s.pan.offset,
      panMode: s.pan.mode,

      stereoWidth: s.spatial.stereoWidth,
      monoBass: s.spatial.monoBass,

      mapDensity: s.density.enabled,
      denseDepth: s.density.depth,
      denseGrid: s.density.grid,
      denseGate: s.density.gate,
      denseThresh: s.density.thresh,

      sculptSlew: s.sculpt.slewEnabled,
      slewAttack: s.sculpt.slewAttack,
      slewDecay: s.sculpt.slewDecay,
      sculptInvert: s.sculpt.invert
    };
  }
}));

