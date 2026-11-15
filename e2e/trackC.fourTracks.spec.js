// v1 Housekeeping Pt1: 4-track capacity. Adds tracks through the real "+ Add Track" button.
// Zone C1 list scrolls internally at 1366x768; the outer page must not scroll.
import { test, expect } from '@playwright/test';

const STRIP_SEL = '[data-slot="c1-track-strip"]';
const ADD_BTN = 'button:has-text("Add Track")';

test.describe('v1 Housekeeping Pt1: 4-track capacity', () => {
  test('+ Add Track fills to exactly 4 tracks and then disables', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/', { waitUntil: 'networkidle' });
    const add = page.locator(ADD_BTN).first();
    for (let i = 0; i < 6; i++) {
      if (await add.isDisabled()) break;
      await add.click();
    }
    await expect(page.locator(STRIP_SEL)).toHaveCount(4);
    await expect(add).toBeDisabled();
  });

  test('4 C1 strips scroll inside the list at 1366x768 with no outer page scroll', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/', { waitUntil: 'networkidle' });
    const add = page.locator(ADD_BTN).first();
    for (let i = 0; i < 6; i++) {
      if (await add.isDisabled()) break;
      await add.click();
    }
    await expect(page.locator(STRIP_SEL)).toHaveCount(4);
    const list = await page.locator(STRIP_SEL).first().evaluate((el) => {
      const l = el.parentElement;
      return { overflowY: getComputedStyle(l).overflowY, scrollable: l.scrollHeight > l.clientHeight };
    });
    expect(list.overflowY).toBe('auto');
    const pageScroll = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    expect(pageScroll).toBeLessThanOrEqual(1);
  });
});
