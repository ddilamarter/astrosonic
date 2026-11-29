// PITCH latency timing: non-invasive browser-side trace (event timing, longtasks, synth method counts)
// plus pointerup-to-buffer-swap measurement per PITCH gesture. Measurement only: no thresholds, no DSP edits.
import { test, expect } from '@playwright/test';

const PITCH_CHASSIS = '[data-slot="c2-module-strip"][data-module-id="pitch"] [role="button"][aria-expanded]';
const PITCH_LAB = '[data-lab-type="MOD_PITCH"]';
// Lab-relative selectors (resolved inside the MOD_PITCH locator). Drawer wrappers are display:contents, so target the range input.
const FADER = (key) => `[data-slot="c2-drawer-fader"][data-param-key="${key}"] input[type="range"]`;
const SHAPER_TOGGLE = '[data-slot="c2-shaper-toggle"]';
const INV_BTN = '[data-slot="c2-shaper-depth-invert"]';
const SHAPER_CONTROLS = '[data-slot="c2-shaper-controls"]';
const MIX_CAP = '[data-slot="c2-module-mix"] [data-slot="c2-module-mix-fader-cap"]';
const SWAP_TIMEOUT_MS = 5000;
// Two rAF frames: lets trailing synth calls land in the window they belong to.
const RAF2 = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))));

// Runs in the browser before any app script. Records only; never alters synth behaviour.
const instrument = () => {
  const METHODS = ['syncLiveShaperState', 'updateLiveParam', 'regenerateTrackBuffer', '_renderTrackPCM', 'start'];
  const trace = (window.__pitchTrace = {
    counts: {}, lastCall: {}, events: [], longtasks: [], errors: [], lastUp: 0, swapAt: 0, wrapped: false,
  });
  // Idempotent: each synth object is wrapped exactly once (guarded by __pitchWrapped).
  const wrap = (synth) => {
    if (!synth || typeof synth !== 'object' || synth.__pitchWrapped) return;
    Object.defineProperty(synth, '__pitchWrapped', { value: true, enumerable: false });
    for (const name of METHODS) {
      const orig = synth[name];
      if (typeof orig !== 'function') continue;
      trace.wrapped = true;
      synth[name] = function (...args) {
        trace.counts[name] = (trace.counts[name] || 0) + 1;
        trace.lastCall[name] = performance.now();
        const out = orig.apply(this, args);
        if (name === 'regenerateTrackBuffer' && out && typeof out.finally === 'function') {
          return out.finally(() => { trace.swapAt = performance.now(); });
        }
        return out;
      };
    }
  };
  let stored;
  Object.defineProperty(window, '__astroSonicSynth', {
    configurable: true,
    get: () => stored,
    set: (v) => { stored = v; wrap(v); },
  });
  window.addEventListener('pointerup', () => { trace.lastUp = performance.now(); }, true);
  const observe = (opts, sink) => {
    try {
      new PerformanceObserver((list) => list.getEntries().forEach(sink)).observe({ buffered: true, ...opts });
    } catch (err) { trace.errors.push(`${opts.type}: ${err}`); }
  };
  observe({ type: 'event', durationThreshold: 16 }, (e) => trace.events.push({ name: e.name, duration: e.duration, start: e.startTime }));
  observe({ type: 'longtask' }, (e) => trace.longtasks.push({ duration: e.duration, start: e.startTime }));
};

const round = (n) => Math.round(n * 10) / 10;
const diffCounts = (a, b) => Object.fromEntries(
  Object.keys(b).map((k) => [k, (b[k] || 0) - (a[k] || 0)]).filter(([, v]) => v),
);

