// Sound Shaper Sweep Auditor (6-module "Watch + Listen"): see SHAPER_TRIAGE block at the end of this file.
// Triage crawler ("LISTEN + LOOK"): 6-cell smoke matrix (<15s).
// Cells: 2 presets x 09 RHYTHM mix [0, 50, 100] (set via store, not keyboard) + 04 REVERB muted @100%.
// Per cell: captureLiveAudio (RMS/crest), inspectLayout (overflow/LED), getReverbDiagnostics (live wet gain).
// Prints a TRIAGE TABLE; failure-only screenshots go to test-results/triage-failures/.
// Override with TRIAGE_MATRIX='{"presets":2,"densityLevels":[0,50,100],"reverbMix":100,"captureMs":450}'.
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fmt } from './helpers/triageReporter.js';

const CFG = {
  presets: 2,
  densityLevels: [0, 50, 100],
  reverbMix: 100,
  captureMs: 450,
  ...JSON.parse(process.env.TRIAGE_MATRIX || '{}')
};
const SHOT_DIR = path.resolve(process.cwd(), 'test-results', 'triage-failures');
const PLAY_BTN = '#playBtn';
const PRESET_SELECT = '[data-slot="c0-preset-select"]';
const power = (id) => `[data-slot="c2-module-strip"][data-module-id="${id}"] [data-slot="c2-module-power"]`;
const chassis = (id) => `[data-slot="c2-module-strip"][data-module-id="${id}"] [role="button"][aria-expanded]`;
const REVERB_LAB = '[data-lab-type="REVERB"]';
const MIX_FADER = `${REVERB_LAB} [data-slot="c2-module-mix"] [data-slot="c2-module-mix-fader-cap"]`;

// Live reverb wet / send gain of the selected (muted) track only: 1 if non-zero, 0 if silent, -1 if no selected track (fail-closed).
const liveWetCount = (d) => {
  const muted = d.tracks.find((t) => t.selected);
  if (!muted) return -1;
  return muted.voiceReverbGain !== null && muted.voiceReverbGain !== 0 ? 1 : 0;
};
const probe = (page, fn, arg) => page.evaluate(([name, a]) => window.__EOSS_PROBE__[name](a), [fn, arg]);
// Close every open floating lab so the rack C2 jewel is not covered by a lab overlay.
const closeLabs = async (page) => {
  const close = page.locator('[data-lab-type] [aria-label="Close lab"]');
  await expect.poll(async () => {
    if (await close.count()) await close.first().click();
    return close.count();
  }, { timeout: 10000 }).toBe(0);
};



test.describe('TRIAGE crawler (LISTEN + LOOK)', () => {
  test('smoke matrix: presets x 09 RHYTHM mix x 04 REVERB mute', async ({ page }) => {
    test.setTimeout(60000);
    const rows = [];

    const muteReverb = async () => {
      await closeLabs(page);
      const jewel = page.locator(power('reverb')).first();
      if ((await jewel.getAttribute('aria-checked')) === 'true') await jewel.click();
      await expect(jewel).toHaveAttribute('aria-checked', 'false');
      const lab = page.locator(REVERB_LAB);
      if (!(await lab.isVisible().catch(() => false))) await page.locator(chassis('reverb')).first().click();
      await expect(lab).toBeVisible();
      await page.evaluate((mix) => window.__EOSS_PROBE__.setTrackModuleMix('reverb', mix), CFG.reverbMix);
      return true;
    };

    // One cell: setup -> live audio + layout + reverb probes -> PASS/FAIL row (screenshot only on FAIL).
    const runCell = async (cell, setup = async () => true, extraOk = () => true) => {
      const m = { rms: NaN, crestDb: NaN, overflow: -1, led: -1, wet: -1, ok: false, detail: '' };
      try {
        const setupOk = await setup();
        await expect.poll(() => page.evaluate(() => window.__astroSonicSynth?.isPlaying), { timeout: 15000 }).toBe(true);
        // Deterministic poll (no sleep): re-capture until the 450ms window contains audible output (bounded).
        let audio = null;
        await expect.poll(async () => {
          audio = await probe(page, 'captureLiveAudio', CFG.captureMs);
          return audio?.rms ?? 0;
        }, { timeout: 8000 }).toBeGreaterThan(0).catch(() => {});
        const layout = await page.evaluate(() => window.__EOSS_PROBE__.inspectLayout());
        const wet = liveWetCount(await page.evaluate(() => window.__EOSS_PROBE__.getReverbDiagnostics()));
        Object.assign(m, {
          rms: audio?.rms ?? NaN,
          crestDb: audio?.crestDb ?? NaN,
          overflow: layout?.overflow.length ?? -1,
          led: layout?.ledMismatch.length ?? -1,
          wet,
          detail: setupOk ? '' : 'setup-unreached'
        });
        m.ok = setupOk && Boolean(audio) && m.rms > 0 && layout?.ok === true && extraOk(m);
      } catch (e) {
        m.detail = String(e.message).split('\n')[0];
      }
      rows.push({ cell, ...m });
      if (!m.ok && !page.isClosed()) {
        fs.mkdirSync(SHOT_DIR, { recursive: true });
        await page.screenshot({ path: path.join(SHOT_DIR, `${cell.replace(/[^a-z0-9]+/gi, '_')}.png`) }).catch(() => {});
      }
    };

    await page.goto('/', { waitUntil: 'networkidle' });
    await page.locator(PLAY_BTN).click();
    await expect.poll(() => page.evaluate(() => window.__astroSonicSynth?.isPlaying), { timeout: 15000 }).toBe(true);

    const keys = await page.locator(`${PRESET_SELECT} option`).evaluateAll((os) => os.map((o) => o.value).filter(Boolean));
    const presets = keys.length ? keys.slice(0, CFG.presets) : [null];

    for (const key of presets) {
      const tag = key || 'current';
      if (key) {
        await page.locator(PRESET_SELECT).selectOption(key);
        await expect(page.locator(PRESET_SELECT)).toHaveValue(key);
      }
      await closeLabs(page);
      for (const level of CFG.densityLevels) {
        await runCell(`${tag} | 09 RHYTHM @${level}%`, async () => probe(page, 'setTrackModuleMix', ['density', level]));
      }
      await runCell(`${tag} | 04 REVERB muted @${CFG.reverbMix}%`, muteReverb, (m) => m.wet === 0);
    }

    console.log('TRIAGE TABLE');
    for (const r of rows) {
      const status = r.ok ? 'PASS' : 'FAIL';
      console.log(`${status} ${r.cell.padEnd(36)} rms=${fmt(r.rms)} crest=${fmt(r.crestDb, 2)}dB reverbWet=${r.wet} overflow=${r.overflow} ledMismatch=${r.led}${r.detail ? ` [${r.detail}]` : ''}`);
    }
    const failed = rows.filter((r) => !r.ok).map((r) => r.cell);
    expect(failed, 'failing triage cells').toEqual([]);
  });
});
