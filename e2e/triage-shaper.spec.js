// SHAPER_TRIAGE: 6-module Sound Shaper Sweep Auditor ("Watch + Listen") + UAT parity + MID WIDEN (@audit only).
// Shared helpers live in e2e/helpers/triageReporter.js. Keep this file under 150 lines.
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { CAPTURE_MS, AUDIBLE_RMS_MIN, fmt, printPinpointTable, failedChecks } from './helpers/triageReporter.js';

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
  // 10 DELAY dub-throw: mix 50 keeps targetMix = mix + mod*0.65*mix in range (0.50 -> 0.74) instead of clamping at 1.0.
  await shaperCall(page, 'setTrackModuleMix', [mod.id, mod.id === 'delay' ? 50 : 100]);
};
// 4/4 at 90 BPM: 1 bar = 2667ms; 2700ms (~1 bar) guarantees >=4 beat triggers, never sampling inside a rest.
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
  for (let i = 0; i < n; i++) { await settleAndAlign(page); runs.push(await shaperCall(page, 'captureStereoAudio', [FOUR_FOUR_MS, mod.id])); }
  const audio = {};
  for (const k of Object.keys(runs[0])) if (typeof runs[0][k] === 'number') audio[k] = median(runs.map((r) => r[k]));
  return { visual: await shaperCall(page, 'watchGhostNeedles', [mod.id, FOUR_FOUR_MS]), audio };
};
// Wait isPlaying, let the 120ms MIX_REGEN debounce + rAF flushRegen settle (220ms), then phase-lock to a real beat edge.
const settleAndAlign = async (page) => {
  await expect.poll(() => page.evaluate(() => window.__astroSonicSynth?.isPlaying === true), { timeout: 15000 }).toBe(true);
  const advanced = await page.evaluate(() => new Promise((resolve) => {
    const synth = window.__astroSonicSynth;
    const beat = 60 / (synth?.currentBpm || 120);
    const idxOf = () => Math.floor((synth?.getShaperClockSec?.().timeSec ?? 0) / beat);
    const deadline = performance.now() + 3000;
    setTimeout(() => {
      const start = idxOf();
      const tick = () => idxOf() !== start ? resolve(true) : performance.now() > deadline ? resolve(false) : requestAnimationFrame(tick);
      tick();
    }, 220);
  }));
  expect(advanced, 'shaper clock must advance across a beat boundary').toBe(true);
};
const resetModule = async (page, mod) => {
  await setShaper(page, mod, { enabled: false });
  await shaperCall(page, 'setTrackModuleEnabled', [mod.id, false]);
  await shaperCall(page, 'setTrackModuleMix', [mod.id, 100]);
};
const boot = async (page) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  // Boot default session (real key from FACTORY_GLOBAL_PRESETS; '01-andromeda-saxophone' was removed with the 26-preset conversion).
  await page.locator('[data-slot="c0-preset-select"]').selectOption('01-battlefield-crackle');
  for (const m of SHAPER_MODULES) await resetModule(page, m);
  // Transport is the global Spacebar toggle (App.jsx). Blur any focused control first so Space is not swallowed.
  await page.evaluate(() => document.activeElement?.blur?.());
  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(() => window.__astroSonicSynth?.isPlaying === true), { timeout: 15000 }).toBe(true);
  await settleAndAlign(page);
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
      await settleAndAlign(page);
      await setShaper(page, mod, { enabled: true });
      await expect(toggle).toHaveText('[ SHAPER ON ]');
      await lab.locator('[data-slot="c2-shaper-preset"][data-preset="4/4"]').click();
      // 4/4 is a quarter-note grid: pin stepDiv 1/4 so alignToBeat's beat lock matches the step clock.
      await setShaper(page, mod, { stepDiv: '1/4', depth: 0.75, rate: 0.25 });
      await settleAndAlign(page);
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
      // Overdrive: saturation compresses linear envDepth while modulating harmonics, so spectral relZcrDepth also counts.
      const dRelZcr = Math.abs((on.audio.relZcrDepth ?? 0) - (off.audio.relZcrDepth ?? 0));
      // 10 DELAY dub-throw: wet/feedback modulates the echo tail (no envelope or ZCR jump), so spectral relZcrDepth and
      // the echo-tail RMS delta (on.totalRms vs off.totalRms) are the audible signature.
      const dTail = Math.abs((on.audio.totalRms ?? 0) - (off.audio.totalRms ?? 0)) / Math.max(off.audio.totalRms ?? 0, 1e-6);
      // Echo-tail check: the live targetFeedback tap is absent with SHAPER OFF and moves with SHAPER ON 4/4 (additive OR branch).
      const dlyTap = mod.id === 'delay' ? await shaperCall(page, 'captureLiveDspTrajectory', [mod.id, FOUR_FOUR_MS]) : null;
      const echoTapOn = (dlyTap?.sampleCount ?? 0) >= 3 && (dlyTap?.dspSpan ?? 0) > 0.05;
      const audioMoved = dEnv > 0.02 || zcrDelta > 0.08 || (swing > 0.22 && zcrDelta > 0.02)
        || (mod.id === 'overdrive' && (dRelZcr > 0.04 || (on.audio.relZcrDepth ?? 0) > 0.12))
        || (mod.id === 'delay' && (dRelZcr > 0.05 || dTail > 0.05 || echoTapOn));
      const audioOk = audible && (mod.id === 'pan' ? swing > 0.08 : audioMoved);
      await record(mod, 'SHAPER ON 4/4 audio', audioOk, '-', `swing=${fmt(on.audio.stereoSwing)} dEnv=${fmt(on.audio.envDepth - off.audio.envDepth)} zcr=${fmt(on.audio.zcrHz, 1)}/${fmt(off.audio.zcrHz, 1)} relZcr=${(on.audio.relZcrDepth ?? 0).toFixed(3)} rms=${fmt(on.audio.totalRms, 4)}`);
      // 3. FREE WAVE: RATE 15 vs 85.
      await prepModule(page, mod);
      await settleAndAlign(page);
      await lab.locator('[data-slot="c2-shaper-preset"][data-preset="free"]').click();
      await setShaper(page, mod, { depth: 0.75, rate: 0.15 });
      const lo = await measure(page, mod, FOUR_FOUR_MS);
      const dspLo = await shaperCall(page, 'captureLiveDspTrajectory', [mod.id, FOUR_FOUR_MS]);
      await setShaper(page, mod, { depth: 0.75, rate: 0.85 });
      const hi = await measure(page, mod, FOUR_FOUR_MS);
      const dspHi = await shaperCall(page, 'captureLiveDspTrajectory', [mod.id, FOUR_FOUR_MS]);
      const visRateOk = hi.visual.visualModRateHz > lo.visual.visualModRateHz + 0.5;
      await record(mod, 'FREE WAVE visual rate', visRateOk, `15%=${fmt(lo.visual.visualModRateHz)}Hz 85%=${fmt(hi.visual.visualModRateHz)}Hz`, '-');
      // Rate is read from the live DSP modulator (no melody interference); speaker audibility is checked on the master tap.
      const rateLo = dspLo?.audioModRateHz ?? 0;
      const rateHi = dspHi?.audioModRateHz ?? 0;
      const audRateOk = rateHi > rateLo + 0.5 && hi.audio.totalRms > AUDIBLE_RMS_MIN;
      await record(mod, 'FREE WAVE audio rate', audRateOk, '-', `15%=${fmt(rateLo)}Hz 85%=${fmt(rateHi)}Hz rms85=${fmt(hi.audio.totalRms, 4)} swing85=${fmt(hi.audio.stereoSwing)}`);
      // Reset shaper + module state so the next module's SHAPER OFF baseline is uncontaminated.
      await resetModule(page, mod);
      await closeLabs(page);
      await settleAndAlign(page);
    }
    const passCount = printPinpointTable(rows);
    expect(passCount, 'failing shaper triage checks').toBe(rows.length);
    expect(failedChecks(rows), 'failing shaper triage checks').toEqual([]);
  });
});

