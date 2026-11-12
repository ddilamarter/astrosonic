// StagingBay live acceptance: Ingest launcher -> Sanitizer Vault -> CSV airlock -> IndexedDB persistence -> Main Deck track load.
import { test, expect } from '@playwright/test';

const INGEST_LAUNCHER = '[data-slot="launcher-ingest"]';
const OBSERVATORY_LAUNCHER = '[data-slot="launcher-observatory"]';
const CATEGORY_PILL = '[data-slot="vault-category-pill"]';
const SEARCH = '[data-slot="vault-search"]';
const META_GRID = '[data-slot="inspector-meta-grid"]';
const CLONE_BTN = '[data-slot="btn-clone-to-sanitizer"]';
const LOAD_TO_TRACK = '[data-slot="btn-load-selected-dataset"]';
const TOGGLE_VAULT = '[data-slot="ingest-view-vault"]';
const TOGGLE_LEGACY = '[data-slot="ingest-view-legacy"]';
const STOCK_CARD = (id) => `[data-slot="vault-row"][data-asset-id="${id}"]`;
const STAGING_BAY = '[data-slot="staging-bay"]';
const CUSTOM_TABLE = '[data-slot="vault-table-custom"]';
const FACTORY_TABLE = '[data-slot="vault-table-factory"]';
const FACTORY_TAB = '[data-slot="vault-tab-factory"]';
const CUSTOM_TAB = '[data-slot="vault-tab-custom"]';
const DRAWER_OPEN = '[data-slot="sanitizer-drawer"][data-open="true"]';
const DISPLAY_NAME = '[data-slot="asset-display-name"]';
const SAVE_BTN = '[data-slot="btn-save-vault"]';
const LOAD_BTN = '[data-slot="btn-load-selected-dataset"]';
const TRACK_TRIGGER = '[data-slot="c1-dataset-trigger"]';
const VAULT_ROW = '[data-slot="vault-row"]';
const VAULT_DB = 'AstroSonicVault';
const VAULT_STORE = 'custom_datasets';
const SAVED_TITLE = 'E2E Plasma Run';

const CSV_TEXT = ['time,proton_speed', ...Array.from({ length: 240 }, (_, i) => `${i},${(400 + 40 * Math.sin(i / 9)).toFixed(3)}`)].join('\n');

function collectErrors(page) {
  const errors = [];
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
  });
  return errors;
}

// Reads the real AstroSonicVault IndexedDB store and returns saved dataset titles.
function vaultTitles(page) {
  return page.evaluate(
    ({ dbName, store }) =>
      new Promise((resolve, reject) => {
        const req = indexedDB.open(dbName);
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(store)) {
            db.close();
            resolve([]);
            return;
          }
          const all = db.transaction(store, 'readonly').objectStore(store).getAll();
          all.onsuccess = () => {
            const titles = (all.result || []).map((r) => r.metadata && r.metadata.title);
            db.close();
            resolve(titles);
          };
          all.onerror = () => reject(all.error);
        };
      }),
    { dbName: VAULT_DB, store: VAULT_STORE }
  );
}

async function openIngestVault(page) {
  await page.locator(OBSERVATORY_LAUNCHER).first().click();
  await expect(page.locator(STAGING_BAY)).toBeVisible();
}

