// Factory presets 17-20: warm pads, vocal formants, air-boosted shimmer and sub-harmonic beds.
import { tgt, shaper } from './helpers.js';

export const GROUP_D_PRESETS = {
  '17-orion-nebula-pad': {
    id: '17-orion-nebula-pad',
    name: '17 Orion Nebula Pad',
    globalTransport: { bpm: 96, totalBars: 8, scale: 'cMinorPent', masterVolume: 80 },
    masterBus: { masterLimiterMode: 'clean' },
    tracks: [
      { id: 1, toneIndex: 1, name: 'ORION PAD', dataType: 'cosmo-m31-hi', mixer: { volume: 75, pan: 0, tilt: 35, mute: false, solo: false },
        dataSculpting: { slew: { enabled: true, amount: 75 }, invert: false, timeStretch: { enabled: false, factor: 1 } },
        mappingModules: { pitch: { enabled: true, snap: 100, register: 0, depth: 35 }, reverb: { enabled: true, mode: 'conv', irId: 'nebula', preDelay: 20, decay: 3.0, size: 60, lowCut: 150, mix: 45 } } },
      { id: 2, toneIndex: 2, name: 'ORION SHEEN', dataType: 'cosmo-hudf-z', mixer: { volume: 60, pan: -15, tilt: 30, mute: false, solo: false },
        mappingModules: { pitch: { enabled: true, snap: 100, register: -1 }, reverb: { enabled: true, mode: 'conv', irId: 'nebula', preDelay: 22, decay: 3.2, size: 62, lowCut: 150, mix: 40 } } },
    ],
  },

  '18-andromeda-choir': {
    id: '18-andromeda-choir',
    name: '18 Andromeda Choir',
    globalTransport: { bpm: 92, totalBars: 8, scale: 'fLydian', masterVolume: 80 },
    masterBus: { masterLimiterMode: 'clean' },
    tracks: [
      { id: 1, toneIndex: 1, name: 'CHOIR FORMANT', dataType: 'cosmo-m87-jet', mixer: { volume: 75, pan: 0, mute: false, solo: false },
        mappingModules: { filter: { enabled: true, mode: 'bandpass', cutoff: 700, cutoffHigh: 2200, resonance: 4, soundShaper: shaper({ enabled: true, preset: 'offbeat', stepDiv: '1/4', steps: [0, 1, 0, 1, 0, 1, 0, 1], contour: 'swell', rate: 0.5, depth: 0.9 }) }, reverb: { enabled: true, mode: 'conv', irId: 'observatory', preDelay: 12, decay: 2.0, size: 40, lowCut: 150, mix: 25 } } },
      { id: 2, toneIndex: 2, name: 'CHOIR HARMONY', dataType: 'cosmo-cmb', mixer: { volume: 62, pan: 20, mute: false, solo: false },
        mappingModules: { filter: { enabled: true, mode: 'bandpass', cutoff: 900, cutoffHigh: 2600, resonance: 3.5 }, reverb: { enabled: true, mode: 'conv', irId: 'nebula', preDelay: 16, decay: 2.4, size: 50, lowCut: 150, mix: 20 } } },
    ],
  },

  '19-exoplanet-dawn': {
    id: '19-exoplanet-dawn',
    name: '19 Exoplanet Dawn',
    globalTransport: { bpm: 100, totalBars: 4, scale: 'cMajorPent', masterVolume: 80 },
    masterBus: { masterLimiterMode: 'clean' },
    tracks: [
      { id: 1, toneIndex: 1, name: 'DAWN SHIMMER', dataType: 'exo-kepler186f', mixer: { volume: 74, pan: 0, mute: false, solo: false },
        mappingModules: { eq: { enabled: true, topology: 'api', low: -1, lowMid: 0, mid: 0, highMid: 2, high: 5 }, reverb: { enabled: true, mode: 'conv', irId: 'observatory', preDelay: 10, decay: 1.6, size: 35, lowCut: 150, mix: 15 } } },
      { id: 2, toneIndex: 2, name: 'DAWN HARMONIC', dataType: 'exo-trappist1e', mixer: { volume: 66, pan: -15, mute: false, solo: false },
        mappingModules: { eq: { enabled: true, topology: 'api', low: 0, lowMid: 0, mid: 0, highMid: 1, high: 4 }, pitch: { enabled: true, register: 1, snap: 100, depth: 40 } } },
    ],
  },

  '20-dark-matter-sub-pad': {
    id: '20-dark-matter-sub-pad',
    name: '20 Dark Matter Sub-Pad',
    globalTransport: { bpm: 76, totalBars: 8, scale: 'cMinorPent', masterVolume: 82 },
    masterBus: { masterLimiterMode: 'warm' },
    tracks: [
      { id: 1, toneIndex: 1, name: 'SUB BED', dataType: 'cosmo-cmb', mixer: { volume: 78, pan: 0, tilt: 40, mute: false, solo: false },
        mappingModules: { pitch: { enabled: true, register: -2, depth: 30 }, pan: { enabled: true, spread: 80, mode: 'data', depth: 30 }, reverb: { enabled: true, mode: 'conv', irId: 'deep_space', preDelay: 20, decay: 3.0, size: 60, lowCut: 120, mix: 20 } } },
      { id: 2, toneIndex: 2, name: 'SUB HALO', dataType: 'gw-170817', mixer: { volume: 65, pan: 0, tilt: 45, mute: false, solo: false },
        mappingModules: { pitch: { enabled: true, register: -2 }, filter: { enabled: true, mode: 'lowpass', cutoff: 260, resonance: 1.5 }, pan: { enabled: true, spread: 90, mode: 'data', depth: 35 } } },
    ],
  },
};
