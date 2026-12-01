import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';
import { createCollection, deposit } from '../../src/features/pc/model';
import type { Collection } from '../../src/features/pc/types';
import { dailyPokemonForDate } from '../../src/features/mystery/daily';
import { entriesFor } from '../fixtures/pokemon-encounters';
import { collectionSnapshot } from '../fixtures/pc';

test.use({ timezoneId: 'America/New_York' });
const progress = (page: Page) => page.getByRole('region', { name: 'Daily progress', exact: true });
async function stats(page: Page, current: string, best: string, total: string) {
  for (const [label, value] of [['Current streak',current],['Best streak',best],['Daily wins',total]]) await expect(progress(page).locator('dl > div').filter({ has: page.getByText(label, { exact: true }) }).locator('dd')).toHaveText(value);
}
async function seed(page: Page, collection: Collection) {
  await page.goto('/'); await page.getByRole('button', { name: 'PC Boxes', exact: true }).click();
  await expect(page.getByText(/0 Pokémon · 64 boxes/)).toBeVisible();
  await page.evaluate(collection => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('pokesql-collection-v1', 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result, tx = db.transaction(['captures','metadata'], 'readwrite');
      const { captures, ...metadata } = collection;
      tx.objectStore('captures').clear(); for (const capture of captures) tx.objectStore('captures').put(capture);
      tx.objectStore('metadata').put(metadata, 'state');
      tx.oncomplete = () => { db.close(); resolve(); }; tx.onabort = tx.onerror = () => reject(tx.error);
    };
  }), collection);
  await page.reload();
}
async function open(page: Page) { await page.getByRole('button', { name: 'Who’s That Pokémon?', exact: true }).click(); await expect(progress(page)).toBeVisible(); }
async function guess(page: Page, id: number) {
  await page.locator('.cm-content').fill(`SELECT id FROM pokedex WHERE id = ${id};`);
  await page.getByRole('button', { name: /Run query/ }).click();
}

test('daily wins unlock milestones once, sync across tabs, and survive offline reload and random practice', async ({ page, context }, info) => {
  test.setTimeout(60000); await page.setViewportSize({ width: 1600, height: 1100 });
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.clock.setFixedTime('2026-12-01T00:15:00Z');
  const date = '2026-11-30', id = dailyPokemonForDate(date), [entry] = await entriesFor([id]);
  const collection = deposit(createCollection(), [{ id: `daily:1:${date}`, pokemon: entry.pokemon, source: 'daily', sources: ['daily'], level: 5, ball: 'poke-ball', caughtAt: '2026-11-30T18:00:00.000Z', firstRecordedAt: '2026-11-30T18:00:00.000Z', location: null, attempts: 1, sql: null }]);
  collection.migrated = true; collection.legacyRewardIds = ['daily:1:2026-11-29'];
  await seed(page, collection); await open(page); await stats(page, '2 days','2 days','2');
  const other = await context.newPage(); await other.clock.setFixedTime('2026-12-01T00:15:00Z'); await other.goto('/'); await open(other); await stats(other,'2 days','2 days','2');
  const target = dailyPokemonForDate('2026-12-01'); await guess(page, target === 1 ? 2 : 1);
  await expect(page.locator('.mystery-table tbody tr')).toHaveCount(1); await stats(page,'2 days','2 days','2');
  await guess(page, target); await stats(page,'3 days','3 days','3'); await stats(other,'3 days','3 days','3');
  await expect(progress(page).getByRole('listitem', { name: '3-day streak: earned', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /Run query/ })).toBeDisabled();
  await progress(page).screenshot({ path: info.outputPath('daily-streak-3.png') });
  await progress(page).screenshot({ path: path.resolve('../docs/screenshots/daily-progress.png') });
  await other.close(); await page.getByText('Available offline', { exact: true }).waitFor(); await context.setOffline(true);
  await page.reload(); await open(page); await stats(page,'3 days','3 days','3');
  await page.getByRole('button', { name: 'Random practice', exact: true }).click();
  await expect(progress(page)).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:mystery-round') ?? 'null')?.targetId)).toBeTruthy();
  const random = await page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:mystery-round')!).targetId);
  await guess(page, random); await expect(page.getByText('Choose New Pokémon to play again.', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Daily challenge', exact: true }).click(); await stats(page,'3 days','3 days','3');
  expect((await collectionSnapshot(page)).captures.filter(capture => capture.source === 'daily')).toHaveLength(2);
});

test('a saved older puzzle credits its date, and missing a UTC day resets only the current streak on tablet', async ({ page }, info) => {
  await page.setViewportSize({ width: 820, height: 1180 }); await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.setFixedTime('2026-11-30T23:59:50Z');
  const collection = createCollection(); collection.migrated = true; collection.legacyRewardIds = ['daily:1:2026-11-28','daily:1:2026-11-29'];
  await seed(page, collection); await open(page); await stats(page,'2 days','2 days','2');
  await page.clock.setFixedTime('2026-12-01T00:15:00Z'); await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await stats(page,'0 days','2 days','2');
  await guess(page, dailyPokemonForDate('2026-11-30')); await stats(page,'3 days','3 days','3');
  await expect(progress(page)).toContainText('continue your streak');
  await page.getByRole('button', { name: "Open today's challenge", exact: true }).click();
  await guess(page, dailyPokemonForDate('2026-12-01')); await stats(page,'4 days','4 days','4');
  await progress(page).screenshot({ path: info.outputPath('daily-streak-tablet.png') });
  await progress(page).screenshot({ path: path.resolve('../docs/screenshots/daily-progress-tablet.png') });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(820);
  await page.clock.setFixedTime('2026-12-03T00:15:00Z'); await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await stats(page,'0 days','4 days','4');
  await expect(progress(page).getByRole('listitem', { name: '3-day streak: earned', exact: true })).toBeVisible();
});


test('all four streak milestones remain earned after a missed day on a landscape tablet', async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 820 }); await page.clock.setFixedTime('2026-12-03T12:00:00Z');
  const collection = createCollection(); collection.migrated = true;
  collection.legacyRewardIds = Array.from({ length: 30 }, (_, index) => `daily:1:2026-11-${String(index + 1).padStart(2,'0')}`);
  await seed(page, collection); await open(page); await stats(page,'0 days','30 days','30');
  await expect(progress(page).locator('[data-earned=true]')).toHaveCount(4);
  await expect(progress(page)).toContainText('All streak milestones earned.');
  await guess(page, dailyPokemonForDate('2026-12-03')); await stats(page,'1 day','30 days','31');
  await expect(progress(page).locator('[data-earned=true]')).toHaveCount(4);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1180);
});
