// 04 REVERB mute bleed (Failure-First): with 04 REVERB muted, no live reverb wet gain (per-voice send, master wet,
// or open Reverb Lab audition) may be non-zero, and no track may hold a reverb-baked render, even at MIX 100%.
// Probe: window.__EOSS_PROBE__.getReverbDiagnostics() (DEV only).
import { test, expect } from '@playwright/test';

const PLAY_BTN = '#playBtn';
const REVERB_STRIP = '[data-slot="c2-module-strip"][data-module-id="reverb"]';
const REVERB_CHASSIS = `${REVERB_STRIP} [role="button"][aria-expanded]`;
const POWER_JEWEL = `${REVERB_STRIP} [data-slot="c2-module-power"]`;
const REVERB_LAB = '[data-lab-type="REVERB"]';
const MIX_FADER = `${REVERB_LAB} [data-slot="c2-module-mix"] [data-slot="c2-module-mix-fader-cap"]`;

const readDiagnostics = (page) => page.evaluate(() => window.__EOSS_PROBE__.getReverbDiagnostics());

// Flattens every live reverb wet / send gain into labelled entries. Only non-zero gains are returned (must be [] when muted).
const liveWetGains = (d) => [
  ...d.tracks.map((t) => ({ label: `voice:${t.id}`, value: t.voiceReverbGain })),
  { label: 'master:wetGainNode', value: d.master.wetGain }
].filter((g) => g.value !== null && g.value !== 0);

test.describe('04 REVERB mute bleed (Failure-First probe)', () => {
  test('muted 04 REVERB with Reverb Lab MIX at 100% leaves zero live wet gain and no baked tail', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });

    await test.step('start playback', async () => {
      await page.locator(PLAY_BTN).click();
      await expect.poll(() => page.evaluate(() => window.__astroSonicSynth?.isPlaying), { timeout: 15000 }).toBe(true);
    });

    await test.step('mute the selected track 04 REVERB via its C2 power jewel', async () => {
      const jewel = page.locator(POWER_JEWEL).first();
      await jewel.scrollIntoViewIfNeeded();
      if ((await jewel.getAttribute('aria-checked')) === 'true') await jewel.click();
      await expect(jewel).toHaveAttribute('aria-checked', 'false');
      await expect.poll(async () => (await readDiagnostics(page)).tracks.find((t) => t.selected)?.enabled, { timeout: 10000 }).toBe(false);
    });

    await test.step('open 04 REVERB window (live audition) and drive DRY/WET to 100%', async () => {
      const chassis = page.locator(REVERB_CHASSIS).first();
      await chassis.scrollIntoViewIfNeeded();
      await chassis.click();
      await expect(page.locator(REVERB_LAB)).toBeVisible();
      await page.evaluate(() => window.__EOSS_PROBE__.setTrackModuleMix('reverb', 100));
      await expect(page.locator(MIX_FADER)).toHaveAttribute('aria-valuenow', '100');
    });

    await test.step('probe: zero live reverb wet gain and no reverb-baked render while muted', async () => {
      await expect.poll(async () => liveWetGains(await readDiagnostics(page)), { timeout: 10000 }).toEqual([]);
      await expect.poll(async () => {
        const d = await readDiagnostics(page);
        return d.tracks.filter((t) => !t.enabled && t.renderedWithReverb === true).map((t) => t.id);
      }, { timeout: 10000 }).toEqual([]);
    });

    await test.step('probe: reverb-wet modulation depth and attenuverter stay closed while muted', async () => {
      // Muted send must hard-close every reverb-wet attenuverter (CV zeroed by _writeReverbModGain), regardless of stored depth.
      await expect.poll(async () => {
        const d = await readDiagnostics(page);
        const sel = d.tracks.find((t) => t.selected);
        return (sel?.reverbAttenuverterGain ?? []).filter((v) => v !== null && v !== 0);
      }, { timeout: 10000 }).toEqual([]);
    });
  });


  test('DRY/WET 0% keeps 04 REVERB silent while the track stays enabled', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });

    await test.step('start playback with 04 REVERB enabled on the selected track', async () => {
      await page.locator(PLAY_BTN).click();
      await expect.poll(() => page.evaluate(() => window.__astroSonicSynth?.isPlaying), { timeout: 15000 }).toBe(true);
      const jewel = page.locator(POWER_JEWEL).first();
      await jewel.scrollIntoViewIfNeeded();
      if ((await jewel.getAttribute('aria-checked')) !== 'true') await jewel.click();
      await expect(jewel).toHaveAttribute('aria-checked', 'true');
      await expect.poll(async () => (await readDiagnostics(page)).tracks.find((t) => t.selected)?.enabled, { timeout: 10000 }).toBe(true);
    });

    await test.step('open 04 REVERB and drive DRY/WET to 0%', async () => {
      const chassis = page.locator(REVERB_CHASSIS).first();
      await chassis.scrollIntoViewIfNeeded();
      await chassis.click();
      await expect(page.locator(REVERB_LAB)).toBeVisible();
      await page.evaluate(() => window.__EOSS_PROBE__.setTrackModuleMix('reverb', 0));
      await expect(page.locator(MIX_FADER)).toHaveAttribute('aria-valuenow', '0');
    });

    await test.step('probe: zero live reverb send at DRY/WET 0% while enabled', async () => {
      await expect.poll(async () => liveWetGains(await readDiagnostics(page)), { timeout: 10000 }).toEqual([]);
    });
  });
});
