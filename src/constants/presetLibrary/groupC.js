// Factory presets 10-12: multi-track percussion / dub grooves.
import { shaper } from './helpers.js';

export const GROUP_C_PRESETS = {
  '10-pulsar-electro-kit': {
    id: '10-pulsar-electro-kit',
    name: '10 Pulsar Electro Kit',
    globalTransport: { bpm: 124, totalBars: 4, scale: 'cMinorPent', masterVolume: 82 },
    masterBus: { masterLimiterMode: 'clean' },
    tracks: [
      { id: 1, toneIndex: 1, name: 'COSMIC KICK', dataType: 'psr-vela', mixer: { volume: 90, pan: 0, mute: false, solo: false },
        mappingModules: { pitch: { enabled: true, register: -1, glide: 0, glideMode: 'glide' }, filter: { enabled: true, mode: 'lowpass', cutoff: 320, resonance: 3 }, overdrive: { enabled: true, mode: 'silicon', drive: 30 }, density: { enabled: true, rate: 4 } } },
      { id: 2, toneIndex: 2, name: 'SNARE', dataType: 'mag-sgr1806', mixer: { volume: 80, pan: 0, mute: false, solo: false },
        mappingModules: { filter: { enabled: true, mode: 'bandpass', cutoff: 1800, resonance: 3.5 }, overdrive: { enabled: true, mode: 'silicon', drive: 30 }, reverb: { enabled: true, mode: 'conv', irId: 'observatory', preDelay: 4, decay: 0.8, size: 25, lowCut: 150, mix: 12 } } },
      { id: 3, toneIndex: 3, name: 'RATCHET HAT', dataType: 'cosmo-m87-jet', mixer: { volume: 60, pan: 15, mute: false, solo: false },
        mappingModules: { filter: { enabled: true, mode: 'highpass', cutoff: 3200, resonance: 1.2 }, density: { enabled: true, rate: 8, soundShaper: shaper({ enabled: true, preset: 'free', stepDiv: '1/8', steps: [1, 1, 1, 1, 1, 1, 1, 1], contour: 'pluck', rate: 0.5, depth: 0.8 }) } } },
      { id: 4, toneIndex: 4, name: 'SUB BASS', dataType: 'gw-150914', mixer: { volume: 85, pan: 0, tilt: 40, mute: false, solo: false },
        mappingModules: { pitch: { enabled: true, register: -2 }, filter: { enabled: true, mode: 'lowpass', cutoff: 200, resonance: 1.5 } } },
    ],
  },

  '11-orbital-polyrhythm': {
    id: '11-orbital-polyrhythm',
    name: '11 Orbital Polyrhythm',
    globalTransport: { bpm: 100, totalBars: 4, scale: 'dDorian', masterVolume: 80 },
    masterBus: { masterLimiterMode: 'clean' },
    tracks: [
      { id: 1, toneIndex: 1, name: 'QUARTER PULSE', dataType: 'res-trappist-chain', mixer: { volume: 80, pan: -20, mute: false, solo: false },
        mappingModules: { density: { enabled: true, rate: 4, soundShaper: shaper({ enabled: true, preset: '4/4', stepDiv: '1/4', contour: 'pluck', rate: 0.35, depth: 0.8 }) } } },
      { id: 2, toneIndex: 2, name: 'EIGHTH PULSE', dataType: 'exo-trappist1e', mixer: { volume: 75, pan: 20, mute: false, solo: false },
        mappingModules: { density: { enabled: true, rate: 8, soundShaper: shaper({ enabled: true, preset: 'offbeat', stepDiv: '1/8', contour: 'pluck', rate: 0.35, depth: 0.8 }) } } },
      { id: 3, toneIndex: 3, name: 'FREE WAVE MELODY', dataType: 'cosmo-cmb', mixer: { volume: 70, pan: 0, mute: false, solo: false },
        mappingModules: { pitch: { enabled: true, snap: 100, depth: 60, soundShaper: shaper({ enabled: true, preset: 'free', stepDiv: '1/4', contour: 'swell', rate: 0.25, depth: 0.7 }) }, reverb: { enabled: true, mode: 'conv', irId: 'nebula', preDelay: 15, decay: 2.0, size: 50, lowCut: 150, mix: 25 } } },
    ],
  },

  '12-deep-space-dub': {
    id: '12-deep-space-dub',
    name: '12 Deep Space Dub',
    globalTransport: { bpm: 84, totalBars: 8, scale: 'fLydian', masterVolume: 78 },
    masterBus: { masterLimiterMode: 'warm' },
    tracks: [
      { id: 1, toneIndex: 1, name: 'DUB KICK', dataType: 'sol-voyager-hp', mixer: { volume: 80, pan: 0, mute: false, solo: false },
        mappingModules: { delay: { enabled: true, time: '1/8D', feedback: 60, mix: 50 }, reverb: { enabled: true, mode: 'conv', irId: 'deep_space', preDelay: 18, decay: 2.8, size: 60, lowCut: 150, mix: 30 } } },
      { id: 2, toneIndex: 2, name: 'SPATIAL PERC', dataType: 'cosmo-m31-hi', mixer: { volume: 72, pan: 0, mute: false, solo: false },
        mappingModules: { pan: { enabled: true, spread: 60, mode: 'orbit', depth: 70, soundShaper: shaper({ enabled: true, preset: 'free', stepDiv: '1/8', contour: 'pluck', rate: 0.3, depth: 0.7 }) }, delay: { enabled: true, time: '1/4', feedback: 55, mix: 45 } } },
      { id: 3, toneIndex: 3, name: 'DUB CHORD', dataType: 'exo-wasp12b', mixer: { volume: 68, pan: -15, mute: false, solo: false },
        mappingModules: { filter: { enabled: true, mode: 'lowpass', cutoff: 1400, resonance: 2 }, delay: { enabled: true, time: '1/8D', feedback: 65, mix: 55 } } },
      { id: 4, toneIndex: 4, name: 'PULSAR STAB', dataType: 'psr-b1913', mixer: { volume: 70, pan: 10, mute: false, solo: false },
        mappingModules: { density: { enabled: true, rate: 4, soundShaper: shaper({ enabled: true, preset: 'offbeat', stepDiv: '1/8', contour: 'pluck', rate: 0.4, depth: 0.8 }) }, pan: { enabled: true, spread: 40, mode: 'orbit', depth: 50 } } },
    ],
  },
};
