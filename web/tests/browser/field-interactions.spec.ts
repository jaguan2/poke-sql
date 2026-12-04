import { test, expect, type Page } from '@playwright/test';
import { createSafariSession } from '../../src/features/safari/model';
import type { Direction, ZoneId } from '../../src/features/safari/zones';

async function seed(page: Page, smooth: boolean, id: ZoneId = 'pallet-town', x = 4, y = 8, direction: Direction = 'up') {
  await page.addInitScript(session => {
    if (!localStorage.getItem('pokesql:safari')) localStorage.setItem('pokesql:safari', JSON.stringify(session));
    sessionStorage.setItem('pokesql:safari-controls-seen', 'yes');
  }, { ...createSafariSession(id), position: { x, y }, direction,
    ...(smooth ? { exploration: { enabled: true, mapId: id, x, y, direction, mode: 'walking', autoSurf: false } } : {}) });
  await page.goto('/'); await page.getByRole('button', { name: 'Explore', exact: true }).click();
  if (smooth) await expect(page.locator('.smooth-overworld')).toHaveAttribute('data-ready', 'true');
  else await expect(page.locator('.safari-world-ground')).toHaveAttribute('data-ready', 'true');
}

for (const smooth of [false, true]) {
  const mode = smooth ? 'Smooth' : 'Classic';
  const mapSelector = smooth ? '.smooth-overworld' : '.safari-map';
  test(`${mode}: E, Space, left-click and Interact read the facing sign and restore focus`, async ({ page }, info) => {
    await page.setViewportSize({ width: 1440, height: 1100 });
    await seed(page, smooth);
    const map = page.locator(mapSelector), dialogue = page.getByRole('dialog', { name: 'Pallet Town sign', exact: true });
    for (const key of ['e', 'Space']) {
      await map.focus(); await page.keyboard.press(key); await expect(dialogue).toBeVisible();
      await expect(dialogue).toContainText('Pallet');
      await page.keyboard.press('Escape'); await expect(dialogue).toHaveCount(0); await expect(map).toBeFocused();
    }
    const surface = smooth ? map.locator('canvas') : map;
    await surface.click({ position: { x: 80, y: 80 }, button: 'right' }); await expect(dialogue).toHaveCount(0);
    await surface.click({ position: { x: 80, y: 80 } }); await expect(dialogue).toBeVisible();
    await dialogue.getByRole('button', { name: 'Close', exact: true }).focus();
    await page.keyboard.press('Space'); await expect(dialogue).toHaveCount(0);
    await page.getByRole('button', { name: 'Interact', exact: true }).click(); await expect(dialogue).toBeVisible();
    await page.screenshot({ path: info.outputPath(`${mode.toLowerCase()}-sign-dialogue.png`) });
    const before = await page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:safari')!).position);
    await page.keyboard.down('d'); await page.waitForTimeout(250); await page.keyboard.up('d');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:safari')!).position)).toEqual(before);
    await dialogue.getByRole('button', { name: 'Close', exact: true }).click();
    await page.keyboard.press('e'); await expect(dialogue).toBeVisible();
    await page.keyboard.press('Escape');
    await page.locator('.region-map > summary').click();
    await map.focus(); await page.keyboard.press('e'); await surface.click({ position: { x: 80, y: 80 } });
    await expect(dialogue).toHaveCount(0);
  });

  test(`${mode}: facing a route trainer talks without starting a battle or changing ownership`, async ({ page }) => {
    await seed(page, smooth, 'viridian-city', 33, 27);
    const map = page.locator(mapSelector); await map.focus(); await page.keyboard.press('e');
    const dialogue = page.getByRole('dialog', { name: 'Youngster', exact: true }); await expect(dialogue).toBeVisible();
    await expect(page.locator('.safari-encounter')).toHaveCount(0);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:safari')!).catches)).toBe(0);
    await dialogue.getByRole('button', { name: 'Close', exact: true }).click();
    await page.keyboard.press('e'); await expect(dialogue).toBeVisible();
  });
}

