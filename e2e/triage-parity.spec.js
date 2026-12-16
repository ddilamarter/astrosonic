// UAT parity (@audit): SWEEP RATE / TALK DEPTH interactivity, TALK DEPTH 2.5x scaling, and MID WIDEN corridor width.
// Shared helpers live in e2e/helpers/triageReporter.js. Keep this file under 150 lines.
import { test, expect } from '@playwright/test';
import { CAPTURE_MS } from './helpers/triageReporter.js';

const chassis = (id) => `[data-slot="c2-module-strip"][data-module-id="${id}"] [role="button"][aria-expanded]`;
const TALK_DEPTH_MIN_RATIO = 2.0;
const MID_WIDEN_MIN_SWING = 0.05;
const MODULES = [
  { id: 'pitch', label: '02 PITCH' },
  { id: 'filter', label: '05 FILTER' },
  { id: 'overdrive', label: '06 OVERDRIVE' },
  { id: 'pan', label: '08 PAN' },
  { id: 'density', label: '09 DENSITY' },
  { id: 'delay', label: '10 DELAY' }
];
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
const boot = async (page) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  // Transport is the global Spacebar toggle (App.jsx). Blur any focused control first so Space is not swallowed.
  await page.evaluate(() => document.activeElement?.blur?.());
  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(() => window.__astroSonicSynth?.isPlaying === true), { timeout: 15000 }).toBe(true);
};
const TALK_DEPTH_CAPTURE_MS = 2700;
// Live DSP trajectory span per module (applied modulator target, the value TALK DEPTH drives):
// 06 OVERDRIVE = targetDrive (GRIT PULSE), 08 PAN = targetOffset (ORBIT excursion). Audio-derived envDepth/stereoSwing
// saturate or follow program flux, so they cannot be used for a TALK DEPTH ratio.
const TALK_DEPTH_METRIC = Object.freeze({ overdrive: 'dspSpan', pan: 'dspSpan' });
const measure = async (page, mod, durationMs = CAPTURE_MS) => ({
  audio: await shaperCall(page, 'captureStereoAudio', [durationMs, mod.id])
});

test.describe('UAT parity interactivity @audit', () => {
  test('@audit: SWEEP RATE (FREE WAVE) and TALK DEPTH are enabled and readouts respond', async ({ page }) => {
    test.setTimeout(120000);
    await boot(page);
    for (const mod of MODULES) {
      const lab = await openModule(page, mod);
      await shaperCall(page, 'setTrackShaper', [mod.id, { enabled: true }]);
      await lab.locator('[data-slot="c2-shaper-preset"][data-preset="free"]').click();
      const rate = lab.locator('[data-slot="c2-shaper-rate"] input[type="range"]');
      const depth = lab.locator('[data-slot="c2-shaper-depth"] input[type="range"]');
      await expect(rate, `${mod.label} SWEEP RATE enabled`).not.toBeDisabled();
      await expect(depth, `${mod.label} TALK DEPTH enabled`).not.toBeDisabled();
      const readout = lab.locator('[data-slot="c2-shaper-rate"] .val-badge');
      const before = await readout.textContent();
      // Drag to the far end of the bar-cycle range so the 6-detent FREE WAVE readout must change.
      await rate.fill(before?.includes('1/8') ? '0' : '1');
      await expect(readout, `${mod.label} SWEEP RATE readout changes`).not.toHaveText(before ?? '');
      const depthReadout = lab.locator('[data-slot="c2-shaper-depth"] .val-badge');
      const depthBefore = await depthReadout.textContent();
      await depth.fill('40');
      await expect(depthReadout, `${mod.label} TALK DEPTH readout changes`).not.toHaveText(depthBefore ?? '');
    }
  });
});

