import { test, expect } from '@playwright/test';
import { waitForFlight } from '../fixtures/safari';
import { createSafariSession } from '../../src/features/safari/model';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(session => { if (!localStorage.getItem('pokesql:safari')) localStorage.setItem('pokesql:safari', JSON.stringify(session)); }, createSafariSession());
});

for (const viewport of [{ width: 1440, height: 1050 }, { width: 820, height: 1180 }]) {
  test(`rebuilt towns and routes load local art at ${viewport.width}px`, async ({ page }, info) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await page.getByRole('button', { name: 'Explore', exact: true }).click();
    await page.getByRole('button', { name: 'Hide menu', exact: true }).click();
    for (const [region, id, name] of [
      ['Sinnoh', 'jubilife-city', 'Jubilife City'],
      ['Sinnoh', 'floaroma-town', 'Floaroma Town'],
    ]) {
      await page.locator('.region-map > summary').click();
      await page.getByRole('navigation', { name: 'Regions' }).getByRole('button', { name: region, exact: true }).click();
      await page.getByLabel('Area', { exact: true }).selectOption(id);
      await page.getByRole('button', { name: `Fly to ${name}`, exact: true }).click();
      await waitForFlight(page);
      const map = page.getByRole('group', { name: `${name} exploration map`, exact: true });
      await expect(map).toBeVisible();
      await expect(map.locator('.safari-terrain')).toHaveJSProperty('complete', true);
      expect(await map.locator('.safari-terrain').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(300);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
      await map.screenshot({ path: info.outputPath(`${id}.png`) });
    }
  });
}