test('reopening a native dialogue ignores the queued close event from its previous lifecycle', async ({ page }) => {
  await seed(page, true);
  await page.locator('.smooth-overworld').focus(); await page.keyboard.press('e');
  const dialogue = page.getByRole('dialog', { name: 'Pallet Town sign', exact: true });
  await expect(dialogue).toBeVisible();
  // React StrictMode closes and reopens the same element during effect replay.
  await dialogue.evaluate(node => { const dialog = node as HTMLDialogElement; dialog.close(); dialog.showModal(); });
  await page.waitForTimeout(100);
  await expect(dialogue).toBeVisible();
  await dialogue.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(dialogue).toHaveCount(0); await expect(page.locator('.smooth-overworld')).toBeFocused();
});

for (const viewport of [{ width: 820, height: 1180 }, { width: 1180, height: 820 }]) {
  test(`tablet ${viewport.width}: Classic map taps read signs and cancelled swipes do not interact`, async ({ browser }) => {
    const context = await browser.newContext({ viewport, hasTouch: true }); const page = await context.newPage();
    try {
      await seed(page, false);
      const map = page.locator('.safari-map');
      await map.tap({ position: { x: 80, y: 80 } });
      const dialogue = page.getByRole('dialog', { name: 'Pallet Town sign', exact: true }); await expect(dialogue).toBeVisible();
      await dialogue.getByRole('button', { name: 'Close', exact: true }).tap();
      const bounds = (await map.boundingBox())!, cdp = await context.newCDPSession(page);
      try {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: bounds.x + 80, y: bounds.y + 80 }] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
      } finally { await cdp.detach(); }
      await expect(dialogue).toHaveCount(0);
    } finally { await context.close(); }
  });
  test(`tablet ${viewport.width}: tap interacts, Surf confirms and dismounts without party requirements`, async ({ browser }, info) => {
    const context = await browser.newContext({ viewport, hasTouch: true }); const page = await context.newPage();
    try {
      await seed(page, true, 'route-103', 21, 9, 'right');
      const map = page.locator('.smooth-overworld');
      await map.locator('canvas').tap({ position: { x: 80, y: 80 } });
      const dialogue = page.getByRole('dialog', { name: 'Surf', exact: true }); await expect(dialogue).toBeVisible();
      await expect(map).toHaveAttribute('data-mode', 'walking');
      await dialogue.getByRole('button', { name: 'Cancel', exact: true }).tap();
      await expect(dialogue).toHaveCount(0); await expect(map).toHaveAttribute('data-mode', 'walking');
      await page.getByRole('button', { name: 'Interact', exact: true }).tap();
      await dialogue.getByRole('button', { name: 'Surf', exact: true }).tap();
      await expect(map).toHaveAttribute('data-mode', 'surfing');
      await page.screenshot({ path: info.outputPath('surf-interaction-tablet.png') });
      await map.focus(); await page.keyboard.down('a'); await page.waitForTimeout(40); await page.keyboard.up('a');
      await page.waitForTimeout(140); await page.keyboard.press('e');
      await expect(map).toHaveAttribute('data-mode', 'walking');
    } finally { await context.close(); }
  });
}

test('Classic Hoenn Surf uses native water and retains its position after reload', async ({ page }) => {
  await seed(page, false, 'route-103', 21, 9, 'right');
  await page.locator('.safari-map').focus(); await page.keyboard.press('e');
  const water = page.getByRole('dialog', { name: 'Water', exact: true }); await expect(water).toBeVisible();
  await water.getByRole('button', { name: 'Surf', exact: true }).click();
  await expect(page.locator('.classic-surf-mount')).toBeVisible();
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:safari')!).position);
  await page.reload(); await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await expect(page.locator('.classic-surf-mount')).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:safari')!).position)).toEqual(before);
});
