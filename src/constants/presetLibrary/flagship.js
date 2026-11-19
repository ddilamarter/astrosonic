// Factory preset 09: preserved 3-track flagship multi-track groove (verbatim from the original 01 Interstellar Engine).
import { tgt, matrix } from './helpers.js';

export const FLAGSHIP_PRESET = {
  id: '09-interstellar-ensemble',
  name: '09 Interstellar Ensemble (C Minor • 118 BPM)',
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
        reverb: { enabled: true, mode: 'conv', irId: 'nebula', preset: 'Tight Studio Room', preDelay: 6, decay: 0.35, size: 12, diffusion: 25, modulation: 0, lowCut: 110, highDamp: 9500, damping: 9500, mix: 45 },
        delay: { enabled: true, time: '1/8D', feedback: 35, mix: 30 },
      },
      modulationMatrix: matrix({
        telemetry: { vectorId: 'flux-dip', slew: 25, polarity: 'norm', targets: [] },
        lfo1: { rate: '1/2 bar', waveform: 'Triangle', polarity: 'norm', targets: [tgt('t3_1', '05 FLT Cutoff', 75)] },
        lfo2: { rate: '1 bar', waveform: 'Sine', polarity: 'norm', targets: [tgt('t3_2', '08 PAN Offset', 65)] },
        macro: { cycle: '4 bars', shape: 'Ramp Up', targets: [] },
      }),
    },
  ],
};
