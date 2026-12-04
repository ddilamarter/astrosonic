// Canonical registry of per-dataset telemetry vectors and factory modulation presets.
// Keyed by track `dataType`. Seeds default `modulationMatrix` shapes for new/reset tracks (store); Amalgamation Lab UI retired.
import { loadStockDataset } from '../data/telemetryLoader.js';

export const DATASET_VECTORS = {
  'pulsar-vela': {
    displayName: 'Vela Pulsar',
    vectors: [
      { id: 'pulse-profile', label: 'Pulse Profile (Dirac Train)', scopeType: 'spikes' },
      { id: 'beam-sweep', label: 'Beam Sweep Angle (Rotational Phase)', scopeType: 'saw' },
    ],
    defaultMatrix: {
      telemetry: {
        vectorId: 'pulse-profile',
        slew: 12,
        polarity: 'norm',
        targets: [
          { id: 't1', dest: '09 RHYTHM Gate', depth: 80, muted: false },
          { id: 't2', dest: '05 FLT Cutoff', depth: 60, muted: false },
        ],
      },
      lfo1: {
        rate: '1/8 bar',
        waveform: 'Sine',
        polarity: 'norm',
        targets: [{ id: 'l1', dest: '08 PAN Offset', depth: 40, muted: false }],
      },
      lfo2: { rate: '1/4 bar', waveform: 'Random S&H', slew: 10, targets: [] },
      macro: { cycle: '4 bars', shape: 'Ramp Up', targets: [] },
    },
  },
  'exo-kepler': {
    displayName: 'Kepler Transit',
    vectors: [
      { id: 'flux-dip', label: 'Transit Light Curve (Normalized Flux)', scopeType: 'dip' },
      { id: 'ingress-slope', label: 'Ingress / Egress Velocity', scopeType: 'slope' },
    ],
    defaultMatrix: {
      telemetry: {
        vectorId: 'flux-dip',
        slew: 45,
        polarity: 'norm',
        targets: [
          { id: 't1', dest: '05 FLT Cutoff', depth: 45, muted: false },
          { id: 't2', dest: '04 RVB Space', depth: 70, muted: false },
        ],
      },
      lfo1: {
        rate: '1/2 bar',
        waveform: 'Sine',
        polarity: 'norm',
        targets: [{ id: 'l1', dest: '08 PAN Offset', depth: -30, muted: false }],
      },
      lfo2: { rate: '1/8 bar', waveform: 'Random S&H', slew: 15, targets: [] },
      macro: { cycle: '8 bars', shape: 'Ramp Up', targets: [] },
    },
  },
  'gw-binary': {
    displayName: 'Gravitational Wave Chirp',
    vectors: [
      { id: 'strain-amp', label: 'Strain Amplitude (Chirp)', scopeType: 'chirp' },
      { id: 'freq-trajectory', label: 'Frequency Trajectory (Sweep)', scopeType: 'ramp' },
    ],
    defaultMatrix: {
      telemetry: {
        vectorId: 'strain-amp',
        slew: 20,
        polarity: 'norm',
        targets: [
          { id: 't1', dest: '02 PIT Detune', depth: 65, muted: false },
          { id: 't2', dest: '06 OVD Drive', depth: 50, muted: false },
        ],
      },
      lfo1: { rate: '1 bar', waveform: 'Triangle', polarity: 'norm', targets: [] },
      lfo2: { rate: '1/4 bar', waveform: 'Noise', slew: 5, targets: [] },
      macro: { cycle: '2 bars', shape: 'Ramp Up', targets: [] },
    },
  },
};

// Registry stock target category -> vector registry entry (other categories use the generic fallback below).
const CATEGORY_VECTOR_IDS = {
  'pulsars-magnetars': 'pulsar-vela',
  'gravitational-waves': 'gw-binary',
  'exoplanet-transits': 'exo-kepler',
};

// Catalog dataset ids that share a registry entry (the LIGO catalog ids resolve to 'gw-binary').
const DATASET_ALIASES = {
  'ligo-chirp': 'gw-binary',
  'ligo-neutron': 'gw-binary',
  'ligo-gw190412': 'gw-binary',
  'ligo-gw190521': 'gw-binary',
};

// Fallback helper for unknown/custom datasets
export function getDatasetVectorConfig(dataType) {
  return (
    DATASET_VECTORS[dataType] ||
    DATASET_VECTORS[DATASET_ALIASES[dataType]] ||
    DATASET_VECTORS[CATEGORY_VECTOR_IDS[loadStockDataset(dataType)?.category]] || {
      displayName: 'Celestial Telemetry',
      vectors: [{ id: 'primary-flux', label: 'Normalized Telemetry Stream', scopeType: 'dip' }],
      defaultMatrix: DATASET_VECTORS['pulsar-vela'].defaultMatrix,
    }
  );
}
