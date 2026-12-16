import { downloadOfflinePacks } from '../fixtures/offline-packs';
import { test, expect, type Page } from '@playwright/test';
import initSqlJs from 'sql.js';
import { readFileSync } from 'node:fs';
import { HOENN_MAIN_TASKS, MAIN_ADVENTURE_TASKS, adventureAssignment, taskDetails, taskLocations, taskPokemon } from '../../src/features/safari/adventure';
import { createSafariSession } from '../../src/features/safari/model';
import { checkSafariQuery } from '../../src/features/safari/assignments';
import { HOENN_STORY } from '../../src/features/safari/hoenn-story';
import { zoneById, type ZoneId } from '../../src/features/safari/zones';
import type { SafariSession } from '../../src/features/safari/types';
import { adventureRewardId, activityXp, type AdventureTask } from '../../src/shared/pokemon/activity';
import { applyCollectionCommand, createCollection, deposit } from '../../src/features/pc/model';
import { addTrainingXp, currentLevel } from '../../src/features/pc/progression';
import { collectionSnapshot } from '../fixtures/pc';
import { openSafariQuery, regionJourney } from '../fixtures/safari';
import { regionPortals } from '../../src/features/safari/regions';

test('Smooth Surf enters a native Dive passage and restores its Classic underwater arrival offline', async ({ page, context }, info) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  const portal = regionPortals('route-128').find(p => p.label === 'Dive / Surface')!;
  const position = { x: portal.x, y: portal.y };
  const session: SafariSession = { ...createSafariSession('route-128'), position, direction: 'up', fieldMode: 'surfing',
    exploration: { enabled: true, mapId: 'route-128', ...position, direction: 'up', mode: 'surfing', autoSurf: false },
    bag: { repelSteps: 250, charmEnabled: false } };
  await page.addInitScript(session => {
    if (!localStorage.getItem('pokesql:safari')) localStorage.setItem('pokesql:safari', JSON.stringify(session));
    sessionStorage.setItem('pokesql:safari-controls-seen', 'yes');
  }, session);
  await page.goto('/'); await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await expect(page.locator('.smooth-overworld')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('.smooth-overworld')).toHaveAttribute('data-mode', 'surfing');
  await page.getByRole('button', { name: 'Interact', exact: true }).click();
  await expect.poll(async () => (await saved(page)).zoneId).toBe(portal.to);
  await expect(page.getByRole('group', { name: `${zoneById(portal.to).name} exploration map`, exact: true })).toBeVisible();
  await expect(page.locator('.smooth-overworld')).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('underwater-arrival.png') });
  await expect(page.getByText('SQL available offline', { exact: true })).toBeVisible({ timeout: 60000 });
  const arrival = (await saved(page)).position;
  await downloadOfflinePacks(page, ['hoenn']); await context.setOffline(true); await page.reload();
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
  expect((await saved(page)).zoneId).toBe(portal.to); expect((await saved(page)).position).toEqual(arrival);
  expect((await collectionSnapshot(page)).captures).toHaveLength(0);
});

const opening = MAIN_ADVENTURE_TASKS.slice(0, 6);
const saved = (page: Page): Promise<SafariSession> => page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:safari')!));