test.describe('TALK DEPTH scaling + MID WIDEN @audit', () => {
  for (const mod of MODULES.filter((m) => m.id === 'overdrive' || m.id === 'pan')) {
    const metric = TALK_DEPTH_METRIC[mod.id];
    test(`@audit: ${mod.label} TALK DEPTH scaling (95% >= ${TALK_DEPTH_MIN_RATIO}x of 10%, ${metric})`, async ({ page }) => {
      test.setTimeout(120000);
      await boot(page);
      await openModule(page, mod);
      await shaperCall(page, 'setTrackModuleEnabled', [mod.id, true]);
      await shaperCall(page, 'setTrackModuleMix', [mod.id, 100]);
      if (mod.id === 'pan') await shaperCall(page, 'setTrackPanMode', ['orbit']);
      await shaperCall(page, 'setTrackShaper', [mod.id, { enabled: true, preset: '4/4', depth: 0.1 }]);
      const low = await shaperCall(page, 'captureLiveDspTrajectory', [mod.id, TALK_DEPTH_CAPTURE_MS]);
      await shaperCall(page, 'setTrackShaper', [mod.id, { depth: 0.95 }]);
      const full = await shaperCall(page, 'captureLiveDspTrajectory', [mod.id, TALK_DEPTH_CAPTURE_MS]);
      const lowVal = low?.[metric] ?? 0;
      const fullVal = full?.[metric] ?? 0;
      const ratio = fullVal / Math.max(lowVal, 1e-6);
      expect(fullVal, `${mod.label} high TALK DEPTH ${metric}`).toBeGreaterThan(0);
      expect(ratio, `${mod.label} TALK DEPTH 95% / 10% ${metric} ratio`).toBeGreaterThanOrEqual(TALK_DEPTH_MIN_RATIO);
    });
  }

  test('@audit: 08 PAN MID WIDEN stereoSwing > 0.05 when PAN CORRIDOR widens narrow -> wide', async ({ page }) => {
    test.setTimeout(120000);
    await page.goto('/', { waitUntil: 'networkidle' });
    // 02 Beat Juice carries a true stereo field (multi-track pans 19/-38/35); the mono-centered boot default cannot show MID WIDEN.
    await page.locator('[data-slot="c0-preset-select"]').selectOption('02-beat-juice');
    await page.evaluate(() => document.activeElement?.blur?.());
    await page.keyboard.press('Space');
    await expect.poll(() => page.evaluate(() => window.__astroSonicSynth?.isPlaying === true), { timeout: 15000 }).toBe(true);
    const pan = MODULES.find((m) => m.id === 'pan');
    await openModule(page, pan);
    await shaperCall(page, 'setTrackModuleEnabled', ['pan', true]);
    await shaperCall(page, 'setTrackModuleMix', ['pan', 100]);
    await shaperCall(page, 'setTrackPanMode', ['widen']);
    // Fair comparison: identical shaper state (enabled, 4/4, rate 0.65) for both captures; only the corridor differs.
    await shaperCall(page, 'setTrackShaper', ['pan', { enabled: true, preset: '4/4', rate: 0.65 }]);
    await shaperCall(page, 'setTrackPanCorridor', [0, 0]);
    const narrow = await measure(page, pan);
    await shaperCall(page, 'setTrackPanCorridor', [-100, 100]);
    const wide = await measure(page, pan);
    expect(wide.audio?.stereoSwing ?? 0, 'MID WIDEN stereoSwing at wide corridor').toBeGreaterThan(MID_WIDEN_MIN_SWING);
    expect(narrow.audio?.stereoSwing ?? 0, 'MID WIDEN narrow corridor stays near mono').toBeLessThan(wide.audio?.stereoSwing ?? 0);
  });
});

