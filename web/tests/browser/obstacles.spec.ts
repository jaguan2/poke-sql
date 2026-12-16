import { downloadOfflinePacks } from '../fixtures/offline-packs';
import { test, expect, type Page } from '@playwright/test';
import { createSafariSession } from '../../src/features/safari/model';
import { zoneById, type ZoneId, type Direction } from '../../src/features/safari/zones';
import { collectionSnapshot } from '../fixtures/pc';

async function seed(page: Page, map: ZoneId, x: number, y: number, direction: Direction, smooth = false) {
  await page.addInitScript(session => {
    if (!localStorage.getItem('pokesql:safari')) localStorage.setItem('pokesql:safari', JSON.stringify(session));
    sessionStorage.setItem('pokesql:safari-controls-seen', 'yes');
  }, { ...createSafariSession(map), position: { x, y }, direction, bag: { repelSteps: 90, charmEnabled: false },
    ...(smooth ? { exploration: { enabled: true, mapId: map, x, y, direction, mode: 'walking', autoSurf: false, generation: 4 } } : {}) });
  await page.goto('/'); await page.getByRole('button', { name: 'Explore', exact: true }).click();
  if (smooth) await expect(page.locator('.smooth-overworld')).toHaveAttribute('data-ready', 'true');
}
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:safari')!));

for (const smooth of [false, true]) {
  test(`Cut uses the shared action, blocks walking until cleared and persists offline in ${smooth ? 'Smooth' : 'Classic'}`, async ({ page, context }, info) => {
    await page.emulateMedia({ reducedMotion: 'reduce' }); await seed(page, 'viridian-city', 11, 25, 'up', smooth);
    const map = page.locator(smooth ? '.smooth-overworld' : '.safari-map'); const collection = await collectionSnapshot(page);
    await map.focus(); await page.keyboard.down('w'); await page.waitForTimeout(180); await page.keyboard.up('w');
    if (smooth) expect(Number(await map.getAttribute('data-y'))).toBeGreaterThan(24.6);
    else await expect(map.locator('.safari-player')).toHaveAttribute('data-y', '25');
    await page.keyboard.press('e'); const dialogue = page.getByRole('dialog', { name: 'Cut', exact: true }); await expect(dialogue).toBeVisible();
    const before = await saved(page); await dialogue.getByRole('button', { name: 'Cancel', exact: true }).click();
    expect((await saved(page)).fieldObstacles).toBeUndefined();
    await map.focus(); await page.keyboard.press('e'); await dialogue.getByRole('button', { name: 'Cut', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'The tree was cut down.' })).toBeVisible();
    const after = await saved(page); expect(after.bag).toEqual(before.bag); expect(after.steps).toBe(before.steps); expect(await collectionSnapshot(page)).toEqual(collection);
    await map.screenshot({ path: info.outputPath('cut-cleared.png') });
    await map.focus(); await page.keyboard.down('w'); await page.waitForTimeout(300); await page.keyboard.up('w'); await page.waitForTimeout(100);
    if (smooth) expect(Number(await map.getAttribute('data-y'))).toBeLessThan(24.6);
    else expect((await saved(page)).position.y).toBeLessThan(25);
    await page.getByText('SQL available offline', { exact: true }).waitFor(); await downloadOfflinePacks(page, ['kanto', 'hoenn']); await context.setOffline(true);
    const edits = (await saved(page)).fieldObstacles;
    await page.reload(); await page.getByRole('button', { name: 'Explore', exact: true }).click();
    expect((await saved(page)).fieldObstacles).toEqual(edits);
    if (smooth) await expect(map).toHaveAttribute('data-ready', 'true');
    else await expect(map.locator('.field-obstacle[data-id="event-1"]')).toHaveAttribute('data-removed', 'true');
  });
}

test('Rock Smash clears the native Rusturf rock through a map click and keeps the neighboring rock', async ({ page }, info) => {
  await seed(page, 'rusturf-tunnel', 23, 5, 'right');
  const map = page.locator('.safari-map'); await map.click({ position: { x: 70, y: 70 } });
  const dialogue = page.getByRole('dialog', { name: 'Rock Smash', exact: true }); await expect(dialogue).toBeVisible();
  await dialogue.getByRole('button', { name: 'Rock Smash', exact: true }).click();
  await expect(map.locator('.field-obstacle[data-x="24"][data-y="5"]')).toHaveAttribute('data-removed', 'true');
  await expect(map.locator('.field-obstacle[data-x="24"][data-y="5"]')).toHaveCSS('opacity', '0');
  await expect(map.locator('.field-obstacle[data-x="24"][data-y="4"]')).toHaveAttribute('data-removed', 'false');
  await map.screenshot({ path: info.outputPath('rock-smash.png') });
});

test('confirming a field action from its button does not resume a held Classic walking key', async ({ page }) => {
  await seed(page, 'viridian-city', 11, 25, 'up');
  await page.locator('.safari-map').focus(); await page.keyboard.down('w');
  await page.getByRole('button', { name: 'Interact', exact: true }).click();
  await page.getByRole('dialog', { name: 'Cut', exact: true }).getByRole('button', { name: 'Cut', exact: true }).click();
  await page.waitForTimeout(250); await page.keyboard.up('w');
  expect((await saved(page)).position).toEqual({ x: 11, y: 25 });
  expect((await saved(page)).steps).toBe(0);
});

for (const viewport of [{ width: 820, height: 1180 }, { width: 1180, height: 820 }]) {
  test(`Strength pushes, refuses a wall and resets safely on tablet ${viewport.width}`, async ({ browser }, info) => {
    const context = await browser.newContext({ viewport, hasTouch: true }); const page = await context.newPage();
    try {
      await seed(page, 'slowpoke-well-b1f', 4, 2, 'left');
      const collection = await collectionSnapshot(page), map = page.locator('.safari-map');
      await page.getByRole('button', { name: 'Interact', exact: true }).tap();
      const dialogue = page.getByRole('dialog', { name: 'Strength', exact: true }); await expect(dialogue).toBeVisible();
      await dialogue.getByRole('button', { name: 'Strength', exact: true }).tap();
      await expect(map.locator('.field-obstacle[data-kind="strength"]')).toHaveAttribute('data-x', '2');
      expect((await saved(page)).steps).toBe(0); expect((await saved(page)).bag.repelSteps).toBe(90);
      await map.focus(); await page.keyboard.press('a');
      await page.keyboard.press('e'); await dialogue.getByRole('button', { name: 'Strength', exact: true }).tap();
      await expect(page.getByRole('status').filter({ hasText: 'The boulder cannot move that way.' })).toBeVisible();
      await page.screenshot({ path: info.outputPath('strength-boulder.png') });
      await page.getByRole('button', { name: 'Reset boulders', exact: true }).tap();
      await page.getByRole('dialog', { name: 'Reset boulders', exact: true }).getByRole('button', { name: 'Reset boulders', exact: true }).tap();
      await expect(map.locator('.field-obstacle[data-kind="strength"]')).toHaveAttribute('data-x', '3');
      expect((await saved(page)).position).toEqual(zoneById('slowpoke-well-b1f').start);
      expect(await collectionSnapshot(page)).toEqual(collection);
      await page.reload(); await page.getByRole('button', { name: 'Explore', exact: true }).click();
      await expect(map.locator('.field-obstacle[data-kind="strength"]')).toHaveAttribute('data-x', '3');
    } finally { await context.close(); }
  });
}
