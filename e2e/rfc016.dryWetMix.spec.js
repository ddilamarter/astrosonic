// RFC-016: compact DRY/WET header mix in the Shaper Split window header on 02 PITCH, 05 FILTER, 06 OVERDRIVE,
// 08 PAN, 09 RHYTHM, 10 DELAY. Defaults: overdrive 50%, delay 30%, all others 100%.
import { test, expect } from '@playwright/test';

const MIX_SEL = '[data-slot="c2-module-mix"]';
const SPLIT_SEL = '[data-slot="c2-shaper-split"]';
const MODULE_DEFAULTS = { pitch: 100, filter: 100, overdrive: 50, pan: 100, density: 100, delay: 30 };
// Boot value after the OnLoad preset 01-battlefield-crackle (src/constants/presetLibrary/sessionsA.js:157-163). The
// store/manifest default (MODULE_DEFAULTS, double-click reset target) is unchanged at 100.
const BOOT_MIX_OVERRIDES = { filter: 58, overdrive: 95, delay: 100 };
const bootMixFor = (moduleName, defaultMix) => BOOT_MIX_OVERRIDES[moduleName] ?? defaultMix;

// Opens a C2 module's Shaper Split window via its inner role="button" chassis, clearing any tooltip overlay first.
const openModule = async (page, moduleName) => {
  await page.keyboard.press('Escape').catch(() => {});
  const chassis = page.locator(`[data-slot="c2-module-strip"][data-module-id="${moduleName}"] [role="button"][aria-expanded]`).first();
  await chassis.scrollIntoViewIfNeeded();
  await chassis.click();
  await page.locator(`${SPLIT_SEL}[data-module="${moduleName}"]`).first().waitFor({ state: 'attached', timeout: 10000 }).catch(() => {});
};

test.describe('RFC-016 DRY/WET header mix (Shaper Split)', () => {
  test('mix control renders on all 5 modules inside the Shaper Split header with the canonical default', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    for (const [moduleName, defaultMix] of Object.entries(MODULE_DEFAULTS)) {
      await openModule(page, moduleName);
      const mix = page.locator(`${SPLIT_SEL}[data-module="${moduleName}"] ${MIX_SEL}[data-module-id="${moduleName}"]`).first();
      await expect(mix, `${moduleName} mix`).toBeAttached({ timeout: 10000 });
      await expect(mix).toHaveAttribute('data-param', `${moduleName}.mix`);
      await expect(mix).toHaveAttribute('data-param-key', 'mix');
      await expect(mix.locator('[role="slider"]').first(), `${moduleName} default`).toHaveAttribute('aria-valuenow', String(bootMixFor(moduleName, defaultMix)));
    }
  });

  test('Shaper Split window has zero vertical scroll overflow (scrollHeight <= clientHeight)', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    for (const moduleName of Object.keys(MODULE_DEFAULTS)) {
      await openModule(page, moduleName);
      const split = page.locator(`${SPLIT_SEL}[data-module="${moduleName}"]`).first();
      await expect(split).toBeAttached({ timeout: 10000 });
      const overflow = await split.evaluate((el) => {
        const scrollers = [el, ...el.querySelectorAll('*')].filter((n) => n.scrollHeight - n.clientHeight > 1
          && getComputedStyle(n).overflowY !== 'visible');
        return scrollers.map((n) => `${n.tagName}.${n.className}`);
      });
      expect(overflow, `${moduleName} vertical overflow`).toEqual([]);
    }
  });

  test('double-clicking the mix control resets each module to its default', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    for (const [moduleName, defaultMix] of Object.entries(MODULE_DEFAULTS)) {
      await openModule(page, moduleName);
      const mix = page.locator(`${SPLIT_SEL}[data-module="${moduleName}"] ${MIX_SEL}`).first();
      const slider = mix.locator('[role="slider"]').first();
      await slider.focus();
      await page.keyboard.press('ArrowLeft');
      await page.keyboard.press('ArrowLeft');
      const bootMix = bootMixFor(moduleName, defaultMix);
      await expect(slider, `${moduleName} moved off default`).toHaveAttribute('aria-valuenow', String(bootMix - 2));
      await mix.dblclick();
      await expect(slider, `${moduleName} reset`).toHaveAttribute('aria-valuenow', String(defaultMix));
    }
  });

  test('custom mix survives a .astrosonic Save -> Open round-trip', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await openModule(page, 'pan');
    const mix = page.locator(`${SPLIT_SEL}[data-module="pan"] ${MIX_SEL}`).first();
    const slider = mix.locator('[role="slider"]').first();
    await slider.focus();
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await expect(slider).toHaveAttribute('aria-valuenow', '98');

    // Capture the serialized .astrosonic bundle through the File System Access picker stub (Chromium headless).
    await page.evaluate(() => {
      window.__sessionJson = null;
      window.showSaveFilePicker = async () => ({
        createWritable: async () => ({
          write: async (json) => { window.__sessionJson = json; },
          close: async () => {}
        })
      });
    });
    await page.locator('#saveSessionBtn').click();
    await expect.poll(() => page.evaluate(() => window.__sessionJson), { timeout: 15000 }).not.toBeNull();
    const sessionJson = await page.evaluate(() => window.__sessionJson);
    expect(JSON.parse(sessionJson).format).toBe('astrosonic');

    await mix.dblclick();
    await expect(slider).toHaveAttribute('aria-valuenow', '100');

    await page.locator('input[type="file"][accept=".astrosonic,.json"]').setInputFiles({
      name: 'rfc016-mix.astrosonic',
      mimeType: 'application/json',
      buffer: Buffer.from(sessionJson, 'utf8')
    });
    await openModule(page, 'pan');
    await expect(page.locator(`${SPLIT_SEL}[data-module="pan"] ${MIX_SEL} [role="slider"]`).first()).toHaveAttribute('aria-valuenow', '98');
  });
});
