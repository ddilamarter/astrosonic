// Factory Global Console Presets: full multi-track snapshots (transport, master bus, tracks).
// Track entries are merged over a fresh createTrack() base by useAppStore.applyGlobalPreset,
// so only the fields a preset wants to pin need to be listed.

export const GLOBAL_USER_PRESETS_KEY = 'astrosonic_global_user_presets';
export const DEFAULT_GLOBAL_PRESET_KEY = '01-interstellar-engine';

const tgt = (id, dest, depth, muted = false) => ({ id, dest, depth, muted });

const matrix = ({ telemetry, lfo1, lfo2, macro }) => ({ telemetry, lfo1, lfo2, macro });

export const FACTORY_GLOBAL_PRESETS = {
  // Flagship default: 4-track C minor arrangement (rhythm / sub-bass / pad / lead) with a 4-bar macro build.
  '01-interstellar-engine': {
    id: '01-interstellar-engine',
    name: '01 Interstellar Engine (C Minor • 118 BPM)',
    globalTransport: { bpm: 118, totalBars: 4, scale: 'cMinorPent', masterVolume: 85 },
    masterBus: { masterLimiterMode: 'clean', spatial: { mode: 'stereo', width: 1.0 } },
    tracks: [
      // Track 1: Vela Pulsar - rhythm engine / percussion (8th-note drive, Overdrive + Gate)
      {
        id: 1,
        toneIndex: 1,
        name: '01 PULSE CLOCK',
        dataType: 'pulsar-vela',
        mixer: { volume: 90, pan: 0, mute: false, solo: false },
        mappingModules: {
          filter: { enabled: true, mode: 'bandpass', cutoff: 220, resonance: 4.5 },
          overdrive: { enabled: true, mode: 'silicon', drive: 45 },
          density: { enabled: true, rate: 8 },
          reverb: { enabled: false, mix: 10 },
          delay: { enabled: false, mix: 0 },
        },
        modulationMatrix: matrix({
          telemetry: { vectorId: 'pulse-profile', slew: 8, polarity: 'norm', targets: [tgt('t1_1', '09 RHYTHM Gate', 100), tgt('t1_2', '06 OVD Drive', 65), tgt('t1_3', '03 DYN Threshold', 75)] },
          lfo1: { rate: '1 bar', waveform: 'Sine', polarity: 'norm', targets: [] },
          lfo2: { rate: '1/2 bar', waveform: 'Triangle', polarity: 'norm', targets: [] },
          macro: { cycle: '4 bars', shape: 'Ramp Up', targets: [] },
        }),
      },
      // Track 2: LIGO GW Binary - sub-bass foundation (lowpass, breathing LFO)
      {
        id: 2,
        toneIndex: 2,
        name: '02 SUB GRAVITY',
        dataType: 'ligo-chirp',
        mixer: { volume: 85, pan: 0, mute: false, solo: false },
        mappingModules: {
          filter: { enabled: true, mode: 'lowpass', cutoff: 260, resonance: 2.0 },
          overdrive: { enabled: true, mode: 'silicon', drive: 15 },
          density: { enabled: true, rate: 2 },
          reverb: { enabled: false, mix: 0 },
          delay: { enabled: false, mix: 0 },
        },
        modulationMatrix: matrix({
          telemetry: { vectorId: 'strain-amp', slew: 40, polarity: 'norm', targets: [] },
          lfo1: { rate: '1 bar', waveform: 'Sine', polarity: 'norm', targets: [tgt('t2_1', '05 FLT Cutoff', 35)] },
          lfo2: { rate: '2 bars', waveform: 'Triangle', polarity: 'norm', targets: [] },
          macro: { cycle: '4 bars', shape: 'Ramp Up', targets: [] },
        }),
      },
      // Track 3: Kepler-16b - harmonic pad (reverb bloom, filter sweep, stereo orbit)
      {
        id: 3,
        toneIndex: 3,
        name: '03 STELLAR PAD',
        dataType: 'exo-kepler',
        mixer: { volume: 75, pan: 0, mute: false, solo: false },
        mappingModules: {
          filter: { enabled: true, mode: 'bandpass', cutoff: 650, resonance: 3.5 },
          density: { enabled: true, rate: 2 },
          reverb: { enabled: true, mode: 'conv', irId: 'nebula', preDelay: 20, decay: 2.4, size: 65, lowCut: 150, mix: 45 },
          delay: { enabled: true, time: '1/8D', feedback: 35, mix: 30 },
        },
        modulationMatrix: matrix({
          telemetry: { vectorId: 'flux-dip', slew: 25, polarity: 'norm', targets: [] },
          lfo1: { rate: '1/2 bar', waveform: 'Triangle', polarity: 'norm', targets: [tgt('t3_1', '05 FLT Cutoff', 75)] },
          lfo2: { rate: '1 bar', waveform: 'Sine', polarity: 'norm', targets: [tgt('t3_2', '08 PAN Offset', 65)] },
          macro: { cycle: '4 bars', shape: 'Ramp Up', targets: [] },
        }),
      },
      // Track 4: Crab Nebula - melodic lead (dotted-8th delay, 4-bar macro build)
      {
        id: 4,
        toneIndex: 4,
        name: '04 COSMIC ARPEGGIO',
        dataType: 'pulsar-crab',
        mixer: { volume: 70, pan: 8, mute: false, solo: false },
        mappingModules: {
          filter: { enabled: true, mode: 'bandpass', cutoff: 1400, resonance: 4.0 },
          eq: { enabled: true, high: 4, mid: 2.5 },
          density: { enabled: true, rate: 8 },
          reverb: { enabled: true, mode: 'conv', irId: 'observatory', preDelay: 12, decay: 1.6, size: 40, lowCut: 150, mix: 35 },
          delay: { enabled: true, time: '1/8D', feedback: 45, mix: 40 },
        },
        modulationMatrix: matrix({
          telemetry: { vectorId: 'pulse-profile', slew: 12, polarity: 'norm', targets: [tgt('t4_1', '02 PIT Detune', 30)] },
          lfo1: { rate: '1/4 bar', waveform: 'Sine', polarity: 'norm', targets: [] },
          lfo2: { rate: '1/8 bar', waveform: 'Square', polarity: 'norm', targets: [] },
          macro: { cycle: '4 bars', shape: 'Ramp Up', targets: [tgt('t4_2', '10 DLY Feedback', 40), tgt('t4_3', '04 RVB Space', 55)] },
        }),
      },
    ],
  },

  '01-vela-groove': {
    name: '01 Vela Clockwork Groove',
    globalTransport: { bpm: 124, totalBars: 4, scale: 'dDorian', masterVolume: 80 },
    masterBus: { masterLimiterMode: 'clean' },
    tracks: [
      {
        id: 1,
        toneIndex: 1,
        dataType: 'pulsar-vela',
        mixer: { volume: 82, pan: 0, mute: false, solo: false },
        mappingModules: {
          pitch: { enabled: true, coarse: 0, fine: 0 },
          filter: { enabled: true, cutoff: 3200, resonance: 2.2 },
          density: { enabled: true, rate: 8 },
          reverb: { enabled: true, mode: 'conv', irId: 'observatory', preDelay: 8, decay: 1.2, size: 30, lowCut: 150, mix: 18 },
        },
        modulationMatrix: matrix({
          telemetry: { vectorId: 'pulse-profile', slew: 5, polarity: 'norm', targets: [tgt('t1', '09 RHYTHM Gate', 100), tgt('t2', '05 FLT Cutoff', 55)] },
          lfo1: { rate: '1/8', waveform: 'Sine', polarity: 'norm', targets: [tgt('l1', '08 PAN Offset', 35)] },
          lfo2: { rate: '1/4 bar', waveform: 'Random S&H', slew: 10, targets: [] },
          macro: { cycle: '4 bars', shape: 'Ramp Up', targets: [tgt('m1', '05 FLT Cutoff', 25)] },
        }),
      },
      {
        id: 2,
        toneIndex: 2,
        dataType: 'exo-kepler',
        mixer: { volume: 66, pan: 20, mute: false, solo: false },
        mappingModules: {
          filter: { enabled: true, cutoff: 1800, resonance: 1.4 },
          density: { enabled: true, rate: 4 },
          reverb: { enabled: true, mode: 'conv', irId: 'deep_space', preDelay: 14, decay: 1.8, size: 45, lowCut: 150, mix: 30 },
        },
        modulationMatrix: matrix({
          telemetry: { vectorId: 'flux-dip', slew: 40, polarity: 'norm', targets: [tgt('t1', '04 RVB Space', 55)] },
          lfo1: { rate: '1/2 bar', waveform: 'Triangle', polarity: 'norm', targets: [tgt('l1', '05 FLT Cutoff', 30)] },
          lfo2: { rate: '1/8 bar', waveform: 'Random S&H', slew: 15, targets: [] },
          macro: { cycle: '8 bars', shape: 'Ramp Up', targets: [] },
        }),
      },
    ],
  },

  '02-kepler-bloom': {
    name: '02 Kepler Exoplanet Bloom',
    globalTransport: { bpm: 88, totalBars: 8, scale: 'fLydian', masterVolume: 76 },
    masterBus: { masterLimiterMode: 'warm' },
    tracks: [
      {
        id: 1,
        toneIndex: 1,
        dataType: 'exo-kepler',
        mixer: { volume: 78, pan: -10, mute: false, solo: false },
        mappingModules: {
          filter: { enabled: true, cutoff: 1400, resonance: 1.2 },
          density: { enabled: true, rate: 2 },
          reverb: { enabled: true, mode: 'conv', irId: 'nebula', preDelay: 20, decay: 2.8, size: 70, lowCut: 120, mix: 45 },
        },
        modulationMatrix: matrix({
          telemetry: { vectorId: 'flux-dip', slew: 70, polarity: 'norm', targets: [tgt('t1', '04 RVB Space', 90), tgt('t2', '05 FLT Cutoff', 50)] },
          lfo1: { rate: '1 bar', waveform: 'Sine', polarity: 'norm', targets: [tgt('l1', '08 PAN Offset', 45)] },
          lfo2: { rate: '1 bar', waveform: 'Noise', slew: 25, targets: [tgt('n1', '07 EQ Formant', 30)] },
          macro: { cycle: '8 bars', shape: 'Triangle Swell', targets: [tgt('m1', '04 RVB Space', 35)] },
        }),
      },
      {
        id: 2,
        toneIndex: 2,
        dataType: 'pulsar-vela',
        mixer: { volume: 52, pan: 30, mute: false, solo: false },
        mappingModules: {
          filter: { enabled: true, cutoff: 900, resonance: 1.0 },
          density: { enabled: true, rate: 2 },
          reverb: { enabled: true, mode: 'conv', irId: 'deep_space', preDelay: 24, decay: 3.0, size: 75, lowCut: 120, mix: 50 },
        },
        modulationMatrix: matrix({
          telemetry: { vectorId: 'beam-sweep', slew: 60, polarity: 'norm', targets: [tgt('t1', '05 FLT Cutoff', 40)] },
          lfo1: { rate: '2 bars', waveform: 'Triangle', polarity: 'norm', targets: [tgt('l1', '04 RVB Space', 50)] },
          lfo2: { rate: '1 bar', waveform: 'Chaos', slew: 30, targets: [] },
          macro: { cycle: '16 bars', shape: 'Ramp Up', targets: [] },
        }),
      },
    ],
  },

  '03-crab-overdrive': {
    name: '03 Crab Nebula Overdrive',
    globalTransport: { bpm: 142, totalBars: 4, scale: 'cosmicPhrygian', masterVolume: 74 },
    masterBus: { masterLimiterMode: 'brickwall' },
    tracks: [
      {
        id: 1,
        toneIndex: 1,
        dataType: 'pulsar-vela',
        mixer: { volume: 85, pan: 0, mute: false, solo: false },
        mappingModules: {
          filter: { enabled: true, cutoff: 4200, resonance: 3.2 },
          overdrive: { enabled: true, mode: 'silicon', drive: 55, tone: 1200, warmth: 6, mix: 70 },
          density: { enabled: true, rate: 16 },
          reverb: { enabled: true, mode: 'conv', irId: 'metallic', preDelay: 6, decay: 0.9, size: 25, lowCut: 200, mix: 14 },
        },
        modulationMatrix: matrix({
          telemetry: { vectorId: 'pulse-profile', slew: 3, polarity: 'norm', targets: [tgt('t1', '09 RHYTHM Gate', 100), tgt('t2', '05 FLT Reso', 60)] },
          lfo1: { rate: '1/16', waveform: 'Square', polarity: 'norm', targets: [tgt('l1', '05 FLT Cutoff', 70)] },
          lfo2: { rate: '1/8 bar', waveform: 'Random S&H', slew: 5, targets: [tgt('n1', '08 PAN Offset', 60)] },
          macro: { cycle: '4 bars', shape: 'Ramp Up', targets: [tgt('m1', '05 FLT Cutoff', 45)] },
        }),
      },
      {
        id: 2,
        toneIndex: 2,
        dataType: 'ligo-chirp',
        mixer: { volume: 70, pan: -25, mute: false, solo: false },
        mappingModules: {
          filter: { enabled: true, cutoff: 2600, resonance: 2.4 },
          overdrive: { enabled: true, mode: 'silicon', drive: 70, tone: 900, warmth: 4, mix: 80 },
          density: { enabled: true, rate: 8 },
        },
        modulationMatrix: matrix({
          telemetry: { vectorId: 'strain-amp', slew: 10, polarity: 'norm', targets: [tgt('t1', '05 FLT Cutoff', 65)] },
          lfo1: { rate: '1/8', waveform: 'Saw', polarity: 'norm', targets: [tgt('l1', '07 EQ Formant', 50)] },
          lfo2: { rate: '1/4 bar', waveform: 'Noise', slew: 5, targets: [] },
          macro: { cycle: '2 bars', shape: 'Ramp Down', targets: [] },
        }),
      },
    ],
  },

  '04-gw-chirp': {
    name: '04 Gravitational Wave Chirp',
    globalTransport: { bpm: 100, totalBars: 8, scale: 'wholeTone', masterVolume: 78 },
    masterBus: { masterLimiterMode: 'warm' },
    tracks: [
      {
        id: 1,
        toneIndex: 1,
        dataType: 'ligo-chirp',
        mixer: { volume: 80, pan: 0, mute: false, solo: false },
        mappingModules: {
          pitch: { enabled: true, coarse: 0, fine: 0 },
          filter: { enabled: true, cutoff: 2000, resonance: 1.8 },
          density: { enabled: true, rate: 4 },
          reverb: { enabled: true, mode: 'conv', irId: 'deep_space', preDelay: 16, decay: 2.2, size: 55, lowCut: 140, mix: 35 },
        },
        modulationMatrix: matrix({
          telemetry: { vectorId: 'freq-trajectory', slew: 30, polarity: 'norm', targets: [tgt('t1', '05 FLT Cutoff', 85), tgt('t2', '04 RVB Space', 40)] },
          lfo1: { rate: '1 bar', waveform: 'Triangle', polarity: 'norm', targets: [tgt('l1', '08 PAN Offset', 40)] },
          lfo2: { rate: '1/4 bar', waveform: 'Noise', slew: 5, targets: [] },
          macro: { cycle: '8 bars', shape: 'Ramp Up', targets: [tgt('m1', '05 FLT Reso', 55)] },
        }),
      },
      {
        id: 2,
        toneIndex: 2,
        dataType: 'exo-kepler',
        mixer: { volume: 60, pan: 15, mute: false, solo: false },
        mappingModules: {
          filter: { enabled: true, cutoff: 1500, resonance: 1.3 },
          density: { enabled: true, rate: 2 },
          reverb: { enabled: true, mode: 'conv', irId: 'nebula', preDelay: 18, decay: 2.4, size: 60, lowCut: 140, mix: 38 },
        },
        modulationMatrix: matrix({
          telemetry: { vectorId: 'ingress-slope', slew: 50, polarity: 'norm', targets: [tgt('t1', '04 RVB Space', 60)] },
          lfo1: { rate: '2 bars', waveform: 'Sine', polarity: 'norm', targets: [tgt('l1', '05 FLT Cutoff', 35)] },
          lfo2: { rate: '1 bar', waveform: 'Chaos', slew: 20, targets: [] },
          macro: { cycle: '16 bars', shape: 'Triangle Swell', targets: [] },
        }),
      },
    ],
  },
};