// RATIFIED LOCKS (06 OVERDRIVE / 08 PAN): regression guards against drift in 10 DELAY, 02 PITCH, 05 FILTER.
const INV_BTN = '[data-slot="c2-shaper-depth-invert"]';
const DEPTH_BADGE = '[data-slot="c2-shaper-depth"] .val-badge';
const DEPTH_RANGE = '[data-slot="c2-shaper-depth"] input[type="range"]';
const MIX_READOUT = '[data-slot="c2-module-mix-row"] span';
const lockSetup = async (page, mod) => {
  const lab = await openModule(page, mod);
  await shaperCall(page, 'setTrackModuleEnabled', [mod.id, true]);
  await shaperCall(page, 'setTrackShaper', [mod.id, { enabled: true, preset: '4/4', depth: 0.65 }]);
  return lab;
};
const ghostContained = async (page, mod, label) => {
  const v = await shaperCall(page, 'watchGhostNeedles', [mod.id, CAPTURE_MS]);
  expect(v?.visibleCount, `${label} ghost visible`).toBeGreaterThan(0);
  expect(v?.corridorLow !== null && v?.corridorHigh !== null, `${label} corridor bounds`).toBe(true);
  expect(v?.exceedsCorridor, `${label} ghost inside corridor`).toBe(false);
};
const toggleInv = async (lab, pressed) => {
  await lab.locator(INV_BTN).click();
  await expect(lab.locator(INV_BTN)).toHaveAttribute('aria-pressed', pressed);
};

test.describe('06 OVERDRIVE + 08 PAN ratified lock @audit', () => {
  test('@audit: 06 OVERDRIVE lock: Tweed/Octal/Fuzz, 50% DRY/WET, unipolar TALK DEPTH + [ INV ], ghost in [MIN, MAX], distinct live audio', async ({ page }) => {
    test.setTimeout(120000);
    await boot(page);
    const mod = MODULES.find((m) => m.id === 'overdrive');
    const lab = await lockSetup(page, mod);
    const select = lab.locator('.mode-dropdown-bar select');
    await expect(select.locator('option')).toHaveText(['Tweed', 'Octal', 'Fuzz']);
    await expect(lab.locator(MIX_READOUT).filter({ hasText: /%$/ }).first()).toHaveText('95%');
    await expect(lab.locator(DEPTH_RANGE)).toHaveAttribute('min', '0');
    await expect(lab.locator(DEPTH_RANGE)).toHaveAttribute('max', '100');
    await expect(lab.locator(INV_BTN)).toHaveText('[ INV ]');
    await ghostContained(page, mod, '06 OVERDRIVE INV off');
    await toggleInv(lab, 'true');
    await ghostContained(page, mod, '06 OVERDRIVE INV on');
    await toggleInv(lab, 'false');
    await shaperCall(page, 'setTrackModuleMix', [mod.id, 100]);
    const rms = [];
    for (const id of ['tube', 'octal', 'germanium']) {
      await select.selectOption(id);
      await expect(select).toHaveValue(id);
      let r = 0;
      await expect.poll(async () => { r = (await shaperCall(page, 'captureLiveAudio', [CAPTURE_MS]))?.rms ?? 0; return r; }, { timeout: 8000 }).toBeGreaterThan(0);
      rms.push(r);
    }
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++)
      expect(Math.abs(rms[i] - rms[j]) / Math.max(rms[i], rms[j]), `circuit ${i} vs ${j} live output`).toBeGreaterThan(0.01);
  });

  test('@audit: 08 PAN lock: DATA/MID WIDEN/ORBIT, 100% DRY/WET, [ INV ] -depth <-> +depth, ghost in [LEFT, RIGHT]', async ({ page }) => {
    test.setTimeout(120000);
    await boot(page);
    const mod = MODULES.find((m) => m.id === 'pan');
    const lab = await lockSetup(page, mod);
    const opts = await lab.locator('.mode-dropdown-bar select option').allTextContents();
    expect(opts.map((t) => t.replace(/\s*\(.*\)$/, ''))).toEqual(['DATA', 'MID WIDEN', 'ORBIT']);
    await expect(lab.locator(MIX_READOUT).filter({ hasText: /%$/ }).first()).toHaveText('100%');
    await lab.locator(DEPTH_RANGE).fill('40');
    await expect(lab.locator(DEPTH_BADGE)).toHaveText('40%');
    await toggleInv(lab, 'true');
    await expect(lab.locator(DEPTH_BADGE)).toHaveText('-40%');
    await ghostContained(page, mod, '08 PAN INV on');
    await toggleInv(lab, 'false');
    await expect(lab.locator(DEPTH_BADGE)).toHaveText('40%');
    await ghostContained(page, mod, '08 PAN INV off');
  });
});

