// Deterministic synthetic telemetry for the StagingBay vault (no network, no randomness).
import { DEFAULT_PARAMS } from './sanitizerDsp.js';

const N = 240;

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function series(fn) {
  return Array.from({ length: N }, (_, i) => fn(i));
}

function wave(seed, { base, amp, period, noise, spikes = 0 }) {
  const rnd = seeded(seed);
  return series((i) => {
    let v = base + amp * Math.sin((i / period) * Math.PI * 2) + (rnd() - 0.5) * noise;
    if (spikes && i % Math.floor(N / spikes) === 7) v += amp * 8;
    return v;
  });
}

function stepped(seed) {
  const rnd = seeded(seed);
  let level = 3;
  return series((i) => {
    if (i % 12 === 0) level = Math.max(0, Math.min(9, level + Math.round((rnd() - 0.5) * 4)));
    return level;
  });
}

export const FACTORY_ASSETS = [
  { id: 'fac-1', name: 'showroom_signal_alpha', source: 'Showroom ROM', category: 'Showroom', column: 'speed_km_s', columns: { speed_km_s: wave(11, { base: 420, amp: 60, period: 60, noise: 20 }) } },
  { id: 'fac-2', name: 'showroom_signal_beta', source: 'Showroom ROM', category: 'Showroom', column: 'bz_nT', columns: { bz_nT: wave(23, { base: 0, amp: 6, period: 40, noise: 3 }) } },
  { id: 'fac-3', name: 'showroom_steps_gamma', source: 'Showroom ROM', category: 'Steps', column: 'kp', columns: { kp: stepped(31) } },
  { id: 'fac-4', name: 'showroom_signal_delta', source: 'Showroom ROM', category: 'Showroom', column: 'density', columns: { density: wave(47, { base: 6, amp: 3, period: 90, noise: 1.5 }) } },
  { id: 'fac-5', name: 'showroom_spiked_epsilon', source: 'Showroom ROM', category: 'Spiked', column: 'flux', columns: { flux: wave(59, { base: 2, amp: 1, period: 120, noise: 0.4, spikes: 3 }) } },
  { id: 'fac-6', name: 'showroom_counts_zeta', source: 'Showroom ROM', category: 'Counts', column: 'counts', columns: { counts: wave(71, { base: 6500, amp: 150, period: 30, noise: 80 }) } }
];

function nullify(values, every) {
  return values.map((v, i) => (i % every === 5 ? null : v));
}

export function makeCustomAssets() {
  const protonSpeed = wave(83, { base: 400, amp: 50, period: 50, noise: 25, spikes: 4 });
  return [
    {
      id: 'cus-1',
      name: 'showroom_plasma_run',
      source: 'Showroom CSV',
      columns: {
        channel_a: nullify(protonSpeed, 40),
        channel_b: wave(97, { base: 5, amp: 2.5, period: 70, noise: 1 }),
        channel_flat: series(() => 100000),
        channel_steps: stepped(101)
      }
    },
    {
      id: 'cus-2',
      name: 'showroom_sensor_sweep',
      source: 'User CSV',
      columns: {
        bx_gsm: wave(109, { base: 0, amp: 4, period: 35, noise: 2 }),
        by_gsm: wave(113, { base: 1, amp: 5, period: 55, noise: 2 }),
        dead_probe: series(() => 0)
      }
    }
  ].map((a) => ({
    ...a,
    isDraft: false,
    isNew: false,
    modifiedAt: new Date().toISOString().slice(0, 10),
    draftParams: null,
    params: { ...DEFAULT_PARAMS, column: Object.keys(a.columns)[0] }
  }));
}

/** Synthetic sample used when "+ UPLOAD CSV" opens the bench before a file is chosen. */
export function makeStagedUpload(counter) {
  const columns = {
    sample_signal: wave(131 + counter, { base: 50, amp: 20, period: 45, noise: 6, spikes: 2 }),
    sample_steps: stepped(137 + counter),
    sample_flatline: series(() => 42)
  };
  return {
    id: `upl-${counter}`,
    name: `upload_${counter}.csv`,
    source: 'User CSV',
    columns,
    isDraft: true,
    isNew: true,
    draftParams: { ...DEFAULT_PARAMS, column: 'sample_signal' },
    params: { ...DEFAULT_PARAMS, column: 'sample_signal' }
  };
}
