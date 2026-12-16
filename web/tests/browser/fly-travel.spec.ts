import { downloadOfflinePacks } from '../fixtures/offline-packs';
import { test, expect, type Page } from '@playwright/test';
import { createSafariSession } from '../../src/features/safari/model';
import { createBag } from '../../src/features/safari/bag-model';
import { collectionSnapshot } from '../fixtures/pc';

async function seed(page: Page, smooth = false) {
  await page.addInitScript(session => {
    if (!localStorage.getItem('pokesql:safari')) localStorage.setItem('pokesql:safari', JSON.stringify(session));
    sessionStorage.setItem('pokesql:safari-controls-seen', 'yes');
  }, { ...createSafariSession('pallet-town'), bag: { ...createBag(), repelSteps: 95 },
    ...(smooth ? { exploration: { enabled: true, mapId: 'pallet-town', x: 6, y: 8, direction: 'up', mode: 'walking', autoSurf: false, generation: 7 } } : {}) });
  await page.goto('/');
}
async function choose(page: Page, id = 'viridian-city', region?: string) {
  await page.locator('.region-map > summary').click();
  if (region) await page.getByRole('navigation', { name: 'Regions', exact: true }).getByRole('button', { name: region, exact: true }).click();
  await page.getByRole('combobox', { name: 'Area', exact: true }).selectOption(id);
}
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:safari')!));

for (const viewport of [{ width: 1440, height: 1100 }, { width: 820, height: 1180 }, { width: 1180, height: 820 }]) {
  test(`Eon Flute flight picks up and lands without party, Bag or ownership changes at ${viewport.width}`, async ({ page }, info) => {
    await page.setViewportSize(viewport); await page.emulateMedia({ reducedMotion: 'no-preference' }); await seed(page);
    const before = await collectionSnapshot(page);
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Bag', exact: true }).click();
    await page.getByRole('button', { name: 'Key Items', exact: true }).click();
    await page.getByRole('button', { name: /Eon Flute/ }).click();
    await page.locator('.bag-page').getByRole('button', { name: 'Use', exact: true }).click();
    await expect(page.locator('.region-map')).toHaveAttribute('open', '');
    await page.getByRole('combobox', { name: 'Area', exact: true }).selectOption('viridian-city');
    await page.getByRole('combobox', { name: 'Flying Pokémon', exact: true }).selectOption('latias');
    await page.getByRole('button', { name: 'Fly to Viridian City', exact: true }).click();
    const flight = page.getByRole('dialog', { name: 'Eon Flute flight', exact: true });
    await expect(flight).toHaveAttribute('data-stage', 'pickup');
    expect((await saved(page)).zoneId).toBe('pallet-town');
    await page.keyboard.down('d'); await page.waitForTimeout(80); await page.keyboard.up('d');
    expect((await saved(page)).steps).toBe(0);
    await expect(page.locator('.safari-player')).toHaveCSS('visibility', 'hidden');
    await page.screenshot({ path: info.outputPath('latias-pickup.png') });
    await expect(flight).toHaveAttribute('data-stage', 'arrive');
    expect((await saved(page)).zoneId).toBe('viridian-city');
    await page.screenshot({ path: info.outputPath('latias-arrival.png') });
    await expect(flight).toHaveCount(0);
    await expect(page.locator('.safari-map')).toBeFocused();
    const arrival = await saved(page); expect(arrival.bag.repelSteps).toBe(95); expect(arrival.steps).toBe(0);
    expect(arrival.catches).toBe(0); expect(await collectionSnapshot(page)).toEqual(before);
    await page.reload(); await page.getByRole('button', { name: 'Explore', exact: true }).click();
    expect((await saved(page)).zoneId).toBe('viridian-city'); await expect(flight).toHaveCount(0);
  });
}