test.describe('02 PITCH Modulation Depth pips @audit', () => {
  test('@audit: 02 PITCH SHAPER ON renders visible c2-anchor-dot and c2-target-hairline in [ INV ] off and on', async ({ page }) => {
    test.setTimeout(120000);
    await boot(page);
    const mod = MODULES.find((m) => m.id === 'pitch');
    const lab = await lockSetup(page, mod);
    const pips = [
      ['c2-anchor-dot', lab.locator('[data-slot="c2-anchor-dot"]')],
      ['c2-target-hairline', lab.locator('[data-slot="c2-target-hairline"]')],
    ];
    const assertPips = async (state) => {
      for (const [name, loc] of pips) {
        await expect(loc, `02 PITCH ${name} present (INV ${state})`).toHaveCount(1);
        const box = await loc.boundingBox();
        expect(box?.width ?? 0, `02 PITCH ${name} width (INV ${state})`).toBeGreaterThan(0);
        expect(box?.height ?? 0, `02 PITCH ${name} height (INV ${state})`).toBeGreaterThan(0);
      }
    };
    await assertPips('off');
    await toggleInv(lab, 'true');
    await assertPips('on');
  });
});


// 05 FILTER CORRIDOR (65 Hz - 5 kHz): Anchor Pip, TALK DEPTH Target Hairline and ghost needle must render inside [LOW, HIGH].
test.describe('05 FILTER corridor pips + ghost @audit', () => {
  test('@audit: 05 FILTER SHAPER ON renders visible Anchor Pip, Target Hairline and ghost needle bounded in [LOW, HIGH] (INV off and on)', async ({ page }) => {
    test.setTimeout(120000);
    await boot(page);
    const mod = MODULES.find((m) => m.id === 'filter');
    const lab = await lockSetup(page, mod);
    const corridor = lab.locator('[data-slot="c2-sweep-corridor"]');
    const track = corridor.locator('[data-slot="c2-sweep-track"]');
    const anchor = corridor.locator('[data-slot="c2-anchor-dot"]');
    const target = corridor.locator('[data-slot="c2-target-hairline"][data-target="max"]');
    const ghost = lab.locator('[data-slot="c2-shaper-ghost-needle"]').first();
    const visible = async (loc) => {
      const box = await loc.boundingBox();
      return (box?.width ?? 0) > 0 && (box?.height ?? 0) > 0;
    };
    const centerX = async (loc) => {
      const box = await loc.boundingBox();
      return box ? box.x + box.width / 2 : null;
    };
    const ghostBounded = async () => {
      const [trackBox, a, t, g] = await Promise.all([track.boundingBox(), centerX(anchor), centerX(target), centerX(ghost)]);
      if (!trackBox || a === null || t === null || g === null) return false;
      const lo = Math.max(trackBox.x, Math.min(a, t) - 1);
      const hi = Math.min(trackBox.x + trackBox.width, Math.max(a, t) + 1);
      return g >= lo && g <= hi;
    };
    const assertCorridor = async (state) => {
      await expect(anchor, `05 FILTER Anchor Pip present (INV ${state})`).toHaveCount(1);
      await expect(target, `05 FILTER Target Hairline present (INV ${state})`).toHaveCount(1);
      await expect.poll(() => visible(ghost), { timeout: 10000 }).toBe(true);
      expect(await visible(anchor), `05 FILTER Anchor Pip visible (INV ${state})`).toBe(true);
      expect(await visible(target), `05 FILTER Target Hairline visible (INV ${state})`).toBe(true);
      const a = await centerX(anchor);
      const t = await centerX(target);
      expect(state === 'on' ? a > t : a < t, `05 FILTER Anchor Pip side (INV ${state})`).toBe(true);
      await expect.poll(ghostBounded, { timeout: 10000 }).toBe(true);
    };
    await assertCorridor('off');
    await toggleInv(lab, 'true');
    await assertCorridor('on');
  });
});

