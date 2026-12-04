// Track C Phase 2B: Zone C1 TILT fader, Zone C2 8-module declutter, Zone C3 Master Bus Console.
import { test, expect } from '@playwright/test';

const TILT_SEL = '[data-slot="c1-tilt-fader"]';
const PAN_SEL = '[data-slot="c1-pan-fader"]';
const STRIP_SEL = '[data-slot="c2-module-strip"]';
const C3_RACK = '[data-slot="c3-master-rack"]';
const C3_METER = '[data-slot="c3-master-meter"]';
const C3_DOCK = '[data-slot="c3-export-dock"]';
const C3_LIMITER_MODE = '[data-slot="c3-limiter-mode"]';
const EXPORT_WAV = '[data-slot="c3-export-wav"]';
const EXPORT_MIDI = '[data-slot="c3-export-midi"]';

test.describe('Track C Phase 2B: TILT, 8-module declutter, Master Bus Console', () => {
  test('every C1 track card renders a TILT fader directly below PAN, range -100..+100', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    const tilt = page.locator(TILT_SEL).first();
    await expect(tilt).toBeVisible();
    await expect(tilt).toHaveAttribute('min', '-100');
    await expect(tilt).toHaveAttribute('max', '100');
    await expect(tilt).toHaveAttribute('step', '1');
    const order = await page.evaluate(() => {
      const pan = document.querySelector('[data-slot="c1-pan-fader"]');
      const tiltEl = document.querySelector('[data-slot="c1-tilt-fader"]');
      return Boolean(pan && tiltEl && (pan.compareDocumentPosition(tiltEl) & Node.DOCUMENT_POSITION_FOLLOWING));
    });
    expect(order).toBe(true);
  });

  test('double-click on the TILT fader resets it to 0', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    const tilt = page.locator(TILT_SEL).first();
    await tilt.evaluate((el) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(el, '60');
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await tilt.dblclick();
    await expect(tilt).toHaveValue('0');
  });

  test('C2 renders exactly 8 creative module strips at 56px (03 VELOCITY and 07 EQ retired, 11 ARPEGGIATOR added)', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    const strips = page.locator(STRIP_SEL);
    await expect(strips).toHaveCount(8);
    const ids = await strips.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-module-id')));
    expect(ids).not.toContain('velocity');
    expect(ids).not.toContain('eq');
    const heights = await strips.evaluateAll((nodes) => nodes.map((n) => Math.round(n.getBoundingClientRect().height)));
    heights.forEach((h) => expect(h).toBe(56));
  });

  test('C3 Master Bus Console mounts every CDV anchor and the Limiter/Export dock', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator(C3_RACK)).toBeVisible();
    await expect(page.locator(C3_METER)).toHaveCount(1);
    await expect(page.locator(C3_LIMITER_MODE)).toHaveCount(1);
    await expect(page.locator(C3_DOCK)).toHaveCount(1);
    await expect(page.locator(EXPORT_WAV)).toBeVisible();
    await expect(page.locator('[data-slot="master-comp-thresh"]').first()).toHaveAttribute('data-value', '-20');
    await expect(page.locator(EXPORT_MIDI)).toBeVisible();
    await expect(page.locator(EXPORT_WAV)).toHaveText('Export Audio [.wav]');
    await expect(page.locator(EXPORT_MIDI)).toHaveText('Export MIDI [.mid]');
    await expect(page.locator('[data-slot="c3-provenance-lab-btn"]')).toHaveCount(0);
    await expect(page.locator(C3_METER)).toContainText('OUT');
    await expect(page.locator(C3_METER)).toContainText('GR');
    await expect(page.locator(PAN_SEL).first()).toBeVisible();
  });

  test('C3 Master COMP renders the 2x3 six-knob grid (ATTACK, RELEASE, FILTER, THRESHOLD, MAKEUP, RATIO)', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    for (const slot of ['master-comp-attack', 'master-comp-release', 'master-comp-filter', 'master-comp-thresh', 'master-comp-makeup', 'master-comp-ratio']) {
      await expect(page.locator(`[data-slot="${slot}"]`).first()).toHaveCount(1);
    }
    // Detented FILTER and RATIO render 4 radial ticks each (VAR 02 // 4-STEP DETENTED).
    await expect(page.locator('[data-slot="master-comp-filter"][data-detented="4"]')).toHaveCount(1);
    await expect(page.locator('[data-slot="master-comp-ratio"][data-detented="4"]')).toHaveCount(1);
  });

  test('C2 Phrase Waveform is a static non-interactive SPAN label (VIZ OFF button retired)', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    const label = page.locator('[data-slot="c2-vis-toggle"]');
    await expect(label).toHaveCount(1);
    await expect(label).toBeVisible();
    await expect(label).toHaveText('PHRASE WAVEFORM');
    expect(await label.evaluate((el) => el.tagName)).toBe('SPAN');
    expect(await label.evaluate((el) => el.hasAttribute('role') || el.hasAttribute('aria-checked'))).toBe(false);
    await expect(page.locator('button', { hasText: 'VIZ OFF' })).toHaveCount(0);
  });

  test('SPATIAL and LIMITER headers carry decoupled power jewels that toggle without switching tabs', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    const spatialJewel = page.locator('[data-param="master-spatial-enabled"]');
    const limiterJewel = page.locator('[data-param="master-limiter-enabled"]');
    await expect(spatialJewel).toHaveCount(1);
    await expect(limiterJewel).toHaveCount(1);
    const before = await spatialJewel.getAttribute('aria-pressed');
    await spatialJewel.click();
    await expect(spatialJewel).not.toHaveAttribute('aria-pressed', before);
    await spatialJewel.click();
    await expect(spatialJewel).toHaveAttribute('aria-pressed', before);
  });

  test('C3 console fills Zone C3 width with no empty right-hand gap', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.goto('/', { waitUntil: 'networkidle' });
    // Zone C3 inner width = the column's content box (outer width minus its own padding + border).
    const gap = await page.evaluate(() => {
      const rack = document.querySelector('[data-slot="c3-master-rack"]');
      const col = rack && rack.closest('.col-right');
      if (!rack || !col) return null;
      const cs = getComputedStyle(col);
      const inner = col.getBoundingClientRect().right - parseFloat(cs.paddingRight) - parseFloat(cs.borderRightWidth || '0');
      return Math.round(inner - rack.getBoundingClientRect().right);
    });
    expect(gap).not.toBeNull();
    expect(gap).toBeLessThanOrEqual(2);
  });

  test('C3 rack and export dock fit with zero vertical scrollbar at 1366x768', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/', { waitUntil: 'networkidle' });
    const rack = page.locator(C3_RACK);
    await expect(rack).toBeVisible();
    const fit = await rack.evaluate((el) => {
      const dock = el.querySelector('[data-slot="c3-export-dock"]');
      return {
        rackScroll: el.scrollHeight - el.clientHeight,
        dockScroll: dock ? dock.scrollHeight - dock.clientHeight : 0,
      };
    });
    expect(fit.rackScroll).toBeLessThanOrEqual(1);
    expect(fit.dockScroll).toBeLessThanOrEqual(1);
  });
});
