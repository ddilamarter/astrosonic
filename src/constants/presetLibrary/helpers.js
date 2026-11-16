// Shared builders for factory preset snapshots (consumed by presetLibrary/group*.js).

export const tgt = (id, dest, depth, muted = false) => ({ id, dest, depth, muted });

export const matrix = ({ telemetry, lfo1, lfo2, macro }) => ({ telemetry, lfo1, lfo2, macro });

// Sound Shaper strip defaults (mirrors createSoundShaper in useAppStore.js).
export const shaper = (overrides = {}) => ({
  enabled: false,
  preset: '4/4',
  stepDiv: '1/4',
  steps: [1, 0, 1, 0, 1, 0, 1, 0],
  contour: 'pluck',
  rate: 0.35,
  depth: 0.65,
  ...overrides,
});
