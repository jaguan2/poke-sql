import { downloadOfflinePacks } from '../fixtures/offline-packs';
import { test, expect, type Page } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { adventureAssignment } from '../../src/features/safari/adventure';
import { zoneById, type ZoneId } from '../../src/features/safari/zones';
import { openSafariQuery, waitForFlight } from '../fixtures/safari';
import { collectionSnapshot } from '../fixtures/pc';
import { currentLevel } from '../../src/features/pc/progression';
import type { SafariSession } from '../../src/features/safari/types';
import { createCollection, deposit, applyCollectionCommand } from '../../src/features/pc/model';
import type { CaptureReceipt } from '../../src/features/pc/types';
import { createSafariSession } from '../../src/features/safari/model';

async function open(page: Page) {
  // These cases exercise explicit adventure entry; first-time defaults have their own suite.
  await page.addInitScript(session => {
    if (!localStorage.getItem('pokesql:safari')) localStorage.setItem('pokesql:safari', JSON.stringify(session));
    sessionStorage.setItem('pokesql:safari-controls-seen', 'yes');
  }, createSafariSession());
  await page.goto('/');
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
}
async function answer(page: Page, sql: string) {
  await openSafariQuery(page);
  await page.locator('.cm-content').fill(sql);
  await page.getByRole('button', { name: 'Catch Pokémon', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Keep exploring', exact: true })).toBeVisible();
}
async function saved(page: Page): Promise<SafariSession> {
  return page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:safari')!));
}
// Reposition only the isolated test expedition. Engine coverage walks the actual
// opening route; these browser cases exercise services, grading and persistence.
async function atService(page: Page, zoneId: ZoneId) {
  const zone = zoneById(zoneId);
  await page.evaluate(zone => {
    const session = JSON.parse(localStorage.getItem('pokesql:safari')!);
    localStorage.setItem('pokesql:safari', JSON.stringify({ ...session, zoneId: zone.id, layoutRevision: zone.layoutRevision ?? 0, position: zone.start, direction: 'up', encounter: null, draft: '', exploration: undefined, visited: [...new Set([...session.visited, zone.id])] }));
  }, zone);
  await page.reload();
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
}

for (const [id, name] of [[1, 'Bulbasaur'], [4, 'Charmander'], [7, 'Squirtle']] as const) {
  test(`Oak offers ${name}, preserves an unfinished query, and commits one chosen starter to party`, async ({ page }, info) => {
    await page.setViewportSize({ width: 1600, height: 1000 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    await page.getByRole('button', { name: 'Visit Professor Oak', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Choose Bulbasaur' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Choose Charmander' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Choose Squirtle' })).toBeVisible();
    const game = page.getByRole('region', { name: 'Game window', exact: true });
    await expect(game.getByRole('button', { name: 'Choose Bulbasaur' })).toBeVisible();
    await expect(page.getByRole('complementary', { name: 'Adventure objective' }).getByRole('button')).toHaveCount(0);
    const viewport = (await page.locator('.safari-map').boundingBox())!;
    const choice = (await game.getByRole('button', { name: `Choose ${name}` }).boundingBox())!;
    expect(choice.y).toBeGreaterThanOrEqual(viewport.y);
    expect(choice.y + choice.height).toBeLessThanOrEqual(viewport.y + viewport.height);
    if (id === 1) await page.screenshot({ path: info.outputPath('oak-starter-choice-desktop.png') });
    await page.getByRole('button', { name: `Choose ${name}` }).click();
    await openSafariQuery(page);
    await expect(game.locator('.cm-content')).toHaveCount(0);
    await expect(page.getByRole('complementary', { name: 'Adventure objective' })).toBeVisible();
    await page.locator('.cm-content').fill('SELECT -- my first partner');
    await page.reload();
    await page.getByRole('button', { name: 'Explore', exact: true }).click();
    await openSafariQuery(page);
    await expect(page.locator('.cm-content')).toContainText('my first partner');
    expect((await collectionSnapshot(page)).captures).toHaveLength(0);
    await page.locator('.cm-content').fill(`SELECT * FROM pokedex WHERE id=${id}`);
    await page.getByRole('button', { name: 'Catch Pokémon', exact: true }).click();
    await expect.poll(async () => (await saved(page)).encounter?.attempts).toBe(1);
    expect((await collectionSnapshot(page)).captures).toHaveLength(0);
    await answer(page, adventureAssignment('adventure-oak', { id, name }).sql);
    const collection = await collectionSnapshot(page);
    expect(collection.captures).toHaveLength(1);
    expect(collection.captures[0]).toMatchObject({ id: 'safari:kanto-v1:oak', pokemon: { id }, level: 5, attempts: 2 });
    expect(collection.partyIds).toEqual(['safari:kanto-v1:oak']);
    await page.getByRole('button', { name: 'Keep exploring', exact: true }).click();
    await expect(page.getByRole('complementary', { name: 'Adventure objective' })).toContainText('Follow Route 1');
    await expect(page.getByRole('button', { name: `Choose ${name}` })).toHaveCount(0);
    await page.reload();
    expect((await collectionSnapshot(page)).captures).toHaveLength(1);
  });
}

test.describe('extended Kanto chapter', () => {
  test.use({ hasTouch: true });
  for (const viewport of [{ width: 1440, height: 1000 }, { width: 820, height: 1180 }, { width: 1180, height: 820 }]) {
    test(`research services award badges and party XP, and restore offline at ${viewport.width}×${viewport.height}`, async ({ page, context }, info) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await open(page);
      await page.getByRole('button', { name: 'Visit Professor Oak', exact: true }).click();
      await page.getByRole('button', { name: 'Choose Bulbasaur' }).click();
      await answer(page, adventureAssignment('adventure-oak', { id: 1, name: 'Bulbasaur' }).sql);
      await page.getByRole('button', { name: 'Keep exploring', exact: true }).click();
      for (const [task, zone, label, id, name] of [
        ['viridian', 'viridian-city', 'Investigate Route 1 sighting', 16, 'Pidgey'],
        ['forest', 'viridian-forest', 'Start forest survey', 10, 'Caterpie'],
        ['pewter', 'pewter-city', 'Challenge Brock', 95, 'Onix'],
      ] as const) {
        await atService(page, zone);
        await page.getByRole('button', { name: label, exact: true }).tap();
        await answer(page, adventureAssignment(`adventure-${task}`, { id, name }).sql);
        await page.getByRole('button', { name: 'Keep exploring', exact: true }).click();
      }
      await expect(page.getByRole('complementary', { name: 'Adventure objective' })).toContainText('Boulder Badge earned');
      let collection = await collectionSnapshot(page);
      expect(collection.captures).toHaveLength(4);
      expect(collection.captures.find(c => c.id === 'safari:kanto-v1:oak')!.training!.xp).toBe(400);
      expect(currentLevel(collection.captures.find(c => c.id === 'safari:kanto-v1:oak')!)).toBe(9);
      await expect(page.getByRole('complementary', { name: 'Adventure objective' })).toBeInViewport({ ratio: 1 });
      await page.screenshot({ path: info.outputPath('pewter-badge.png') });
      await expect(page.locator('.adventure-route')).toContainText('Route 3');
      await expect(page.locator('.safari-exit[data-quest=true]')).toHaveCount(1);
      await page.locator('.region-map > summary').click();
      await page.getByRole('button', { name: 'Hoenn', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Fly to Littleroot Town', exact: true })).toBeDisabled();
      await page.locator('.region-map > summary').click();
      for (const [task, zone, label, id, name] of [
        ['moon', 'mt-moon-b2f', 'Study Mt. Moon Pokémon', 35, 'Clefairy'],
        ['cerulean', 'cerulean-city', 'Challenge Misty', 121, 'Starmie'],
      ] as const) {
        await atService(page, zone);
        await expect(page.getByRole('complementary', { name: 'Adventure objective' })).toContainText(task === 'moon' ? 'Talk to the Mt. Moon researcher' : 'Challenge Misty');
        await page.screenshot({ path: info.outputPath(`${task}-dialogue.png`) });
        await page.getByRole('button', { name: label, exact: true }).tap();
        await openSafariQuery(page);
        await page.getByText('SQL walkthrough', { exact: true }).click();
        await page.getByRole('button', { name: 'Load worked example', exact: true }).tap();
        await expect(page.locator('.cm-content')).toContainText(task === 'moon' ? 'LEFT JOIN' : 'GROUP BY');
        expect((await collectionSnapshot(page)).captures).toHaveLength(task === 'moon' ? 4 : 5);
        await answer(page, adventureAssignment(`adventure-${task}`, { id, name }).sql);
        await expect(page.getByRole('region', { name: 'Game window', exact: true }).locator('.adventure-reward')).toContainText(task === 'moon' ? 'eastern exit' : 'Cascade Badge');
        await page.getByRole('button', { name: 'Keep exploring', exact: true }).click();
      }
      await expect(page.getByRole('complementary', { name: 'Adventure objective' })).toContainText('Bill');
      await expect(page.getByRole('complementary', { name: 'Adventure objective' })).toBeInViewport({ ratio: 1 });
      await page.screenshot({ path: info.outputPath('cascade-badge.png') });
      collection = await collectionSnapshot(page);
      expect(collection.captures).toHaveLength(6);
      expect(collection.captures.find(c => c.id === 'safari:kanto-v1:oak')!.training!.xp).toBe(700);
      await page.locator('.region-map > summary').click();
      await page.getByRole('button', { name: 'Hoenn', exact: true }).click();
      await page.getByRole('button', { name: 'Start Hoenn journey', exact: true }).click();
      await waitForFlight(page);
      await expect.poll(async () => (await saved(page)).zoneId).toBe('littleroot-town');
      await expect(page.getByText('SQL available offline', { exact: true })).toBeVisible({ timeout: 25000 });
      await downloadOfflinePacks(page, ['kanto']); await context.setOffline(true);
      await page.reload();
      await page.getByRole('button', { name: 'Explore', exact: true }).click();
      await expect(page.getByRole('complementary', { name: 'Adventure objective' })).toContainText('Professor Birch');
      collection = await collectionSnapshot(page);
      expect(collection.captures).toHaveLength(6);
      await page.getByRole('button', { name: 'Free Roam', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Continue adventure', exact: true })).toBeVisible();
    });

  }
});

test('unlocking the optional Cut sighting keeps the main quest and does not interrupt walking', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await page.getByRole('button', { name: 'Visit Professor Oak', exact: true }).click();
  await page.getByRole('button', { name: 'Choose Bulbasaur' }).click();
  await answer(page, adventureAssignment('adventure-oak', { id: 1, name: 'Bulbasaur' }).sql);
  await page.getByRole('button', { name: 'Keep exploring', exact: true }).click();
  for (const [task, zone, label, id, name] of [
    ['viridian', 'viridian-city', 'Investigate Route 1 sighting', 16, 'Pidgey'],
    ['forest', 'viridian-forest', 'Start forest survey', 10, 'Caterpie'],
  ] as const) {
    await atService(page, zone);
    await page.getByRole('button', { name: label, exact: true }).click();
    await answer(page, adventureAssignment(`adventure-${task}`, { id, name }).sql);
    await page.getByRole('button', { name: 'Keep exploring', exact: true }).click();
  }
  await atService(page, 'route-2');
  // Place this isolated trainer beside the native Cut tree; clear it through the real action.
  await page.evaluate(() => {
    const session = JSON.parse(localStorage.getItem('pokesql:safari')!);
    localStorage.setItem('pokesql:safari', JSON.stringify({ ...session, position: { x: 16, y: 63 }, direction: 'up' }));
  });
  await page.reload(); await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await page.locator('.safari-map').focus(); await page.keyboard.press('e');
  await page.getByRole('dialog', { name: 'Cut', exact: true }).getByRole('button', { name: 'Cut', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Ranger’s rare sighting', exact: true })).toHaveCount(0);
  await expect(page.getByRole('complementary', { name: 'Adventure objective' })).toContainText('Reach Pewter City');
  await page.getByRole('button', { name: 'Investigate the clearing', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Ranger’s rare sighting', exact: true })).toBeVisible();
  expect((await collectionSnapshot(page)).captures).toHaveLength(3);
});

for (const movement of ['classic', 'smooth'] as const) {
  test(`${movement}: in-game starter dialogue pauses movement and supports Escape, reopening and keyboard selection`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await open(page);
    await page.getByRole('button', { name: 'Visit Professor Oak', exact: true }).click();
    await page.getByLabel('Exploration movement', { exact: true }).selectOption(movement);
    if (movement === 'smooth') await expect(page.getByRole('group', { name: 'Smooth overworld', exact: true })).toHaveAttribute('data-ready', 'true');
    const dialogue = page.getByRole('region', { name: 'Professor Oak’s lab', exact: true });
    await expect(dialogue).toBeFocused();
    const before = await saved(page);
    await page.keyboard.press('ArrowUp');
    expect((await saved(page)).steps).toBe(before.steps);
    expect((await saved(page)).position).toEqual(before.position);
    await page.keyboard.press('Escape');
    await expect(dialogue).toHaveCount(0);
    const talk = page.getByRole('button', { name: 'Talk to Professor Oak', exact: true });
    await talk.focus();
    await page.keyboard.press('Space');
    await expect(dialogue).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Choose Bulbasaur' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await saved(page)).encounter?.pokemonId).toBe(1);
    expect((await collectionSnapshot(page)).captures).toHaveLength(0);
  });
}

test.describe('starter choice on tablets', () => {
  test.use({ hasTouch: true, isMobile: true });
  for (const viewport of [{ width: 820, height: 1180 }, { width: 1180, height: 820 }]) {
    test(`starter choices remain usable at ${viewport.width}×${viewport.height}`, async ({ page }, info) => {
      await page.setViewportSize(viewport);
      await open(page);
      await page.getByRole('button', { name: 'Visit Professor Oak', exact: true }).tap();
      const button = page.getByRole('button', { name: 'Choose Squirtle' });
      await expect(button).toBeVisible();
      expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);
      await page.screenshot({ path: info.outputPath(`oak-tablet-${viewport.width}.png`) });
    });
  }
});

test('evolution commits in a populated IndexedDB collection and keeps capture history and party references', async ({ page }, info) => {
  await page.setViewportSize({ width: 1600, height: 1100 });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'PC Boxes', exact: true })).toBeEnabled();
  await expect.poll(async () => (await collectionSnapshot(page)).captures.length).toBe(0);
  const base: CaptureReceipt = { id: 'trained-partner', pokemon: { id: 10, name: 'Caterpie', type1: 'bug', type2: null, generationId: 1, heightM: .3, weightKg: 2.9 }, source: 'safari', sources: ['safari'], level: 5, ball: 'poke-ball', caughtAt: '2026-12-03T12:00:00.000Z', firstRecordedAt: '2026-12-03T12:00:00.000Z', location: 'Viridian Forest', attempts: 1, sql: 'SELECT id FROM pokedex WHERE id=10' };
  let collection = deposit(createCollection(), [base, ...Array.from({ length: 1000 }, (_, i) => ({ ...base, id: `reserve-${i}` }))]);
  collection = applyCollectionCommand(collection, { type: 'party-add', id: base.id });
  collection.captures[0] = { ...collection.captures[0], training: { version: 1, xp: 200, pokemon: base.pokemon, evolutions: [] } };
  await page.evaluate(collection => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('pokesql-collection-v1', 1);
    request.onsuccess = () => {
      const db = request.result, tx = db.transaction(['captures', 'metadata'], 'readwrite');
      for (const capture of collection.captures) tx.objectStore('captures').put(capture);
      const { captures: _, ...metadata } = collection;
      tx.objectStore('metadata').put(metadata, 'state');
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onabort = tx.onerror = () => { db.close(); reject(tx.error); };
    };
    request.onerror = () => reject(request.error);
  }), collection);
  await page.reload();
  await page.getByRole('button', { name: 'PC Boxes', exact: true }).click();
  await page.getByRole('button', { name: 'Slot 1: Caterpie, level 7', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Selected Pokémon' })).toContainText('200 XP earned');
  const started = performance.now();
  await page.getByRole('button', { name: 'Evolve into Metapod', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Metapod', exact: true })).toBeVisible();
  const elapsedMs = performance.now() - started;
  const after = await collectionSnapshot(page), partner = after.captures.find(p => p.id === base.id)!;
  expect(partner.pokemon.id).toBe(10); expect(partner.training!.pokemon.id).toBe(11);
  expect(after.partyIds).toEqual([base.id]); expect(after.captures).toHaveLength(1001);
  await info.attach('populated-collection-command-latency', { body: JSON.stringify({ captures: after.captures.length, evolutionUiRoundTripMs: elapsedMs }), contentType: 'application/json' });
  writeFileSync(info.outputPath('collection-command-latency.json'), JSON.stringify({ captures: after.captures.length, evolutionUiRoundTripMs: elapsedMs }, null, 2));
  await page.locator('.pc-summary').evaluate(node => node.scrollIntoView({ block: 'start' }));
  await page.screenshot({ path: info.outputPath('trained-metapod-pc.png') });
  await page.reload();
  await page.getByRole('button', { name: 'PC Boxes', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Slot 1: Metapod, level 7', exact: true })).toBeVisible();
});

test('an interrupted starter reward resumes from its outbox without rerunning SQL or duplicating ownership', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await page.getByRole('button', { name: 'Visit Professor Oak', exact: true }).click();
  await page.getByRole('button', { name: 'Choose Squirtle' }).click();
  await openSafariQuery(page);
  await page.locator('.cm-content').fill(adventureAssignment('adventure-oak', { id: 7, name: 'Squirtle' }).sql);
  await page.evaluate(() => {
    Reflect.set(window, '__adventureStorageBlocked', true);
    const open = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function(name, version) {
      if (name === 'pokesql-collection-v1' && Reflect.get(window, '__adventureStorageBlocked')) throw new DOMException('Blocked for recovery check', 'SecurityError');
      return version === undefined ? open.call(this, name) : open.call(this, name, version);
    };
  });
  await page.getByRole('button', { name: 'Catch Pokémon', exact: true }).click();
  await expect(page.getByText('Your catch is waiting for a PC save.', { exact: false })).toBeVisible();
  expect((await saved(page)).encounter?.outcome).toBe('active');
  const history = await page.evaluate(() => localStorage.getItem('pokesql:history'));
  await page.evaluate(() => Reflect.set(window, '__adventureStorageBlocked', false));
  await page.getByRole('button', { name: 'Retry PC save', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Keep exploring', exact: true })).toBeVisible();
  const collection = await collectionSnapshot(page);
  expect(collection.captures).toHaveLength(1);
  expect(collection.partyIds).toEqual(['safari:kanto-v1:oak']);
  expect(collection.captures[0].pokemon.id).toBe(7);
  expect(await page.evaluate(() => localStorage.getItem('pokesql:history'))).toBe(history);
  await page.reload();
  expect((await collectionSnapshot(page)).captures).toHaveLength(1);
});
