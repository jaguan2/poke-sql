import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests',
  testIgnore: ['**/desktop/**', '**/updates/**', '**/screenshots/**'],
  fullyParallel: false,
  workers: 1,
  // Keep normal runs from clearing staged review/upgrade evidence in this folder.
  outputDir: './test-results/browser-engine',
  timeout: 30000,
  use: { baseURL: 'http://127.0.0.1:4175', channel: process.env.PLAYWRIGHT_CHANNEL ?? 'chrome', trace: 'retain-on-failure' },
  // Own the test server: a reused preview could point at another checkout or
  // serve stale assets and make a broken change appear to pass.
  webServer: { command: 'npm run preview -- --host 127.0.0.1 --port 4175 --strictPort', url: 'http://127.0.0.1:4175', reuseExistingServer: false },
});
