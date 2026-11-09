export const PITCH_FLOOR_HZ = 20;
export const PITCH_CEIL_HZ = 12000;

export const PRESETS = {
  SUB: { minHz: 20, maxHz: 80 },
  BAS: { minHz: 80, maxHz: 320 },
  MID: { minHz: 320, maxHz: 1280 },
  HI: { minHz: 1280, maxHz: 5120 },
};
export const PRESET_KEYS = ['SUB', 'BAS', 'MID', 'HI'];

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const centerHz = (minHz, maxHz) => Math.sqrt(minHz * maxHz);
export const spanOctaves = (minHz, maxHz) => Math.log2(maxHz / minHz);

export const fromCenterSpan = (center, span) => ({
  minHz: center / Math.pow(2, span / 2),
  maxHz: center * Math.pow(2, span / 2),
});

export const closestPreset = (minHz, maxHz) => {
  const c = Math.log(centerHz(minHz, maxHz));
  const dist = (k) => Math.abs(Math.log(centerHz(PRESETS[k].minHz, PRESETS[k].maxHz)) - c);
  return PRESET_KEYS.reduce((best, k) => (dist(k) < dist(best) ? k : best), 'SUB');
};

const LOG_SPAN = Math.log(PITCH_CEIL_HZ / PITCH_FLOOR_HZ);
export const hzToPct = (hz) => clamp(Math.log(hz / PITCH_FLOOR_HZ) / LOG_SPAN, 0, 1);
export const pctToHz = (p) => PITCH_FLOOR_HZ * Math.exp(clamp(p, 0, 1) * LOG_SPAN);

export const fmtHz = (hz) => (hz >= 1000 ? `${(hz / 1000).toFixed(2)} kHz` : `${Math.round(hz)} Hz`);