test('flight cancellation and an unavailable destination leave the origin save intact', async ({ page }) => {
  await seed(page); await page.getByRole('button', { name: 'Explore', exact: true }).click();
  const before = await saved(page);
  await page.route('**/safari/kanto/viridian-city.png', async route => {
    await new Promise(resolve => setTimeout(resolve, 1200)); await route.continue().catch(() => {});
  });
  await choose(page); await page.getByRole('button', { name: 'Fly to Viridian City', exact: true }).click();
  const flight = page.getByRole('dialog', { name: 'Eon Flute flight', exact: true });
  await flight.getByRole('button', { name: 'Cancel flight', exact: true }).click();
  await expect(flight).toHaveCount(0); expect(await saved(page)).toEqual(before);
  await page.unroute('**/safari/kanto/viridian-city.png');
  await page.route('**/safari/kanto/viridian-city.png', route => route.abort());
  await choose(page); await page.getByRole('button', { name: 'Fly to Viridian City', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Could not prepare this flight');
  await expect(flight).toHaveCount(0); expect(await saved(page)).toEqual(before);
});

test('reload during pickup keeps the origin and reload during landing keeps a settled destination', async ({ page }) => {
  await seed(page); await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await choose(page); await page.getByRole('button', { name: 'Fly to Viridian City', exact: true }).click();
  const flight = page.getByRole('dialog', { name: 'Eon Flute flight', exact: true });
  await expect(flight).toHaveAttribute('data-stage', 'pickup');
  await page.reload(); await page.getByRole('button', { name: 'Explore', exact: true }).click();
  expect((await saved(page)).zoneId).toBe('pallet-town'); await expect(flight).toHaveCount(0);
  await choose(page); await page.getByRole('button', { name: 'Fly to Viridian City', exact: true }).click();
  await expect(flight).toHaveAttribute('data-stage', 'arrive');
  await page.reload(); await page.getByRole('button', { name: 'Explore', exact: true }).click();
  const arrival = await saved(page); expect(arrival.zoneId).toBe('viridian-city'); expect(arrival.bag.repelSteps).toBe(95);
  await expect(flight).toHaveCount(0);
});

test('the flute cue follows the existing sound-effects preference', async ({ page }) => {
  await page.addInitScript(() => {
    const calls: string[] = []; Object.assign(window, { playedCues: calls });
    HTMLMediaElement.prototype.play = function () { calls.push(this.src); return Promise.resolve(); };
  });
  await seed(page); await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await page.getByRole('button', { name: 'Sound effects', exact: true }).click();
  await choose(page); await page.getByRole('button', { name: 'Fly to Viridian City', exact: true }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { playedCues: string[] }).playedCues.some(src => src.endsWith('/travel/flute.wav')))).toBe(true);
  await page.getByRole('button', { name: 'Skip animation', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Eon Flute flight', exact: true })).toHaveCount(0);
});

test('Smooth flight reloads at the settled destination offline and falls back to Classic for other regions', async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await seed(page, true);
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await expect(page.locator('.smooth-overworld')).toHaveAttribute('data-ready', 'true');
  await page.getByText('SQL available offline', { exact: true }).waitFor(); await downloadOfflinePacks(page, ['kanto', 'sinnoh']); await context.setOffline(true);
  await choose(page); await page.getByRole('button', { name: 'Fly to Viridian City', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Eon Flute flight', exact: true })).toHaveCount(0);
  await expect(page.locator('.smooth-overworld')).toHaveAttribute('data-map', 'viridian-city');
  expect((await saved(page)).exploration.generation).toBe(8);
  await page.reload(); await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await expect(page.locator('.smooth-overworld')).toHaveAttribute('data-map', 'viridian-city');
  await choose(page, 'twinleaf-town', 'Sinnoh'); await page.getByRole('button', { name: 'Fly to Twinleaf Town', exact: true }).click();
  await expect(page.getByRole('group', { name: 'Twinleaf Town exploration map', exact: true })).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Eon Flute flight', exact: true })).toHaveCount(0);
  expect((await saved(page)).exploration.enabled).toBe(false); expect((await saved(page)).bag.repelSteps).toBe(95);
});

test('walking into water asks once, Cancel clears held movement, and walking ashore dismounts', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(session => localStorage.setItem('pokesql:safari', JSON.stringify(session)), {
    ...createSafariSession('route-103'), position: { x: 21, y: 9 }, direction: 'right',
    exploration: { enabled: true, mapId: 'route-103', x: 21, y: 9, direction: 'right', mode: 'walking', autoSurf: false },
  });
  await page.goto('/'); await page.getByRole('button', { name: 'Explore', exact: true }).click();
  const map = page.locator('.smooth-overworld'); await expect(map).toHaveAttribute('data-ready', 'true');
  await map.focus(); await page.keyboard.down('d');
  const surf = page.getByRole('dialog', { name: 'Surf', exact: true }); await expect(surf).toBeVisible();
  await surf.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.waitForTimeout(650); await expect(surf).toHaveCount(0); await expect(map).toHaveAttribute('data-mode', 'walking');
  await page.keyboard.up('d'); await page.keyboard.down('d'); await expect(surf).toBeVisible(); await page.keyboard.up('d');
  await surf.getByRole('button', { name: 'Surf', exact: true }).click();
  await expect(map).toHaveAttribute('data-mode', 'surfing');
  await map.locator('.overworld-viewport').screenshot({ path: info.outputPath('animated-lapras.png') });
  await map.focus(); await page.keyboard.down('a'); await expect(map).toHaveAttribute('data-mode', 'walking'); await page.keyboard.up('a');
  await expect(surf).toHaveCount(0);
});
