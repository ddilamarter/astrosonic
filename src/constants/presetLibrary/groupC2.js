// Factory presets 13-16: 16-bar evolving soundscapes.
import { tgt } from './helpers.js';

export const GROUP_C2_PRESETS = {
  '13-voyager-heliopause-16-bar': {
    id: '13-voyager-heliopause-16-bar',
    name: '13 Voyager Heliopause (16-Bar)',
    globalTransport: { bpm: 72, totalBars: 16, scale: 'fLydian', masterVolume: 76 },
    masterBus: { masterLimiterMode: 'clean' },
    tracks: [
      { id: 1, toneIndex: 1, name: 'HELIO DRIFT', dataType: 'sol-voyager-hp', mixer: { volume: 78, pan: 0, mute: false, solo: false },
        mappingModules: { pan: { enabled: true, spread: 70, mode: 'orbit', depth: 60 }, reverb: { enabled: true, mode: 'conv', irId: 'deep_space', preDelay: 25, decay: 3.5, size: 70, lowCut: 150, mix: 35 } } },
      { id: 2, toneIndex: 2, name: 'CMB BED', dataType: 'cosmo-cmb', mixer: { volume: 70, pan: 0, mute: false, solo: false },
        mappingModules: { filter: { enabled: true, mode: 'lowpass', cutoff: 1200, resonance: 1.5 }, pitch: { enabled: true, register: 0, snap: 100, depth: 40 }, reverb: { enabled: true, mode: 'conv', irId: 'nebula', preDelay: 20, decay: 3.0, size: 60, lowCut: 150, mix: 30 } } },
      { id: 3, toneIndex: 3, name: 'SATURN SHIMMER', dataType: 'res-saturn-f', mixer: { volume: 62, pan: -20, mute: false, solo: false },
        mappingModules: { delay: { enabled: true, time: '1/4', feedback: 45, mix: 35 }, pitch: { enabled: true, register: 1, snap: 80, depth: 30 } } },
    ],
  },

  '14-gravitational-lensing-16-bar': {
    id: '14-gravitational-lensing-16-bar',
    name: '14 Gravitational Lensing (16-Bar)',
    globalTransport: { bpm: 80, totalBars: 16, scale: 'cMinorPent', masterVolume: 80 },
    masterBus: { masterLimiterMode: 'warm' },
    tracks: [
      { id: 1, toneIndex: 1, name: 'COALESCE PITCH', dataType: 'gw-190521', mixer: { volume: 82, pan: 0, mute: false, solo: false },
        mappingModules: { pitch: { enabled: true, register: -1, depth: 60, glide: 200, glideMode: 'glide' }, filter: { enabled: true, mode: 'lowpass', cutoff: 180, cutoffHigh: 2400, resonance: 3, soundShaper: { enabled: true, preset: 'free', stepDiv: '1/4', contour: 'swell', rate: 0.1, depth: 1 } } } },
      { id: 2, toneIndex: 2, name: 'LENS PAD', dataType: 'exo-hd209458b', mixer: { volume: 70, pan: 10, mute: false, solo: false },
        mappingModules: { pitch: { enabled: true, glide: 200, glideMode: 'glide' }, filter: { enabled: true, mode: 'bandpass', cutoff: 600, cutoffHigh: 3000, resonance: 2 }, reverb: { enabled: true, mode: 'conv', irId: 'deep_space', preDelay: 20, decay: 3.0, size: 65, lowCut: 150, mix: 40 } },
        modulationMatrix: { telemetry: { vectorId: 'flux-dip', slew: 30, polarity: 'norm', targets: [tgt('t1', '05 FLT Cutoff', 60)] } } },
    ],
  },

  '15-nebula-drift-16-bar': {
    id: '15-nebula-drift-16-bar',
    name: '15 Nebula Drift (16-Bar)',
    globalTransport: { bpm: 76, totalBars: 16, scale: 'cMajorPent', masterVolume: 78 },
    masterBus: { masterLimiterMode: 'clean' },
    tracks: [
      { id: 1, toneIndex: 1, name: 'NEBULA SWELL', dataType: 'cosmo-hudf-z', mixer: { volume: 70, pan: 0, mute: false, solo: false },
        mappingModules: { pitch: { enabled: true, register: 0, depth: 40 } }, dataSculpting: { slew: { enabled: true, amount: 80 }, invert: false, timeStretch: { enabled: false, factor: 1 } } },
      { id: 2, toneIndex: 2, name: 'BLOOM', dataType: 'cosmo-m31-hi', mixer: { volume: 66, pan: 10, mute: false, solo: false },
        mappingModules: { reverb: { enabled: true, mode: 'conv', irId: 'nebula', preDelay: 30, decay: 4.2, size: 80, lowCut: 120, mix: 55 } }, dataSculpting: { slew: { enabled: true, amount: 90 }, invert: false, timeStretch: { enabled: false, factor: 1 } } },
    ],
  },

  '16-kuiper-belt-horizon-16-bar': {
    id: '16-kuiper-belt-horizon-16-bar',
    name: '16 Kuiper Belt Horizon (16-Bar)',
    globalTransport: { bpm: 84, totalBars: 16, scale: 'dDorian', masterVolume: 78 },
    masterBus: { masterLimiterMode: 'clean' },
    tracks: [
      { id: 1, toneIndex: 1, name: 'SPARSE ARP', dataType: 'res-earth-venus', mixer: { volume: 75, pan: -10, mute: false, solo: false },
        mappingModules: { pitch: { enabled: true, register: 1, snap: 100, depth: 60 }, density: { enabled: true, rate: 2, soundShaper: { enabled: true, preset: 'synco', stepDiv: '1/4', contour: 'pluck', rate: 0.5, depth: 0.5 } } } },
      { id: 2, toneIndex: 2, name: 'ICE ECHO', dataType: 'res-galilean', mixer: { volume: 62, pan: 15, mute: false, solo: false },
        mappingModules: { pitch: { enabled: true, snap: 100, register: 0 }, delay: { enabled: true, time: '1/4', feedback: 40, mix: 30 } } },
    ],
  },
};
