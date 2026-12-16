// v1.0 Onboarding Pass 2: C0 header zero-clipping at 1366x768 with 16 Bars, plus Help/walkthrough E2E flow.
import { test, expect } from '@playwright/test';

test.describe('v1 Onboarding Pt2: C0 header & Help flow', () => {
  test('C0 header stays on one row with zero horizontal clipping at 1366x768 with 16 Bars', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.locator('#loopLengthSelect').selectOption('16');

    const header = page.locator('.app-header').first();
    await expect(header).toBeVisible();

    const metrics = await header.evaluate((el) => {
      const cs = getComputedStyle(el);
      return {
        flexWrap: cs.flexWrap,
        overflowX: el.scrollWidth - el.clientWidth,
        height: el.getBoundingClientRect().height,
      };
    });
    expect(metrics.flexWrap).toBe('nowrap');
    expect(metrics.overflowX).toBeLessThanOrEqual(0);
    expect(Math.round(metrics.height)).toBeLessThanOrEqual(56);
  });

  test('Help button opens the manual and Launch Walkthrough runs 1 of 9 through close', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/', { waitUntil: 'networkidle' });

    await page.locator('[data-slot="c0-help-btn"]').click();
    await expect(page.locator('[data-slot="help-manual-modal"]')).toBeVisible();

    await page.locator('[data-slot="help-walkthrough-cta"]').click();
    await expect(page.locator('[data-slot="help-manual-modal"]')).toHaveCount(0);
    await expect(page.locator('[data-slot="walkthrough-step-counter"]')).toHaveText('1 / 9');

    await page.locator('[data-slot="walkthrough-next"]').click();
    await expect(page.locator('[data-slot="walkthrough-step-counter"]')).toHaveText('2 / 9');

    await page.locator('[data-slot="walkthrough-close"]').click();
    await expect(page.locator('[data-slot="walkthrough-card"]')).toHaveCount(0);
  });

  test('Launch Walkthrough clicks Next from 1 / 9 through 9 / 9 and disables Next on the last step', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/', { waitUntil: 'networkidle' });

    await page.locator('[data-slot="c0-help-btn"]').click();
    await expect(page.locator('[data-slot="help-manual-modal"]')).toBeVisible();
    await page.locator('[data-slot="help-walkthrough-cta"]').click();

    const counter = page.locator('[data-slot="walkthrough-step-counter"]');
    const next = page.locator('[data-slot="walkthrough-next"]');
    await expect(counter).toHaveText('1 / 9');
    for (let step = 2; step <= 9; step++) {
      await next.click();
      await expect(counter).toHaveText(`${step} / 9`);
    }
    await expect(next).toBeDisabled();
  });

});
