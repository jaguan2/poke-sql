import { test, expect, type Page } from '@playwright/test';
import { routePath, openSafariQuery } from '../fixtures/safari';
import { collectionSnapshot } from '../fixtures/pc';
import type { SafariSession } from '../../src/features/safari/types';

async function saved(page: Page): Promise<SafariSession> { return page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:safari')!)); }
async function enter(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Welcome to PokéSQL', exact: true })).toBeVisible();
}
async function walk(page: Page, touch = false) {
  const session = await saved(page), path = routePath('pallet-town', session.position, { x: 12, y: 0 });
  if (touch) {
    const map = page.locator('.safari-map'); await map.scrollIntoViewIfNeeded();
    const bounds = (await map.boundingBox())!, point = { x: bounds.x + 70, y: bounds.y + bounds.height * .7 };
    const cdp = await page.context().newCDPSession(page);
    try {
      // The first three path tiles run east; exercise the taught swipe-and-hold gesture.
      expect(path.slice(0, 3)).toEqual(['right', 'right', 'right']);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: point.x + 48, y: point.y }] });
      await expect.poll(async () => (await saved(page)).tutorial?.step).toBe('partner');
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally { await cdp.detach(); }
  } else {
    for (const [index, direction] of path.slice(0, 3).entries()) {
      await page.keyboard.press({ up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }[direction]);
      await expect.poll(async () => (await saved(page)).steps).toBe(session.steps + index + 1);
    }
  }
  await expect(page.getByRole('button', { name: 'Choose Bulbasaur' })).toBeVisible();
}

test('first map entry starts Adventure, teaches walking and SQL, and resumes without executing a saved draft', async ({ page, context }, info) => {
  await page.setViewportSize({ width: 1600, height: 1100 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page);
  expect((await saved(page)).adventure?.active).toBe(true);
  await expect(page.getByRole('button', { name: 'Visit Professor Oak', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Got it', exact: true })).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('tutorial-welcome.png') });
  await page.getByRole('button', { name: 'Start tutorial', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Walking tutorial', exact: true })).toBeVisible();
  await walk(page);
  await page.getByRole('button', { name: 'Choose Bulbasaur' }).click();
  await openSafariQuery(page);
  const guide = page.getByRole('region', { name: 'First SQL catch tutorial', exact: true });
  await expect(guide).toBeVisible();
  await expect(page.getByRole('region', { name: 'Game window', exact: true }).locator('.tutorial-sql-guide')).toHaveCount(0);
  await guide.getByRole('button', { name: 'Load example into editor', exact: true }).click();
  await expect(page.locator('.cm-content')).toContainText("WHERE name = 'Bulbasaur'");
  await page.screenshot({ path: info.outputPath('tutorial-first-sql.png') });
  expect((await collectionSnapshot(page)).captures).toHaveLength(0);
  await expect(page.getByText('SQL available offline', { exact: true })).toBeVisible({ timeout: 25000 });
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await openSafariQuery(page);
  await expect(guide).toBeVisible();
  expect((await collectionSnapshot(page)).captures).toHaveLength(0);
  await page.locator('.cm-content').fill('SELECT 1;');
  await page.getByRole('button', { name: 'Catch Pokémon', exact: true }).click();
  await expect.poll(async () => (await saved(page)).encounter?.attempts).toBe(1);
  expect((await saved(page)).tutorial?.step).toBe('sql');
  await guide.getByRole('button', { name: 'Load example into editor', exact: true }).click();
  await page.getByRole('button', { name: 'Catch Pokémon', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Keep exploring', exact: true })).toBeVisible();
  expect((await saved(page)).tutorial?.step).toBe('complete');
  expect((await collectionSnapshot(page)).captures).toHaveLength(1);
  await page.getByRole('button', { name: 'Keep exploring', exact: true }).click();
  await expect(page.getByRole('complementary', { name: 'Adventure objective' })).toContainText('Your rival is waiting');
  await page.reload();
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Welcome to PokéSQL', exact: true })).toHaveCount(0);
  expect((await collectionSnapshot(page)).captures).toHaveLength(1);
});

test('skipping the introduction awards nothing, and Free Roam remains an explicit saved choice', async ({ page }) => {
  await enter(page);
  await page.getByRole('button', { name: 'Skip tutorial', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Choose Squirtle' })).toBeVisible();
  expect((await collectionSnapshot(page)).captures).toHaveLength(0);
  expect((await saved(page)).adventure?.completed).toEqual([]);
  await page.getByRole('button', { name: 'Free Roam', exact: true }).click();
  expect((await saved(page)).adventure?.active).toBe(false);
  await page.reload();
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Continue adventure', exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Welcome to PokéSQL', exact: true })).toHaveCount(0);
});

test('walking practice resumes after reload and works in Smooth movement', async ({ page }) => {
  await enter(page);
  await page.getByRole('button', { name: 'Start tutorial', exact: true }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Walking tutorial', exact: true })).toBeVisible();
  await page.getByLabel('Exploration movement', { exact: true }).selectOption('smooth');
  const world = page.getByRole('group', { name: 'Smooth overworld', exact: true });
  await expect(world).toHaveAttribute('data-ready', 'true');
  await world.focus();
  const start = (await saved(page)).steps;
  // Pallet's starting tile has a house immediately north; the eastward path is open.
  await page.keyboard.down('ArrowRight');
  await expect.poll(async () => (await saved(page)).tutorial?.step).toBe('partner');
  await page.keyboard.up('ArrowRight');
  expect((await saved(page)).steps).toBeGreaterThanOrEqual(start + 3);
  await expect(page.getByRole('button', { name: 'Choose Charmander' })).toBeVisible();
});

test.describe('tutorial on tablets', () => {
  test.use({ hasTouch: true, isMobile: true });
  for (const viewport of [{ width: 820, height: 1180 }, { width: 1180, height: 820 }]) {
    test(`welcome and movement guidance fit ${viewport.width}×${viewport.height}`, async ({ page }, info) => {
      await page.setViewportSize(viewport);
      await enter(page);
      await page.getByRole('button', { name: 'Start tutorial', exact: true }).tap();
      await expect(page.getByRole('region', { name: 'Walking tutorial', exact: true })).toBeVisible();
      await page.screenshot({ path: info.outputPath(`tutorial-walking-${viewport.width}.png`) });
      await walk(page, true);
      const choice = page.getByRole('button', { name: 'Choose Squirtle' });
      await expect(choice).toBeVisible();
      expect((await choice.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);
      await page.screenshot({ path: info.outputPath(`tutorial-partner-${viewport.width}.png`) });
      await choice.tap();
      await expect.poll(async () => (await saved(page)).encounter?.pokemonId).toBe(7);
      await openSafariQuery(page);
      await expect(page.getByRole('region', { name: 'First SQL catch tutorial', exact: true })).toBeVisible();
    });
  }
});
