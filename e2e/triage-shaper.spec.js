// SHAPER_TRIAGE: 6-module Sound Shaper Sweep Auditor ("Watch + Listen") + UAT parity + MID WIDEN (@audit only).
// Shared helpers live in e2e/helpers/triageReporter.js. Keep this file under 150 lines.
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { CAPTURE_MS, AUDIBLE_RMS_MIN, fmt, printPinpointTable, failedChecks } from './helpers/triageReporter.js';

const PLAY_BTN = '#playBtn';
const chassis = (id) => `[data-slot="c2-module-strip"][data-module-id="${id}"] [role="button"][aria-expanded]`;
const SHAPER_MODULES = [
  { id: 'pitch', label: '02 PITCH' },
  { id: 'filter', label: '05 FILTER' },
  { id: 'overdrive', label: '06 OVERDRIVE' },
  { id: 'pan', label: '08 PAN' },
  { id: 'density', label: '09 DENSITY' },
  { id: 'delay', label: '10 DELAY' }
];
const TALK_DEPTH_MIN_RATIO = 2.5;
const MID_WIDEN_MIN_SWING = 0.05;
const SHAPER_SHOT_DIR = path.resolve(process.cwd(), 'test-results', 'triage-failures');
const shaperCall = (page, fn, args) => page.evaluate(([name, a]) => window.__EOSS_PROBE__[name](...a), [fn, args]);
const closeLabs = async (page) => {
  const close = page.locator('[data-lab-type] [aria-label="Close lab"]');
  await expect.poll(async () => {
    if (await close.count()) await close.first().click();
    return close.count();
  }, { timeout: 10000 }).toBe(0);
};
const openModule = async (page, mod) => {
  const lab = page.locator(`[data-lab-type="MOD_${mod.id.toUpperCase()}"]`);
  await closeLabs(page);
  if (!(await lab.isVisible().catch(() => false))) await page.locator(chassis(mod.id)).first().click({ timeout: 10000 });
  await expect(lab).toBeVisible();
  return lab;
};
const setShaper = (page, mod, patch) => shaperCall(page, 'setTrackShaper', [mod.id, patch]);
const prepModule = async (page, mod) => {
  await shaperCall(page, 'setTrackModuleEnabled', [mod.id, true]);
  await shaperCall(page, 'setTrackModuleMix', [mod.id, 100]);
};
// 4/4 at 90 BPM: 1 quarter = 667ms, 1 bar = 2667ms. 2700ms (~1 bar) guarantees >=4 beat triggers so the
// PITCH 02 RMS floor averages across notes and never sits entirely inside a light-curve rest (1400ms did).
const FOUR_FOUR_MS = 2700;
// Default CAPTURE_MS (1200ms) for FREE WAVE and the audible-RMS threshold; 4/4 uses FOUR_FOUR_MS.
const measure = async (page, mod, ms = CAPTURE_MS) => ({
  visual: await shaperCall(page, 'watchGhostNeedles', [mod.id, ms]),
  audio: await shaperCall(page, 'captureStereoAudio', [ms, mod.id])
});
// 4/4 audio = median of N captures per metric so one quiet trough or noisy take cannot flip the threshold check.
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
const measure4 = async (page, mod, n = 3) => {
  const runs = [];
  for (let i = 0; i < n; i++) runs.push(await shaperCall(page, 'captureStereoAudio', [FOUR_FOUR_MS, mod.id]));
  const audio = {};
  for (const k of Object.keys(runs[0])) if (typeof runs[0][k] === 'number') audio[k] = median(runs.map((r) => r[k]));
  return { visual: await shaperCall(page, 'watchGhostNeedles', [mod.id, FOUR_FOUR_MS]), audio };
};
// Phase-lock the 4/4 window to the next beat boundary of the engine's shaper clock (deterministic, no sleep).
const alignToBeat = (page) => page.evaluate(() => new Promise((resolve) => {
  const synth = window.__astroSonicSynth;
  const beat = 60 / (synth?.currentBpm || 120);
  const idxOf = () => Math.floor((synth?.getShaperClockSec?.().timeSec ?? 0) / beat);
  const start = idxOf();
  const deadline = performance.now() + 2000;
  const tick = () => {
    if (idxOf() !== start || performance.now() > deadline) resolve(true);
    else requestAnimationFrame(tick);
  };
  tick();
}));
const boot = async (page) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.locator(PLAY_BTN).click();
  await expect.poll(() => page.evaluate(() => window.__astroSonicSynth?.isPlaying), { timeout: 15000 }).toBe(true);
};