test.describe('StagingBay live Ingest entry point', () => {
  test('Ingest launcher mounts StagingBay with non-zero geometry and tabs switch via real clicks', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('/', { waitUntil: 'networkidle' });
    await openIngestVault(page);

    const box = await page.locator(STAGING_BAY).boundingBox();
    expect(box.width).toBeGreaterThan(300);
    expect(box.height).toBeGreaterThan(300);

    const overflow = await page.locator(STAGING_BAY).evaluate((el) => ({ sw: el.scrollWidth, cw: el.clientWidth }));
    expect(overflow.sw).toBeLessThanOrEqual(overflow.cw + 1);

    await expect(page.locator(FACTORY_TABLE)).toBeVisible();
    await expect(page.locator(FACTORY_TAB)).toHaveAttribute('aria-selected', 'true');

    await page.locator(CUSTOM_TAB).click();
    await expect(page.locator(CUSTOM_TAB)).toHaveAttribute('aria-selected', 'true');
    const tableBox = await page.locator(CUSTOM_TABLE).boundingBox();
    expect(tableBox.width).toBeGreaterThan(0);
    expect(tableBox.height).toBeGreaterThan(0);

    await page.locator(FACTORY_TAB).click();
    await expect(page.locator(FACTORY_TABLE)).toBeVisible();
    await expect(page.locator(FACTORY_TAB)).toHaveAttribute('aria-selected', 'true');

    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('CSV save persists to IndexedDB, survives reload, and Load to Track assigns the Main Deck track', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('/', { waitUntil: 'networkidle' });
    await openIngestVault(page);

    await page.locator(`${STAGING_BAY} input[type="file"]`).setInputFiles({
      name: 'e2e_plasma.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(CSV_TEXT)
    });
    await expect(page.locator(DRAWER_OPEN)).toBeVisible();

    await page.locator(DISPLAY_NAME).fill(SAVED_TITLE);
    await page.locator(SAVE_BTN).click();
    await expect(page.locator(DRAWER_OPEN)).toHaveCount(0);

    await expect(page.locator(VAULT_ROW, { hasText: SAVED_TITLE })).toBeVisible();
    await expect.poll(() => vaultTitles(page), { timeout: 15000 }).toContain(SAVED_TITLE);

    await page.reload({ waitUntil: 'networkidle' });
    await openIngestVault(page);
    await page.locator(CUSTOM_TAB).click();
    const savedRow = page.locator(VAULT_ROW, { hasText: SAVED_TITLE });
    await expect(savedRow).toBeVisible({ timeout: 15000 });

    await savedRow.click();
    await page.locator(LOAD_BTN).click();
    await expect(page.locator(TRACK_TRIGGER, { hasText: SAVED_TITLE }).first()).toBeVisible({ timeout: 15000 });

    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('top bar exposes a single OBSERVATORY launcher (no INGEST duplicate) and opens the unified lab with 24 stock assets', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('/', { waitUntil: 'networkidle' });

    await expect(page.locator(OBSERVATORY_LAUNCHER)).toHaveCount(1);
    await expect(page.locator(INGEST_LAUNCHER)).toHaveCount(0);
    await expect(page.locator(OBSERVATORY_LAUNCHER)).toHaveText(/OBSERVATORY/);

    await page.locator(OBSERVATORY_LAUNCHER).first().click();
    await expect(page.locator(STAGING_BAY)).toBeVisible();
    await expect(page.locator(TOGGLE_VAULT)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator(TOGGLE_LEGACY)).toHaveText(/LEGACY INGEST LAB/);
    await expect(page.locator(FACTORY_TAB)).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator(VAULT_ROW)).toHaveCount(24);

    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('category pills and search filter the 24 datasets; selecting a row shows metaFields provenance', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.locator(OBSERVATORY_LAUNCHER).first().click();
    await expect(page.locator(VAULT_ROW)).toHaveCount(24);

    const pills = page.locator(CATEGORY_PILL);
    await expect(pills.first()).toHaveAttribute('data-category', 'ALL');
    const pillCount = await pills.count();
    expect(pillCount).toBeGreaterThan(2);

    await pills.nth(1).click();
    const filtered = await page.locator(VAULT_ROW).count();
    expect(filtered).toBeGreaterThan(0);
    expect(filtered).toBeLessThan(24);

    await pills.first().click();
    await expect(page.locator(VAULT_ROW)).toHaveCount(24);

    await page.locator(SEARCH).fill('Pulsars');
    await expect(page.locator(VAULT_ROW).first()).toBeVisible();
    const searched = await page.locator(VAULT_ROW).count();
    expect(searched).toBeGreaterThan(0);
    expect(searched).toBeLessThan(24);
    await page.locator(SEARCH).fill('');
    await expect(page.locator(VAULT_ROW)).toHaveCount(24);

    await page.locator(STOCK_CARD('psr-vela')).click();
    await expect(page.locator(META_GRID)).toBeVisible();
    await expect(page.locator(META_GRID)).toContainText('Object Class');

    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('[ CLONE TO SANITIZER ] on a factory dataset opens the drawer and the saved derivative survives reload', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.locator(OBSERVATORY_LAUNCHER).first().click();

    await page.locator(STOCK_CARD('psr-vela')).click();
    await page.locator(CLONE_BTN).click();
    await expect(page.locator(DRAWER_OPEN)).toBeVisible();
    await expect(page.locator('[data-slot="draft-indicator"]')).toBeVisible();

    await page.locator(DISPLAY_NAME).fill(SAVED_TITLE);
    await page.locator(SAVE_BTN).click();
    await expect(page.locator(DRAWER_OPEN)).toHaveCount(0);
    await expect.poll(() => vaultTitles(page), { timeout: 15000 }).toContain(SAVED_TITLE);

    await page.reload({ waitUntil: 'networkidle' });
    await page.locator(OBSERVATORY_LAUNCHER).first().click();
    await page.locator(CUSTOM_TAB).click();
    await expect(page.locator(VAULT_ROW, { hasText: SAVED_TITLE })).toBeVisible({ timeout: 15000 });

    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('[ LOAD TO TRACK ] on a factory dataset loads it onto the Main Deck with zero console/page errors', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.locator(OBSERVATORY_LAUNCHER).first().click();

    await page.locator(STOCK_CARD('psr-vela')).click();
    await page.locator(LOAD_TO_TRACK).click();
    await expect(page.locator(TRACK_TRIGGER, { hasText: /PSR|Vela/i }).first()).toBeVisible({ timeout: 15000 });

    expect(errors, errors.join('\n')).toEqual([]);
  });
});

