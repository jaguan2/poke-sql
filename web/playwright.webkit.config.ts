import { defineConfig } from '@playwright/test';
import base from './playwright.config';

/** Safari-engine coverage for startup and primary desktop/tablet editing flows. */
export default defineConfig({
  ...base,
  outputDir: './test-results/webkit',
  testMatch: ['**/browser/startup.spec.ts', '**/browser/editor-controls.spec.ts', '**/browser/gameplay-settings.spec.ts'],
  use: { ...base.use, browserName: 'webkit', channel: undefined },
});
