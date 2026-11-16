// Factory presets 05-08: cosmic percussion kit parts (kick, 808, snare, rim & hat).
import { tgt, shaper } from './helpers.js';

export const GROUP_B_PRESETS = {
  '05-pulsar-punch-kick': {
    id: '05-pulsar-punch-kick',
    name: '05 Pulsar Punch Kick',
    globalTransport: { bpm: 120, totalBars: 2, scale: 'cMinorPent', masterVolume: 88 },
    masterBus: { masterLimiterMode: 'clean' },
    tracks: [
      {
        id: 1,
        toneIndex: 1,
        dataType: 'psr-vela',
        mixer: { volume: 90, pan: 0, mute: false, solo: false },
        dataSculpting: { slew: { enabled: true, amount: 5 }, invert: false, timeStretch: { enabled: false, factor: 1 } },
        mappingModules: {
          pitch: {
            enabled: true, register: -1, glide: 0, glideMode: 'glide', depth: 80,
            soundShaper: shaper({ enabled: true, preset: '4/4', stepDiv: '1/4', contour: 'pluck', rate: 0.5, depth: 1 }),
          },
          filter: { enabled: true, mode: 'lowpass', cutoff: 500, resonance: 2.5 },
          overdrive: { enabled: true, mode: 'silicon', drive: 35 },
          reverb: { enabled: true, mode: 'conv', irId: 'observatory', preDelay: 0, decay: 0.6, size: 20, lowCut: 150, mix: 5 },
        },
      },
    ],
  },

  '06-event-horizon-808': {
    id: '06-event-horizon-808',
    name: '06 Event Horizon 808',
    globalTransport: { bpm: 90, totalBars: 2, scale: 'cMinorPent', masterVolume: 88 },
    masterBus: { masterLimiterMode: 'warm' },
    tracks: [
      {
        id: 1,
        toneIndex: 1,
        dataType: 'gw-150914',
        mixer: { volume: 90, pan: 0, tilt: 55, mute: false, solo: false },
        dataSculpting: { slew: { enabled: true, amount: 60 }, invert: false, timeStretch: { enabled: false, factor: 1 } },
        mappingModules: {
          pitch: {
            enabled: true, register: -1, depth: 60, glide: 0, glideMode: 'glide',
            soundShaper: shaper({ enabled: true, preset: '4/4', stepDiv: '1/4', steps: [1, 0, 0, 0, 1, 0, 0, 0], contour: 'pluck', rate: 0.5, depth: 1 }),
          },
          filter: { enabled: true, mode: 'lowpass', cutoff: 220, resonance: 1.2 },
          overdrive: { enabled: true, mode: 'silicon', drive: 18 },
          reverb: { enabled: true, mode: 'conv', irId: 'deep_space', preDelay: 8, decay: 1.5, size: 30, lowCut: 150, mix: 8 },
        },
      },
    ],
  },

  '07-supernova-snare': {
    id: '07-supernova-snare',
    name: '07 Supernova Snare',
    globalTransport: { bpm: 100, totalBars: 2, scale: 'cMinorPent', masterVolume: 84 },
    masterBus: { masterLimiterMode: 'clean' },
    tracks: [
      {
        id: 1,
        toneIndex: 2,
        dataType: 'mag-sgr1806',
        mixer: { volume: 84, pan: 0, mute: false, solo: false },
        dataSculpting: { slew: { enabled: true, amount: 5 }, invert: false, timeStretch: { enabled: false, factor: 1 } },
        mappingModules: {
          filter: { enabled: true, mode: 'bandpass', cutoff: 1800, resonance: 3.5 },
          overdrive: { enabled: true, mode: 'silicon', drive: 40 },
          reverb: { enabled: true, mode: 'conv', irId: 'observatory', preDelay: 4, decay: 0.8, size: 25, lowCut: 150, mix: 12 },
        },
      },
    ],
  },

  '08-quasar-rim-hat': {
    id: '08-quasar-rim-hat',
    name: '08 Quasar Rim & Hat',
    globalTransport: { bpm: 110, totalBars: 2, scale: 'cMinorPent', masterVolume: 80 },
    masterBus: { masterLimiterMode: 'clean' },
    tracks: [
      {
        id: 1,
        toneIndex: 3,
        dataType: 'cosmo-m87-jet',
        mixer: { volume: 70, pan: 15, mute: false, solo: false },
        mappingModules: {
          filter: { enabled: true, mode: 'highpass', cutoff: 3200, resonance: 1.5 },
          density: {
            enabled: true, rate: 8, thresh: 40,
            soundShaper: shaper({ enabled: true, preset: 'synco', stepDiv: '1/8', contour: 'pluck', rate: 0.5, depth: 0.8 }),
          },
          reverb: { enabled: true, mode: 'conv', irId: 'observatory', preDelay: 6, decay: 0.9, size: 25, lowCut: 200, mix: 10 },
        },
      },
    ],
  },
};
