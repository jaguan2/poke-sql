import { test, expect, type Page } from '@playwright/test';
import initSqlJs from 'sql.js';
import { readFileSync } from 'node:fs';
import { createCollection, deposit } from '../../src/features/pc/model';
import { createSafariSession } from '../../src/features/safari/model';
import { adventureAssignment, taskDetails, taskLocations, taskPokemon } from '../../src/features/safari/adventure';
import { adventureRewardId, type AdventureTask } from '../../src/shared/pokemon/activity';
import { checkSafariQuery } from '../../src/features/safari/assignments';
import { zoneById } from '../../src/features/safari/zones';
import { collectionSnapshot } from '../fixtures/pc';
import { waitForFlight } from '../fixtures/safari';
import type { SafariSession } from '../../src/features/safari/types';

const saved = (page: Page): Promise<SafariSession> => page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:safari')!));
async function seed(page: Page) {
  const tasks: AdventureTask[] = ['oak', 'viridian', 'forest', 'pewter', 'moon', 'cerulean'];
  const SQL = await initSqlJs(), db = new SQL.Database(readFileSync('public/pokemon.sqlite'));
  let collection = { ...createCollection(), migrated: true };
  try {
    for (const task of tasks) {
      const pokemon = task === 'oak' ? { id: 1, name: 'Bulbasaur' } : taskPokemon[task];
      const sql = adventureAssignment(`adventure-${task}`, pokemon).sql;
      const profile = checkSafariQuery(db, sql, pokemon.id, `adventure-${task}`).safariPokemon!;
      collection = deposit(collection, [{ id: adventureRewardId(task), pokemon: profile,
        source: 'safari', sources: ['safari'], level: taskDetails[task].level, ball: 'poke-ball',
        location: zoneById(taskLocations[task]).name, attempts: 1, sql,
        caughtAt: '2026-12-01T12:00:00.000Z', firstRecordedAt: '2026-12-01T12:00:00.000Z',
        activity: { version: 1, kind: task, partyIds: [] } }]);
    }
  } finally { db.close(); }
  const session: SafariSession = { ...createSafariSession('cerulean-city'), catches: tasks.length,
    adventure: { version: 1, active: true, starterId: 1, completed: tasks } };
  await page.addInitScript(session => {
    if (!localStorage.getItem('pokesql:safari')) localStorage.setItem('pokesql:safari', JSON.stringify(session));
    localStorage.setItem('pokesql:music-enabled', 'false');
    sessionStorage.setItem('pokesql:safari-controls-seen', 'yes');
  }, session);
  await page.goto('/'); await page.getByRole('button', { name: 'PC Boxes', exact: true }).click();
  await expect(page.locator('.pc-box').first()).toBeVisible();
  await page.evaluate(({ collection, session }) => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('pokesql-collection-v1', 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result, tx = db.transaction(['captures', 'metadata'], 'readwrite');
      tx.objectStore('captures').clear();
      for (const c of collection.captures) tx.objectStore('captures').put(c);
      const { captures: _, ...metadata } = collection;
      tx.objectStore('metadata').put(metadata, 'state');
      tx.oncomplete = () => { db.close(); localStorage.setItem('pokesql:safari', JSON.stringify(session)); resolve(); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  }), { collection, session });
  await page.reload(); await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await expect(page.getByRole('complementary', { name: 'Adventure objective' })).toContainText('Bill');
}

test.describe('regional story and exploration flow', () => {
  test.use({ hasTouch: true });
  for (const viewport of [{ width: 1440, height: 1100 }, { width: 820, height: 1180 }]) {
    test(`Sinnoh exploration reloads and resumes Kanto progress at ${viewport.width}`, async ({ page }, info) => {
      test.setTimeout(60000); await page.setViewportSize(viewport); await page.emulateMedia({ reducedMotion: 'reduce' });
      await seed(page);
      const before = await saved(page), owned = await collectionSnapshot(page);
      await expect(page.getByRole('complementary', { name: 'Adventure objective' })).toContainText('Bill');
      await page.locator('.region-map > summary').click();
      await page.getByRole('button', { name: 'Sinnoh', exact: true }).tap();
      await expect(page.getByRole('button', { name: 'Start Sinnoh journey', exact: true })).toHaveCount(0);
      await page.getByRole('button', { name: 'Explore Sinnoh', exact: true }).tap();
      await expect.poll(async () => (await saved(page)).zoneId).toBe('twinleaf-town'); await waitForFlight(page);
      await expect(page.getByRole('complementary', { name: 'Exploration mode' })).toContainText('Sinnoh exploration');
      await expect(page.getByRole('complementary', { name: 'Adventure objective' })).toHaveCount(0);
      expect((await saved(page)).adventure).toEqual(before.adventure);
      await page.reload(); await page.getByRole('button', { name: 'Explore', exact: true }).click();
      await expect(page.getByRole('complementary', { name: 'Exploration mode' })).toContainText('Your regional quests resume');
      await page.screenshot({ path: info.outputPath('sinnoh-exploration.png') });
      await page.locator('.region-map > summary').click();
      await page.getByRole('button', { name: 'Kanto', exact: true }).tap();
      await page.getByRole('button', { name: 'Continue Kanto', exact: true }).tap();
      await expect.poll(async () => (await saved(page)).zoneId).toBe('cerulean-city'); await waitForFlight(page);
      await expect(page.getByRole('complementary', { name: 'Adventure objective' })).toContainText('Bill');
      expect((await saved(page)).position).toEqual(before.position);
      expect((await saved(page)).adventure).toEqual(before.adventure);
      expect((await collectionSnapshot(page)).captures).toEqual(owned.captures);
    });
  }
});
