import { test, expect } from '@playwright/test';
import { createSafariSession } from '../../src/features/safari/model';

// Observe the map loader's requests without background offline precaching.
test.use({ serviceWorkers: 'block' });

test('terrain downloads while map tiles are pending, then the walking map becomes usable', async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 820 });
  await page.addInitScript(session => {
    localStorage.setItem('pokesql:safari', JSON.stringify(session));
    sessionStorage.setItem('pokesql:safari-controls-seen', 'yes');
  }, { ...createSafariSession(), position: { x: 6, y: 8 }, exploration: {
    enabled: true, mapId: 'pallet-town', x: 6, y: 8, direction: 'right', mode: 'walking', autoSurf: false } });
  let terrainRequested = false;
  let releaseTiles!: () => void;
  const gate = new Promise<void>(resolve => { releaseTiles = resolve; });
  await page.route('**/safari/worlds/kanto/pallet-town.tmj', async route => {
    await gate;
    await route.continue();
  });
  await page.route('**/safari/worlds/kanto/pallet-town.world.json', async route => {
    terrainRequested = true;
    releaseTiles();
    await route.continue();
  });
  try {
    await page.goto('/');
    await page.getByRole('button', { name: 'Explore', exact: true }).click();
    await expect.poll(() => terrainRequested, { timeout: 3000 }).toBe(true);
    const map = page.locator('.smooth-overworld');
    await expect(map).toHaveAttribute('data-ready', 'true');
    await expect(map).toHaveAttribute('data-x', '6.000');
    await map.focus();
    await page.keyboard.down('d');
    await expect.poll(async () => Number(await map.getAttribute('data-x'))).toBeGreaterThan(6);
    await page.keyboard.up('d');
  } finally { releaseTiles(); }
});
