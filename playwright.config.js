import { defineConfig, devices } from '@playwright/test';

const PORT = 3000;
const HOST = 'localhost';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  // @audit sweeps run only when explicitly requested via -g / --grep.
  grepInvert: process.argv.some((a) => a === '-g' || a.startsWith('--grep')) ? undefined : /@audit/,
  workers: process.env.CI ? 1 : 2,
  retries: 0,
  timeout: 60_000,
  reporter: [['list']],
  use: {
    baseURL: `http://${HOST}:${PORT}`,
    headless: true,
    trace: 'off'
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        browserName: 'chromium',
        headless: true,
        viewport: { width: 1366, height: 768 },
        deviceScaleFactor: 1.25
      }
    }
  ],
  webServer: {
    command: 'npm run dev -- --port 3000 --strictPort --open=false',
    url: `http://${HOST}:${PORT}`,
    reuseExistingServer: true,
    timeout: 120_000
  }
});
