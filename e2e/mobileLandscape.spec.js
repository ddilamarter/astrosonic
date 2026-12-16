// Slice G: Mobile Landscape Pocket-Synth Mode (<1024px). Desktop layout is covered by the other specs.
import { test, expect } from '@playwright/test';

const LANDSCAPE = { width: 844, height: 390 };
const ZONE = (id) => `[data-slot="mobile-zone-tab"][data-zone="${id}"]`;
const PLAY_BTN = '#playBtn';
const PLAY_TEXT = '#playBtnText';
const ADD_BTN = 'button:has-text("Add Track")';
const STRIP_SEL = '[data-slot="c1-track-strip"]';
const PILL = '[data-slot="c2-mobile-track-pill"]';

test.describe('Slice G: mobile landscape pocket-synth (844x390)', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(LANDSCAPE);
    await page.goto('/', { waitUntil: 'networkidle' });
  });

  test('no horizontal overflow at 844x390', async ({ page }) => {
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);
  });

  test('defaults to C2 DECK & FX with the visualizer and track pills visible', async ({ page }) => {
    await expect(page.locator('.main-container')).toHaveAttribute('data-mobile-zone', 'c2');
    await expect(page.locator('[data-slot="c2-visualizer"]')).toBeVisible();
    await expect(page.locator('[data-slot="c2-mobile-track-strip"]')).toBeVisible();
    await expect(page.locator('[data-slot="c1-track-strip"]').first()).toBeHidden();
  });

  test('Play button is visible, clickable, and toggles transport', async ({ page }) => {
    const play = page.locator(PLAY_BTN);
    await expect(play).toBeVisible();
    await play.click();
    await expect(page.locator(PLAY_TEXT)).toHaveText('Stop');
    await play.click();
    await expect(page.locator(PLAY_TEXT)).toHaveText('Play');
  });

  test('zone tabs switch the active column between C1, C2 and C3', async ({ page }) => {
    const main = page.locator('.main-container');
    await page.locator(ZONE('c1')).click();
    await expect(main).toHaveAttribute('data-mobile-zone', 'c1');
    await expect(page.locator('.col-left')).toBeVisible();
    await expect(page.locator('[data-slot="c2-visualizer"]')).toBeHidden();

    await page.locator(ZONE('c3')).click();
    await expect(main).toHaveAttribute('data-mobile-zone', 'c3');
    await expect(page.locator('[data-slot="c3-master-rack"]')).toBeVisible();
    await expect(page.locator('.col-left')).toBeHidden();

    await page.locator(ZONE('c2')).click();
    await expect(main).toHaveAttribute('data-mobile-zone', 'c2');
    await expect(page.locator('[data-slot="c2-visualizer"]')).toBeVisible();
  });

  test('track pill switches the active track while on C2', async ({ page }) => {
    await page.locator(ZONE('c1')).click();
    const add = page.locator(ADD_BTN).first();
    await add.click();
    await expect(page.locator(STRIP_SEL)).toHaveCount(2);

    await page.locator(ZONE('c2')).click();
    const pills = page.locator(PILL);
    await expect(pills).toHaveCount(2);
    await pills.nth(1).click();
    await expect(pills.nth(1)).toHaveAttribute('aria-pressed', 'true');
    await expect(pills.nth(0)).toHaveAttribute('aria-pressed', 'false');
  });
});
