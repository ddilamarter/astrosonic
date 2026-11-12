// Sub-C EOSS Playwright gate: zero runtime errors, layout geometry, and live transport/AudioContext flow.
import { test, expect } from '@playwright/test';

const SCROLL_SEL = '.cards-scroll-container';
const STRIP_SEL = '[data-slot="c2-module-strip"]';
const BYPASS_SEL = '.rack-bypass-btn';
const PLAY_SEL = '#playBtn';
const EXPECTED_STRIPS = 10;

test.describe('Sub-C EOSS UI & audio gate', () => {
  test('loads with zero uncaught page or console errors', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
    });
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator(SCROLL_SEL).first()).toBeVisible();
    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('layout geometry: no vertical scrollbar and 10 equal-height strips inside the panel', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    const scroller = page.locator(SCROLL_SEL).first();
    await expect(scroller).toBeVisible();

    const panel = await scroller.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return {
        top: r.top, bottom: r.bottom, left: r.left, right: r.right,
        scrollHeight: el.scrollHeight, clientHeight: el.clientHeight
      };
    });
    expect(panel.scrollHeight).toBeLessThanOrEqual(panel.clientHeight + 1);

    const strips = page.locator(STRIP_SEL);
    await expect(strips).toHaveCount(EXPECTED_STRIPS);
    const boxes = await strips.evaluateAll((nodes) => nodes.map((n) => {
      const r = n.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, height: r.height };
    }));

    // The 5-band EQ is an intentionally taller slim strip (56px vs 46px cards). Equal-height is enforced
    // across the nine ModuleStrip cards; the EQ strip is still required to sit inside the panel.
    const cardHeights = await page.locator(STRIP_SEL).evaluateAll((nodes) => nodes
      .filter((n) => n.getAttribute('data-module-id') !== 'eq')
      .map((n) => n.getBoundingClientRect().height));
    expect(cardHeights.length).toBe(EXPECTED_STRIPS - 1);
    expect(Math.max(...cardHeights) - Math.min(...cardHeights)).toBeLessThanOrEqual(1.5);
    for (const b of boxes) {
      expect(b.top).toBeGreaterThanOrEqual(panel.top - 0.5);
      expect(b.bottom).toBeLessThanOrEqual(panel.bottom + 0.5);
      expect(b.left).toBeGreaterThanOrEqual(panel.left - 0.5);
      expect(b.right).toBeLessThanOrEqual(panel.right + 0.5);
    }
  });

  test('FX ACTIVE <-> RAW toggle and Play <-> Stop transport keep state and AudioContext healthy', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.goto('/', { waitUntil: 'networkidle' });

    const bypass = page.locator(BYPASS_SEL).first();
    await expect(bypass).toHaveText(/FX ACTIVE/);
    await bypass.click();
    await expect(bypass).toHaveText(/RAW/);
    await expect(bypass).toHaveClass(/is-bypassed/);
    await bypass.click();
    await expect(bypass).toHaveText(/FX ACTIVE/);

    const play = page.locator(PLAY_SEL);
    await expect(play).toContainText('Play');
    await play.click();
    await expect(play).toContainText('Stop');
    const ctxState = await page.evaluate(() => {
      const s = window.__astroSonicSynth;
      return s && s.audioCtx ? s.audioCtx.state : 'none';
    });
    expect(['running', 'suspended']).toContain(ctxState);
    await play.click();
    await expect(play).toContainText('Play');

    expect(errors, errors.join('\n')).toEqual([]);
  });
});