/** Seed only this disposable browser's completed opening. Later rewards use real SQL/PC commits. */
async function seed(page: Page, tasks: AdventureTask[] = MAIN_ADVENTURE_TASKS, fillParty = false) {
  const SQL = await initSqlJs(), db = new SQL.Database(readFileSync('public/pokemon.sqlite'));
  let collection = { ...createCollection(), migrated: true };
  try {
    for (const task of tasks) {
      const pokemon = task === 'oak' ? { id: 1, name: 'Bulbasaur' } : taskPokemon[task];
      const sql = adventureAssignment(`adventure-${task}`, pokemon).sql;
      collection = deposit(collection, [{ id: adventureRewardId(task), pokemon: checkSafariQuery(db, sql, pokemon.id, `adventure-${task}`).safariPokemon,
        source: 'safari', sources: ['safari'], level: taskDetails[task].level, ball: 'poke-ball', attempts: 1, sql,
        location: zoneById(taskLocations[task]).name, caughtAt: '2026-12-04T12:00:00.000Z', firstRecordedAt: '2026-12-04T12:00:00.000Z',
        activity: { version: 1, kind: task, partyIds: [...collection.partyIds], ...(task === 'champion' ? { hallOfFame: collection.partyIds.map(captureId => { const c = collection.captures.find(c => c.id === captureId)!; return { captureId, pokemon: c.pokemon, level: currentLevel(addTrainingXp(c, activityXp(task))), shiny: false }; }) } : {}) } }]);
      if (fillParty && task !== 'oak' && collection.partyIds.length < 6) collection = applyCollectionCommand(collection, { type: 'party-add', id: adventureRewardId(task) });
    }
  } finally { db.close(); }
  await page.addInitScript(() => sessionStorage.setItem('pokesql:safari-controls-seen', 'yes'));
  await page.goto('/');
  await page.getByRole('button', { name: 'PC Boxes', exact: true }).click();
  await expect(page.locator('.pc-box').first()).toBeVisible();
  await page.evaluate(collection => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('pokesql-collection-v1', 1);
    request.onsuccess = () => {
      const db = request.result, tx = db.transaction(['captures', 'metadata'], 'readwrite');
      tx.objectStore('captures').clear();
      for (const capture of collection.captures) tx.objectStore('captures').put(capture);
      const { captures: _, ...metadata } = collection;
      tx.objectStore('metadata').put(metadata, 'state');
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onabort = tx.onerror = () => { db.close(); reject(tx.error); };
    };
    request.onerror = () => reject(request.error);
  }), collection);
  const session: SafariSession = { ...createSafariSession('cerulean-city'), catches: tasks.length,
    adventure: { version: 1, active: true, starterId: 1, ...(tasks.includes("hoenn-birch") ? { hoennStarterId: 252 } : {}), completed: [...tasks] } };
  await page.evaluate(session => localStorage.setItem('pokesql:safari', JSON.stringify(session)), session);
}

async function at(page: Page, id: ZoneId, position = zoneById(id).start, direction: SafariSession['direction'] = 'up', smooth = false) {
  const zone = zoneById(id);
  await page.evaluate(({ zone, position, direction, smooth }) => {
    const session = JSON.parse(localStorage.getItem('pokesql:safari')!);
    localStorage.setItem('pokesql:safari', JSON.stringify({ ...session, zoneId: zone.id, layoutRevision: zone.layoutRevision ?? 0,
      position, direction, fieldMode: undefined, encounter: null, draft: '',
      exploration: smooth ? { enabled: true, mapId: zone.id, x: position.x, y: position.y, direction, mode: 'walking', autoSurf: false } : undefined,
      visited: [...new Set([...session.visited, zone.id])] }));
  }, { zone, position, direction, smooth });
  await page.reload(); await page.getByRole('button', { name: 'Explore', exact: true }).click();
}

