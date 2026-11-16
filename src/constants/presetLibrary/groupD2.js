// Factory presets 21-24: STEM audification, risers, overdriven interference and cinematic Foley hits.
import { shaper } from './helpers.js';

export const GROUP_D2_PRESETS = {
  '21-radio-telemetry-geiger': {
    id: '21-radio-telemetry-geiger',
    name: '21 Radio Telemetry Geiger',
    globalTransport: { bpm: 96, totalBars: 4, scale: 'cMinorPent', masterVolume: 85 },
    masterBus: { masterLimiterMode: 'clean' },
    tracks: [
      { id: 1, toneIndex: 1, name: 'RAW CLICKS', dataType: 'psr-crab', mixer: { volume: 85, pan: 0, mute: false, solo: false },
        dataSculpting: { slew: { enabled: false, amount: 0 }, invert: false, timeStretch: { enabled: false, factor: 1 } },
        mappingModules: { pitch: { enabled: false, register: 0, depth: 50 }, filter: { enabled: true, mode: 'highpass', cutoff: 800, resonance: 1 }, density: { enabled: false, rate: 2 }, reverb: { enabled: false, mix: 0 } } },
    ],
  },

  '22-wormhole-riser': {
    id: '22-wormhole-riser',
    name: '22 Wormhole Riser',
    globalTransport: { bpm: 120, totalBars: 4, scale: 'cMinorPent', masterVolume: 84 },
    masterBus: { masterLimiterMode: 'warm' },
    tracks: [
      { id: 1, toneIndex: 1, name: 'WORMHOLE RISER', dataType: 'gw-200115', mixer: { volume: 80, pan: 0, mute: false, solo: false },
        mappingModules: {
          pitch: { enabled: true, register: 1, depth: 80, glide: 200, glideMode: 'glide', soundShaper: shaper({ enabled: true, preset: 'free', stepDiv: '1/4', contour: 'swell', rate: 0.1, depth: 1 }) },
          filter: { enabled: true, mode: 'highpass', cutoff: 200, cutoffHigh: 6000, resonance: 4, soundShaper: shaper({ enabled: true, preset: 'free', stepDiv: '1/4', contour: 'swell', rate: 0.25, depth: 1 }) },
        } },
    ],
  },

  '23-sunspot-shortwave': {
    id: '23-sunspot-shortwave',
    name: '23 Sunspot Shortwave',
    globalTransport: { bpm: 100, totalBars: 4, scale: 'cMinorPent', masterVolume: 82 },
    masterBus: { masterLimiterMode: 'brickwall' },
    tracks: [
      { id: 1, toneIndex: 1, name: 'SHORTWAVE', dataType: 'sol-cycle24', mixer: { volume: 78, pan: 0, mute: false, solo: false },
        mappingModules: { overdrive: { enabled: true, mode: 'silicon', drive: 60 }, filter: { enabled: true, mode: 'bandpass', cutoff: 1400, resonance: 6 }, density: { enabled: true, rate: 6 } } },
    ],
  },

  '24-cosmic-ray-impact': {
    id: '24-cosmic-ray-impact',
    name: '24 Cosmic Ray Impact',
    globalTransport: { bpm: 110, totalBars: 2, scale: 'cMinorPent', masterVolume: 86 },
    masterBus: { masterLimiterMode: 'clean' },
    tracks: [
      { id: 1, toneIndex: 1, name: 'COSMIC HIT', dataType: 'gw-170817', mixer: { volume: 90, pan: 0, mute: false, solo: false },
        dataSculpting: { slew: { enabled: true, amount: 0 }, invert: false, timeStretch: { enabled: false, factor: 1 } },
        mappingModules: { pitch: { enabled: true, register: -2, glide: 0, glideMode: 'glide', depth: 50 }, overdrive: { enabled: true, mode: 'silicon', drive: 25 }, reverb: { enabled: true, mode: 'conv', irId: 'deep_space', preDelay: 6, decay: 4.5, size: 80, lowCut: 150, mix: 60 } } },
    ],
  },
};