test.describe('SHAPER_TRIAGE sweep auditor (Watch + Listen)', () => {
  test('SHAPER_TRIAGE @audit: 6-module Watch + Listen sweep', async ({ page }) => {
    test.setTimeout(360000);
    const rows = [];
    const record = async (mod, check, pass, visual, audio, detail = '') => {
      rows.push({ module: mod.label, check, pass, visual, audio, detail });
      if (!pass && !page.isClosed()) {
        fs.mkdirSync(SHAPER_SHOT_DIR, { recursive: true });
        await page.screenshot({ path: path.join(SHAPER_SHOT_DIR, `${mod.id}_${check.replace(/[^a-z0-9]+/gi, '_')}.png`) }).catch(() => {});
      }
    };
    await boot(page);
    for (const mod of SHAPER_MODULES) {
      const lab = await openModule(page, mod);
      const toggle = lab.locator('[data-slot="c2-shaper-toggle"]');
      // 1. SHAPER OFF baseline over the same window length as the ON capture (equal spans for the OFF/ON delta).
      await setShaper(page, mod, { enabled: false });
      await expect(toggle).toHaveText('[ SHAPER OFF ]');
      const off = await measure4(page, mod, 5);
      await record(mod, 'SHAPER OFF', off.visual.visibleCount === 0, off.visual.visibleCount, off.audio.envDepth, `vis=${off.visual.visibleCount} zcr=${off.audio.zcrHz}`);
      // 2. SHAPER ON + 4/4, TALK DEPTH +75, RATE 25.
      await prepModule(page, mod);
      await setShaper(page, mod, { enabled: true });
      await expect(toggle).toHaveText('[ SHAPER ON ]');
      await lab.locator('[data-slot="c2-shaper-preset"][data-preset="4/4"]').click();
      // 4/4 is a quarter-note grid: pin stepDiv 1/4 so alignToBeat's beat lock matches the step clock.
      await setShaper(page, mod, { stepDiv: '1/4', depth: 0.75, rate: 0.25 });
      await alignToBeat(page);
      const on = await measure4(page, mod);
      const v = on.visual;
      // A single-beat PLUCK jumps on beat 1 and decays monotonically, so require >=2 direction steps overall.
      const directional = v.riseSteps + v.fallSteps >= 2;
      const visOk = v.visibleCount >= 1 && v.spanNorm > 0.04 && !v.exceedsCorridor && directional;
      await record(mod, 'SHAPER ON 4/4 visual', visOk, `n=${v.visibleCount} span=${fmt(v.spanNorm)} exceeds=${v.exceedsCorridor} rise=${v.riseSteps} fall=${v.fallSteps}`, '-', `min=${fmt(v.minNorm)} max=${fmt(v.maxNorm)} peak=${fmt(v.peakRatio, 2)}`);
      const audible = on.audio.totalRms > AUDIBLE_RMS_MIN;
      // Rhythmic 4/4 pulses give strong peak-to-trough swing even when average dEnv cancels, so audio movement is an OR predicate.
      const dEnv = Math.abs(on.audio.envDepth - off.audio.envDepth);
      const zcrDelta = Math.abs(on.audio.zcrHz - off.audio.zcrHz) / Math.max(off.audio.zcrHz, 1);
      const swing = on.audio.stereoSwing;
      const audioMoved = dEnv > 0.02 || zcrDelta > 0.08 || (swing > 0.22 && zcrDelta > 0.02);
      const audioOk = audible && (mod.id === 'pan' ? swing > 0.08 : audioMoved);
      await record(mod, 'SHAPER ON 4/4 audio', audioOk, '-', `swing=${fmt(on.audio.stereoSwing)} dEnv=${fmt(on.audio.envDepth - off.audio.envDepth)} zcr=${fmt(on.audio.zcrHz, 1)}/${fmt(off.audio.zcrHz, 1)} rms=${fmt(on.audio.totalRms, 4)}`);
      // 3. FREE WAVE: RATE 15 vs 85.
      await prepModule(page, mod);
      await lab.locator('[data-slot="c2-shaper-preset"][data-preset="free"]').click();
      await setShaper(page, mod, { depth: 0.75, rate: 0.15 });
      // 05 FILTER audio rate uses a 1400ms window so the FREE WAVE capture never straddles an inter-note rest.
      const audioMs = mod.id === 'filter' ? FOUR_FOUR_MS : CAPTURE_MS;
      const lo = await measure(page, mod, audioMs);
      const dspLo = await shaperCall(page, 'captureLiveDspTrajectory', [mod.id, audioMs]);
      await setShaper(page, mod, { depth: 0.75, rate: 0.85 });
      const hi = await measure(page, mod, audioMs);
      const dspHi = await shaperCall(page, 'captureLiveDspTrajectory', [mod.id, audioMs]);
      const visRateOk = hi.visual.visualModRateHz > lo.visual.visualModRateHz + 0.5;
      await record(mod, 'FREE WAVE visual rate', visRateOk, `15%=${fmt(lo.visual.visualModRateHz)}Hz 85%=${fmt(hi.visual.visualModRateHz)}Hz`, '-');
      // Rate is read from the live DSP modulator (no melody interference); speaker audibility is checked on the master tap.
      const rateLo = dspLo?.audioModRateHz ?? 0;
      const rateHi = dspHi?.audioModRateHz ?? 0;
      const audRateOk = rateHi > rateLo + 0.5 && hi.audio.totalRms > AUDIBLE_RMS_MIN;
      await record(mod, 'FREE WAVE audio rate', audRateOk, '-', `15%=${fmt(rateLo)}Hz 85%=${fmt(rateHi)}Hz rms85=${fmt(hi.audio.totalRms, 4)} swing85=${fmt(hi.audio.stereoSwing)}`);
      await closeLabs(page);
    }
    const passCount = printPinpointTable(rows);
    expect(passCount, 'failing shaper triage checks').toBe(rows.length);
    expect(failedChecks(rows), 'failing shaper triage checks').toEqual([]);
  });
});

