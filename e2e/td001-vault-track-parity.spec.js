// TD-001: a conditioned (Edit Prep) User Vault asset must render identically in Vault [ PLAY ]
// and on Zone C1 Track 1 with the C2 modules bypassed. Probe: window.__EOSS_PROBE__ (DEV only).
import { test, expect } from '@playwright/test';

const INGEST_LAUNCHER = '[data-slot="launcher-observatory"]';
const STAGING_BAY = '[data-slot="staging-bay"]';
const CUSTOM_TAB = '[data-slot="vault-tab-custom"]';
const DRAWER_OPEN = '[data-slot="sanitizer-drawer"][data-open="true"]';
const DISPLAY_NAME = '[data-slot="asset-display-name"]';
const GATE_TOGGLE = '[data-slot="prep-gate"]';
const SAVE_BTN = '[data-slot="btn-save-vault"]';
const VAULT_ROW = '[data-slot="vault-row"]';
const AUDITION_BTN = '[data-slot="btn-audition"]';
const LOAD_BTN = '[data-slot="btn-load-selected-dataset"]';
const TRACK_STRIP = '[data-slot="c1-track-strip"]';
const TRACK_TRIGGER = '[data-slot="c1-dataset-trigger"]';
const C2_MODULE_STRIP = '[data-slot="c2-module-strip"]';
const C2_BYPASS = '[data-slot="c2-master-bypass"]';
const PLAY_BTN = '#playBtn';
const CLOSE_LAB = 'button[aria-label="Close lab"]';
const SAVED_TITLE = 'TD001 Parity Run';
const RMS_TOL = 0.01;

// Aggressive Edit Prep signal: dips, spikes and a slew so conditioning audibly changes the trace.
const CSV_TEXT = [
  'time,proton_speed',
  ...Array.from({ length: 240 }, (_, i) => {
    const dip = i % 17 === 0 ? 120 : 0;
    const spike = i % 53 === 0 ? 900 : 0;
    return `${i},${(400 + 40 * Math.sin(i / 9) - dip + spike).toFixed(3)}`;
  })
].join('\n');

test.describe('TD-001 Vault vs Track 1 conditioned parity', () => {
  test('Vault [ PLAY ] and Zone C1 Track 1 (C2 bypassed) render the same prepared buffer', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });

    await test.step('stage a custom CSV in Staging Lab and apply aggressive Edit Prep', async () => {
      await page.locator(INGEST_LAUNCHER).first().click();
      await expect(page.locator(STAGING_BAY)).toBeVisible();
      await page.locator(`${STAGING_BAY} input[type="file"]`).setInputFiles({
        name: 'td001_parity.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(CSV_TEXT)
      });
      await expect(page.locator(DRAWER_OPEN)).toBeVisible();
      await page.locator(DISPLAY_NAME).fill(SAVED_TITLE);
      await page.locator(GATE_TOGGLE).check();
      await page.locator(SAVE_BTN).click();
      await expect(page.locator(DRAWER_OPEN)).toHaveCount(0);
    });

    await test.step('Vault [ PLAY ] produces a non-empty prepared buffer', async () => {
      await page.locator(CUSTOM_TAB).click();
      await page.locator(VAULT_ROW, { hasText: SAVED_TITLE }).click();
      await page.locator(AUDITION_BTN).click();
      await expect
        .poll(() => page.evaluate(() => window.__EOSS_PROBE__.getVaultBufferStats().length), { timeout: 15000 })
        .toBeGreaterThan(0);
    });

    await test.step('assign the asset to Zone C1 Track 1 from the Vault, then close the lab', async () => {
      await page.locator(VAULT_ROW, { hasText: SAVED_TITLE }).first().click();
      await page.locator(LOAD_BTN).click();
      await page.locator(CLOSE_LAB).click();
      await expect(page.locator(STAGING_BAY)).toHaveCount(0);
      await expect(page.locator(TRACK_TRIGGER, { hasText: SAVED_TITLE }).first()).toBeVisible({ timeout: 15000 });
    });

    await test.step('bypass C2 modules to RAW (Track 1 only)', async () => {
      await expect(page.locator(C2_BYPASS)).toHaveAttribute('aria-checked', 'true');
      await page.locator(C2_BYPASS).click();
      await expect(page.locator(C2_BYPASS)).toHaveAttribute('aria-checked', 'false');
      await expect
        .poll(() => page.evaluate(() => window.__astroSonicSynth._isRackBypassed()), { timeout: 15000 })
        .toBe(true);
      await expect(page.locator(C2_MODULE_STRIP).first()).toBeVisible();
    });

    await test.step('trigger playback and read Track 1 buffer', async () => {
      await page.locator(PLAY_BTN).click();
      await expect
        .poll(() => page.evaluate(() => window.__EOSS_PROBE__.getTrackBufferStats(0).length), { timeout: 15000 })
        .toBeGreaterThan(0);
    });

    const track = await page.evaluate(() => window.__EOSS_PROBE__.getTrackBufferStats(0));
    const vault = await page.evaluate(() => window.__EOSS_PROBE__.getVaultBufferStats());

    expect(Math.abs(vault.rms - track.rms), `rms vault=${vault.rms} track=${track.rms}`).toBeLessThan(RMS_TOL);
    expect(track.head, 'head sample parity').toEqual(vault.head);
  });
});