test.describe('complete Hoenn in the production browser', () => {
  test.use({ hasTouch: true });
  for (const viewport of [{ width: 1440, height: 1000 }, { width: 820, height: 1180 }, { width: 1180, height: 820 }]) {
    test(`Birch, all eight Gyms, Emerald League and separate Hall of Fame persist offline at ${viewport.width}×${viewport.height}`, async ({ page, context }, info) => {
      test.setTimeout(240000);
      await page.setViewportSize(viewport); await page.emulateMedia({ reducedMotion: 'reduce' });
      await seed(page, MAIN_ADVENTURE_TASKS, viewport.width !== 1440);
      // Native paths are walked by full-hoenn.engine. Repositioning here bounds browser coverage
      // while exercising every actual dialogue, worked draft, SQL worker and durable reward.
      for (const task of HOENN_MAIN_TASKS) {
        const story = HOENN_STORY[task];
        await at(page, story.location as ZoneId);
        const game = page.getByRole('region', { name: 'Game window', exact: true });
        const dialogue = game.getByRole('region', { name: story.title, exact: true });
        await expect(dialogue).toBeVisible();
        if (['hoenn-birch', 'hoenn-winona', 'hoenn-champion'].includes(task)) { await dialogue.scrollIntoViewIfNeeded(); await page.screenshot({ path: info.outputPath(`${task}-dialogue.png`) }); }
        const before = (await collectionSnapshot(page)).captures.length;
        await dialogue.getByRole('button', { name: task === 'hoenn-birch' ? 'Choose Treecko' : story.action, exact: task !== 'hoenn-birch' }).tap();
        if (task === 'hoenn-wattson') await expect(page.getByLabel('Music playback')).toHaveAttribute('src', /hoenn\/gym\.mp3$/);
        if (task === 'hoenn-origin') await expect(page.getByText('Quiet area', { exact: true })).toBeVisible();
        await openSafariQuery(page);
        await expect(game.locator('.cm-content')).toHaveCount(0);
        await page.getByText('SQL walkthrough', { exact: true }).click();
        await page.getByRole('button', { name: 'Load worked example', exact: true }).tap();
        expect((await collectionSnapshot(page)).captures).toHaveLength(before);
        await page.getByRole('button', { name: 'Catch Pokémon', exact: true }).click();
        await expect(page.getByRole('button', { name: 'Keep exploring', exact: true })).toBeVisible();
        const receipt = (await collectionSnapshot(page)).captures.find(c => c.id === adventureRewardId(task));
        expect(receipt).toMatchObject({ pokemon: { id: story.pokemon.id }, level: story.level, activity: { kind: task } });
        await page.getByRole('button', { name: 'Keep exploring', exact: true }).click();
      }
      const collection = await collectionSnapshot(page), champion = collection.captures.find(c => c.id === adventureRewardId('hoenn-champion'))!, partner = collection.captures.find(c => c.id === adventureRewardId('oak'))!;
      expect(collection.captures).toHaveLength(58);
      expect(champion.activity?.hallOfFame).toEqual(collection.partyIds.map(captureId => { const member = collection.captures.find(c => c.id === captureId)!; return { captureId, pokemon: member.pokemon, level: currentLevel(member), shiny: false }; }));
      expect(partner.training?.xp).toBe([...MAIN_ADVENTURE_TASKS, ...HOENN_MAIN_TASKS].reduce((sum, task) => sum + activityXp(task), 0));
      await expect(page.getByRole('complementary', { name: 'Adventure objective' })).toContainText('Badges · 8/8');
      await expect(page.getByRole('complementary', { name: 'Adventure objective' })).toContainText('Rain Badge earned');
      expect(collection.captures.find(c => c.id === adventureRewardId('champion'))?.activity?.hallOfFame?.[0].level).toBe(50);
      const session = await saved(page), path = regionJourney(session.zoneId, session.position, 'ever-grande-city-hall-of-fame', undefined, { stopAtDestination: true }).path!;
      await page.locator('.safari-map').focus();
      for (const direction of path) await page.keyboard.press(`Arrow${direction[0].toUpperCase()}${direction.slice(1)}`);
      const hall = page.getByRole('region', { name: 'Game window', exact: true }).getByRole('region', { name: 'Hall of Fame', exact: true });
      await expect(hall).toBeVisible(); await expect(hall).toContainText('Bulbasaur'); await expect(hall).toContainText('Hoenn Champion');
      await expect(hall).toContainText(`Lv. ${currentLevel(partner)}`);
      await hall.getByRole('button', { name: 'Keep exploring' }).scrollIntoViewIfNeeded();
      expect((await hall.getByRole('button', { name: 'Keep exploring' }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await hall.evaluate(node => node.scrollIntoView({ block: 'center' }));
      await page.screenshot({ path: info.outputPath('hall-of-fame.png') });
      await expect(page.getByText('SQL available offline', { exact: true })).toBeVisible({ timeout: 60000 });
      await downloadOfflinePacks(page, ['hoenn']); await context.setOffline(true); await page.reload(); await page.getByRole('button', { name: 'Explore', exact: true }).click();
      await expect(hall).toBeVisible(); expect((await collectionSnapshot(page)).captures).toHaveLength(58);
      await page.keyboard.press('Escape'); await expect(hall).toHaveCount(0);
      await page.getByRole('button', { name: 'View Hall of Fame', exact: true }).tap(); await expect(hall).toBeVisible();
      if (viewport.width === 1440) {
        // Evolving after winning cannot rewrite the historical party snapshot.
        await page.getByRole('button', { name: 'PC Boxes', exact: true }).click();
        await page.getByRole('button', { name: /^Slot 1: Bulbasaur, level/ }).click();
        await page.getByRole('button', { name: 'Evolve into Ivysaur', exact: true }).click();
        await page.getByRole('button', { name: 'Explore', exact: true }).click();
        await expect(hall).toContainText('Bulbasaur'); await expect(hall).not.toContainText('Ivysaur');
        for (const task of ['hoenn-rayquaza', 'hoenn-groudon', 'hoenn-kyogre', 'hoenn-regirock', 'hoenn-regice', 'hoenn-registeel', 'hoenn-latias', 'hoenn-latios', 'hoenn-frontier'] as const) {
          const story = HOENN_STORY[task]; await at(page, story.location as ZoneId);
          await page.getByRole('button', { name: story.talk, exact: true }).tap();
          await page.getByRole('region', { name: story.title, exact: true }).getByRole('button', { name: story.action, exact: true }).tap();
          await openSafariQuery(page); await page.locator('.cm-content').fill(story.sql);
          await page.getByRole('button', { name: 'Catch Pokémon', exact: true }).click();
          await expect(page.getByRole('button', { name: 'Keep exploring', exact: true })).toBeVisible();
          await page.getByRole('button', { name: 'Keep exploring', exact: true }).click();
        }
        expect((await collectionSnapshot(page)).captures).toHaveLength(67);
      }
    });
  }
});



for (const [id, name] of [[252, 'Treecko'], [255, 'Torchic'], [258, 'Mudkip']] as const) {
  test(`Birch offers ${name}, restores its unfinished query and commits one independent Hoenn partner`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' }); await seed(page);
    await at(page, 'littleroot-town');
    const game = page.getByRole('region', { name: 'Game window', exact: true });
    for (const choice of ['Treecko', 'Torchic', 'Mudkip']) await expect(game.getByRole('button', { name: `Choose ${choice}` })).toBeVisible();
    await game.getByRole('button', { name: `Choose ${name}` }).click();
    await openSafariQuery(page); await page.locator('.cm-content').fill('SELECT -- unfinished Hoenn partner');
    await page.reload(); await page.getByRole('button', { name: 'Explore', exact: true }).click(); await openSafariQuery(page);
    await expect(page.locator('.cm-content')).toContainText('unfinished Hoenn partner');
    expect((await collectionSnapshot(page)).captures).toHaveLength(26); expect((await saved(page)).encounter?.attempts).toBe(0);
    await page.locator('.cm-content').fill(`SELECT * FROM pokedex WHERE id=${id}`);
    await page.getByRole('button', { name: 'Catch Pokémon', exact: true }).click();
    await expect.poll(async () => (await saved(page)).encounter?.attempts).toBe(1);
    expect((await collectionSnapshot(page)).captures).toHaveLength(26);
    await page.locator('.cm-content').fill(adventureAssignment('adventure-hoenn-birch', { id, name }).sql);
    await page.getByRole('button', { name: 'Catch Pokémon', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Keep exploring', exact: true })).toBeVisible();
    const collection = await collectionSnapshot(page);
    expect(collection.captures).toHaveLength(27);
    expect(collection.captures.find(c => c.id === adventureRewardId('hoenn-birch'))).toMatchObject({ pokemon: { id }, level: 5, attempts: 2 });
    expect(collection.partyIds).toEqual([adventureRewardId('oak'), adventureRewardId('hoenn-birch')]);
    expect((await saved(page)).adventure).toMatchObject({ starterId: 1, hoennStarterId: id });
    await page.getByRole('button', { name: 'Keep exploring', exact: true }).click();
    await expect(page.getByRole('complementary', { name: 'Adventure objective' })).toContainText('Route 103');
    await page.reload(); expect((await collectionSnapshot(page)).captures).toHaveLength(27);
  });
}
