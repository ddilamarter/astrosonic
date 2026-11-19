// Factory presets 01-04: OnLoad default Celestial Bird plus pulsar / flare / magnetar voices.
import { tgt, matrix, shaper } from './helpers.js';

export const GROUP_A_PRESETS = {
  '01-celestial-bird': {
    id: '01-celestial-bird',
    name: '01 Celestial Bird',
    globalTransport: { bpm: 90, totalBars: 8, scale: 'cMinorPent', masterVolume: 85 },
    masterBus: {
      eqEnabled: true, compEnabled: true, sub: 20, low: 1.8, mid: 4.74, air: 0,
      thresh: -31.5, ratio: 2, attack: 100, release: 46.05, makeup: 7.2, scFilter: 20,
      spatialEnabled: true, limiterEnabled: true, width: 1.52, mono: 148.5, push: 4.77,
      ceil: -3.073, limiterMode: 'clean', masterLimiterMode: 'clean',
      spatial: { stereoWidth: 152, monoBass: 148.5 },
    },
    tracks: [
      {
        id: 1,
        toneIndex: 3,
        name: '01 CELESTIAL BIRD',
        toneName: 'Muted Amber',
        color: '#d6b270',
        dataType: 'gw-200115',
        archetype: 'event-sweep',
        periodMs: 89.3,
        mixer: { volume: 75, pan: 0, tilt: 42, mute: false, solo: false },
        dataSculpting: { slew: { enabled: true, amount: 20 }, invert: false, timeStretch: { enabled: false, factor: 1 } },
        mappingModules: {
          pitch: {
            enabled: true, register: 1, snap: 0, depth: 50, glide: 0, glideMode: 'glide', coarse: 0, fine: 0,
            soundShaper: shaper({ enabled: true, preset: 'free', stepDiv: '1/2', steps: [1, 0, 1, 0, 1, 0, 1, 0], contour: 'pluck', rate: 0, depth: 0.65 }),
          },
          filter: {
            enabled: true, mode: 'highpass', cutoff: 271, cutoffHigh: 1983, resonance: 7.1, pipSnap: true,
            soundShaper: shaper({ enabled: true, preset: 'offbeat', stepDiv: '1/4', steps: [0, 1, 0, 1, 0, 1, 0, 1], contour: 'swell', rate: 0.74, depth: 1 }),
          },
          overdrive: { enabled: false, mode: 'silicon', drive: 15, soundShaper: shaper() },
          pan: {
            enabled: true, spread: 50, mode: 'orbit', depth: 62,
            soundShaper: shaper({ enabled: true, preset: 'free', stepDiv: '1/4', contour: 'pluck', rate: 0, depth: 0.57 }),
          },
          delay: { enabled: true, time: '1/8D', feedback: 35, mix: 30, soundShaper: shaper() },
          density: {
            enabled: true, rate: 2, thresh: 73,
            soundShaper: shaper({ enabled: true, preset: 'free', stepDiv: '1/4', contour: 'pluck', rate: 0.2, depth: 1 }),
          },
          reverb: { mode: 'conv', irId: 'nebula', preset: 'Tight Studio Room', preDelay: 6, decay: 0.35, size: 12, diffusion: 25, modulation: 0, lowCut: 110, highDamp: 9500, damping: 9500, mix: 18, enabled: true },
        },
        modulationMatrix: matrix({
          telemetry: { vectorId: 'strain-amp', slew: 20, polarity: 'norm', targets: [tgt('t1', '02 PIT Detune', 65), tgt('t2', '06 OVD Drive', 50)] },
          lfo1: { rate: '1 bar', waveform: 'Triangle', polarity: 'norm', targets: [] },
          lfo2: { rate: '1/4 bar', waveform: 'Noise', slew: 5, targets: [] },
          macro: { cycle: '2 bars', shape: 'Ramp Up', targets: [] },
        }),
      },
    ],
  },

  '02-pulsar-whistle': {
    id: '02-pulsar-whistle',
    name: '02 Pulsar Whistle',
    globalTransport: { bpm: 100, totalBars: 4, scale: 'cMinorPent', masterVolume: 80 },
    masterBus: { masterLimiterMode: 'clean' },
    tracks: [
      {
        id: 1,
        toneIndex: 1,
        dataType: 'psr-vela',
        mixer: { volume: 82, pan: 0, mute: false, solo: false },
        mappingModules: {
          pitch: { enabled: true, register: 1, glide: 150, glideMode: 'glide', snap: 60, depth: 55 },
          filter: {
            enabled: true, mode: 'bandpass', cutoff: 900, cutoffHigh: 2600, resonance: 5,
            soundShaper: shaper({ enabled: true, preset: 'offbeat', stepDiv: '1/4', steps: [0, 1, 0, 1, 0, 1, 0, 1], contour: 'swell', rate: 0.5, depth: 0.8 }),
          },
          reverb: { enabled: true, mode: 'conv', irId: 'observatory', preDelay: 10, decay: 1.6, size: 35, lowCut: 150, mix: 20 },
        },
      },
    ],
  },

  '03-solar-flare-lead': {
    id: '03-solar-flare-lead',
    name: '03 Solar Flare Lead',
    globalTransport: { bpm: 96, totalBars: 4, scale: 'dDorian', masterVolume: 82 },
    masterBus: { masterLimiterMode: 'warm' },
    tracks: [
      {
        id: 1,
        toneIndex: 1,
        dataType: 'sol-halloween03',
        mixer: { volume: 84, pan: 0, mute: false, solo: false },
        mappingModules: {
          pitch: { enabled: true, register: 0, glide: 60, glideMode: 'glide' },
          filter: { enabled: true, mode: 'lowpass', cutoff: 2200, resonance: 2 },
          overdrive: { enabled: true, mode: 'silicon', drive: 42 },
          delay: { enabled: true, time: '1/8D', feedback: 60, mix: 50 },
          reverb: { enabled: true, mode: 'conv', irId: 'nebula', preDelay: 14, decay: 2.2, size: 50, lowCut: 150, mix: 22 },
        },
      },
    ],
  },

  '04-magnetar-chime': {
    id: '04-magnetar-chime',
    name: '04 Magnetar Chime',
    globalTransport: { bpm: 112, totalBars: 4, scale: 'cMinorPent', masterVolume: 80 },
    masterBus: { masterLimiterMode: 'clean' },
    tracks: [
      {
        id: 1,
        toneIndex: 2,
        dataType: 'mag-sgr1806',
        mixer: { volume: 78, pan: -10, mute: false, solo: false },
        mappingModules: {
          pitch: { enabled: true, register: 1, snap: 100, depth: 70, glide: 0, glideMode: 'step' },
          filter: { enabled: true, mode: 'highpass', cutoff: 1800, resonance: 2 },
          density: { enabled: false, rate: 4 },
          reverb: { enabled: true, mode: 'conv', irId: 'observatory', preDelay: 12, decay: 1.8, size: 40, lowCut: 150, mix: 25 },
        },
      },
    ],
  },
};