test('PITCH interaction latency trace (pointerup-to-buffer-swap)', async ({ page }) => {
  test.setTimeout(120000);
  await page.addInitScript(instrument);
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.evaluate(() => document.activeElement?.blur?.());
  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(() => window.__astroSonicSynth?.isPlaying === true), { timeout: 15000 }).toBe(true);
  await page.waitForFunction(RAF2); // post-start settle
  await page.evaluate(() => window.__EOSS_PROBE__?.setTrackModuleEnabled?.('pitch', true));

  await page.locator(PITCH_CHASSIS).first().click();
  const lab = page.locator(PITCH_LAB);
  await expect(lab).toBeVisible();

  const drag = async (locator, dx) => {
    const box = await locator.boundingBox();
    expect(box, 'control must have a bounding box').toBeTruthy();
    const y = box.y + box.height / 2;
    const x0 = box.x + box.width / 2;
    await page.mouse.move(x0, y);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(x0 + (dx * i) / 8, y);
    await page.mouse.up();
  };
  const readCounts = () => page.evaluate(() => ({ ...window.__pitchTrace.counts }));

  const settle = () => page.waitForFunction(RAF2);
  const results = [];
  const measure = async (gesture, act) => {
    await settle();
    const before = await readCounts();
    await act();
    const upAt = await page.evaluate(() => window.__pitchTrace.lastUp);
    const swapped = await page
      .waitForFunction((t) => window.__pitchTrace.swapAt > t, upAt, { timeout: SWAP_TIMEOUT_MS })
      .then(() => true, () => false);
    if (swapped) await settle();
    const swapAt = await page.evaluate(() => window.__pitchTrace.swapAt);
    results.push({
      gesture,
      releaseToSwapMs: swapped ? round(swapAt - upAt) : null,
      counts: diffCounts(before, await readCounts()),
    });
  };
  const registerFader = lab.locator(FADER('register'));
  const registerBefore = await registerFader.inputValue();
  await measure('depth drag + release', () => drag(lab.locator(FADER('depth')), -60));
  await measure('register change + release', () => drag(registerFader, 80));
  const registerAfter = await registerFader.inputValue();
  console.log('[PITCH_REGISTER]', JSON.stringify({ before: registerBefore, after: registerAfter }));
  // Arm the shaper explicitly (toggle is blind, so only click when currently OFF) and wait for controls to enable.
  const shaperToggle = lab.locator(SHAPER_TOGGLE);
  if ((await shaperToggle.getAttribute('aria-pressed')) !== 'true') {
    await measure('[ SHAPER ON ] click', () => shaperToggle.click());
  }
  await expect(shaperToggle).toHaveAttribute('aria-pressed', 'true');
  await expect(lab.locator(SHAPER_CONTROLS)).toHaveAttribute('aria-disabled', 'false');
  await measure('[ INV ] click', () => lab.locator(INV_BTN).click());
  await measure('[ SHAPER OFF ] click', () => lab.locator(SHAPER_TOGGLE).click());
  await measure('DRY/WET drag + release', () => drag(lab.locator(MIX_CAP), -50));

  const report = await page.evaluate(() => {
    const t = window.__pitchTrace;
    const byName = {};
    for (const e of t.events) {
      const slot = (byName[e.name] ||= { n: 0, maxMs: 0 });
      slot.n += 1;
      slot.maxMs = Math.max(slot.maxMs, e.duration);
    }
    const lt = t.longtasks.map((l) => l.duration);
    return {
      instrumented: t.wrapped,
      counts: t.counts,
      events: { n: t.events.length, byName },
      longtasks: { n: lt.length, maxMs: lt.length ? Math.max(...lt) : 0, totalMs: lt.reduce((a, b) => a + b, 0) },
      errors: t.errors,
    };
  });

  console.log('[PITCH_LATENCY]', JSON.stringify({ gestures: results, ...report }, null, 2));
  expect(report.instrumented, 'synth methods must be wrapped').toBe(true);
  // SHAPER ON is conditional (skipped when already armed), so 5 or 6 gestures are valid.
  expect(results.length, 'at least 5 gestures recorded').toBeGreaterThanOrEqual(5);
  expect(results.filter((r) => r.releaseToSwapMs !== null).length, 'timing entries recorded').toBeGreaterThan(0);
});
