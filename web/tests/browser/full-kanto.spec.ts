import { chooseTurn } from '../fixtures/kanto-turn';
import { trainerVictoryId } from '../../src/shared/pokemon/trainer-victory';
import { isStoryStage, storyTeams } from '../../src/shared/pokemon/trainer-rosters';
import type { TrainerBattle } from '../../src/features/battle/model';
import { downloadOfflinePacks } from '../fixtures/offline-packs';
import { test, expect, type Page } from '@playwright/test';
import initSqlJs from 'sql.js';
import { readFileSync } from 'node:fs';
import { MAIN_ADVENTURE_TASKS, adventureAssignment, taskDetails, taskLocations, taskPokemon } from '../../src/features/safari/adventure';
import { createSafariSession } from '../../src/features/safari/model';
import { checkSafariQuery } from '../../src/features/safari/assignments';
import { KANTO_STORY } from '../../src/features/safari/kanto-story';
import { zoneById, type ZoneId } from '../../src/features/safari/zones';
import type { SafariSession } from '../../src/features/safari/types';
import { adventureRewardId, activityXp, type AdventureTask } from '../../src/shared/pokemon/activity';
import { applyCollectionCommand, createCollection, deposit } from '../../src/features/pc/model';
import { currentLevel } from '../../src/features/pc/progression';
import { collectionSnapshot } from '../fixtures/pc';
import { openSafariQuery, regionJourney } from '../fixtures/safari';

const opening = MAIN_ADVENTURE_TASKS.slice(0, 6);
const saved = (page: Page): Promise<SafariSession> => page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:safari')!));

/** Seed only this disposable browser's completed opening. Later rewards use real SQL/PC commits. */
async function seed(page: Page, tasks: AdventureTask[] = opening, fillParty = false, battles = false) {
  const SQL = await initSqlJs(), db = new SQL.Database(readFileSync('public/pokemon.sqlite'));
  let collection = { ...createCollection(), migrated: true };
  try {
    for (const task of tasks) {
      if (battles && ['viridian','pewter','cerulean'].includes(task)) {
        const stage = task === 'viridian' ? 'rival' : task === 'pewter' ? 'brock' : 'cerulean';
        collection = applyCollectionCommand(collection, {type:'trainer-victory', victory:{
          id:trainerVictoryId(stage), stage, battleId:stage, partyIds:[...collection.partyIds], wonAt:'2026-12-04T12:00:00.000Z'
        }});
        if (stage === 'brock') continue;
      }
      const pokemon = task === 'oak' ? { id: 1, name: 'Bulbasaur' } : taskPokemon[task];
      const sql = adventureAssignment(`adventure-${task}`, pokemon).sql;
      collection = deposit(collection, [{ id: adventureRewardId(task), pokemon: checkSafariQuery(db, sql, pokemon.id, `adventure-${task}`).safariPokemon,
        source: 'safari', sources: ['safari'], level: taskDetails[task].level, ball: 'poke-ball', attempts: 1, sql,
        location: zoneById(taskLocations[task]).name, caughtAt: '2026-12-04T12:00:00.000Z', firstRecordedAt: '2026-12-04T12:00:00.000Z',
        activity: { version: 1, kind: task, partyIds: [...collection.partyIds] } }]);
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
    adventure: { version: 1, active: true, starterId: 1, completed: [...tasks],
      ...(tasks.includes("johto-elm") ? {johtoStarterId:152} : {}),
      ...(tasks.includes("hoenn-birch") ? {hoennStarterId:252} : {}), ...(battles ? {openingStory:1 as const, rivalWon:true, battlesWon:["cerulean" as const]} : {}) } };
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

test.describe('complete Kanto in the production browser', () => {
  test.use({ hasTouch: true });
  for (const viewport of [{ width: 1440, height: 1000 }, { width: 820, height: 1180 }, { width: 1180, height: 820 }]) {
    test(`all later services, League and Hall of Fame persist offline at ${viewport.width}×${viewport.height}`, async ({ page, context }, info) => {
      test.setTimeout(180000);
      await page.setViewportSize(viewport); await page.emulateMedia({ reducedMotion: 'reduce' });
      await seed(page, opening, viewport.width !== 1440);
      // Native paths are walked by full-kanto.engine. Repositioning here bounds browser coverage
      // while exercising every actual dialogue, worked draft, SQL worker and durable reward.
      for (const task of MAIN_ADVENTURE_TASKS.slice(6)) {
        const story = KANTO_STORY[task as keyof typeof KANTO_STORY];
        await at(page, story.location as ZoneId);
        const game = page.getByRole('region', { name: 'Game window', exact: true });
        const dialogue = game.getByRole('region', { name: story.title, exact: true });
        await expect(dialogue).toBeVisible();
        if (['surge', 'celadon', 'champion'].includes(task)) { await dialogue.scrollIntoViewIfNeeded(); await page.screenshot({ path: info.outputPath(`${task}-dialogue.png`) }); }
        const before = (await collectionSnapshot(page)).captures.length;
        await dialogue.getByRole('button', { name: story.action, exact: true }).tap();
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
      const collection = await collectionSnapshot(page), champion = collection.captures.find(c => c.id === adventureRewardId('champion'))!, partner = collection.captures.find(c => c.id === adventureRewardId('oak'))!;
      expect(collection.captures).toHaveLength(26);
      expect(champion.activity?.hallOfFame).toEqual(collection.partyIds.map(captureId => { const member = collection.captures.find(c => c.id === captureId)!; return { captureId, pokemon: member.pokemon, level: currentLevel(member), shiny: false }; }));
      expect(partner.training?.xp).toBe(MAIN_ADVENTURE_TASKS.reduce((sum, task) => sum + activityXp(task), 0));
      await expect(page.getByRole('complementary', { name: 'Adventure objective' })).toContainText('Badges · 8/8');
      const session = await saved(page), path = regionJourney(session.zoneId, session.position, 'hall-of-fame', undefined, { stopAtDestination: true }).path!;
      await page.locator('.safari-map').focus();
      for (const direction of path) await page.keyboard.press(`Arrow${direction[0].toUpperCase()}${direction.slice(1)}`);
      const hall = page.getByRole('region', { name: 'Game window', exact: true }).getByRole('region', { name: 'Hall of Fame', exact: true });
      await expect(hall).toBeVisible(); await expect(hall).toContainText('Bulbasaur');
      await expect(hall).toContainText(`Lv. ${currentLevel(partner)}`);
      await hall.getByRole('button', { name: 'Keep exploring' }).scrollIntoViewIfNeeded();
      expect((await hall.getByRole('button', { name: 'Keep exploring' }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await hall.evaluate(node => node.scrollIntoView({ block: 'center' }));
      await page.screenshot({ path: info.outputPath('hall-of-fame.png') });
      await expect(page.getByText('SQL available offline', { exact: true })).toBeVisible({ timeout: 60000 });
      await downloadOfflinePacks(page, ['kanto']); await context.setOffline(true); await page.reload(); await page.getByRole('button', { name: 'Explore', exact: true }).click();
      await expect(hall).toBeVisible(); expect((await collectionSnapshot(page)).captures).toHaveLength(26);
      await page.keyboard.press('Escape'); await expect(hall).toHaveCount(0);
      await page.getByRole('button', { name: 'View Hall of Fame', exact: true }).tap(); await expect(hall).toBeVisible();
      if (viewport.width === 1440) {
        // Evolving after winning cannot rewrite the historical party snapshot.
        await page.getByRole('button', { name: 'PC Boxes', exact: true }).click();
        await page.getByRole('button', { name: /^Slot 1: Bulbasaur, level/ }).click();
        await page.getByRole('button', { name: 'Evolve into Ivysaur', exact: true }).click();
        await page.getByRole('button', { name: 'Explore', exact: true }).click();
        await expect(hall).toContainText('Bulbasaur'); await expect(hall).not.toContainText('Ivysaur');
        for (const task of ['articuno', 'zapdos', 'moltres', 'mewtwo'] as const) {
          const story = KANTO_STORY[task]; await at(page, story.location as ZoneId);
          await page.getByRole('button', { name: story.talk, exact: true }).tap();
          await page.getByRole('region', { name: story.title, exact: true }).getByRole('button', { name: story.action, exact: true }).tap();
          await openSafariQuery(page); await page.locator('.cm-content').fill(story.sql);
          await page.getByRole('button', { name: 'Catch Pokémon', exact: true }).click();
          await expect(page.getByRole('button', { name: 'Keep exploring', exact: true })).toBeVisible();
          await page.getByRole('button', { name: 'Keep exploring', exact: true }).click();
        }
        expect((await collectionSnapshot(page)).captures).toHaveLength(30);
      }
    });
  }
});

test('Classic Surf survives reload and movement switches; Smooth enters a native interior', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await seed(page, MAIN_ADVENTURE_TASKS.slice(0, 9));
  await at(page, 'pallet-town', { x: 8, y: 16 }, 'down');
  await page.locator('.safari-map').focus(); await page.keyboard.press('f');
  await expect(page.locator('.classic-surf-mount')).toBeVisible();
  const water = await saved(page); expect(water.position).toEqual({ x: 8, y: 17 });
  await page.reload(); await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await expect(page.locator('.classic-surf-mount')).toBeVisible();
  await page.getByLabel('Exploration movement', { exact: true }).selectOption('smooth');
  await expect(page.locator('.smooth-overworld')).toHaveAttribute('data-ready', 'true');
  await page.getByLabel('Exploration movement', { exact: true }).selectOption('classic');
  await expect(page.locator('.classic-surf-mount')).toBeVisible();
  expect((await saved(page)).position).toEqual(water.position);
  await page.locator('.safari-map').focus(); await page.keyboard.press('ArrowUp');
  await expect(page.locator('.classic-surf-mount')).toHaveCount(0);
  await at(page, 'vermilion-city', { x: 22, y: 33 }, 'down', true);
  await expect(page.locator('.smooth-overworld')).toHaveAttribute('data-ready', 'true');
  await page.locator('.smooth-overworld').focus(); await page.keyboard.press('e');
  await expect.poll(async () => (await saved(page)).zoneId).toBe('ssanne-exterior');
  await expect(page.locator('.safari-map')).toBeVisible();
  await expect(page.getByLabel('Exploration movement').locator('option[value="smooth"]')).toHaveAttribute('disabled', '');
  expect((await collectionSnapshot(page)).captures).toHaveLength(9);
});

test('Hybrid journey from Cascade Badge through every remaining battle and Hall of Fame', async ({page},info) => {
  test.setTimeout(480000);
  page.setDefaultTimeout(10000);
  await page.setViewportSize({width:1440,height:1000});
  await page.emulateMedia({reducedMotion:'reduce'});
  await seed(page,opening,true,true);
  const battle = ():Promise<TrainerBattle> => page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:trainer-battle')!));
  const button = (name:string) => page.getByRole('button',{name,exact:true});
  for (const task of MAIN_ADVENTURE_TASKS.slice(6)) {
    const story = KANTO_STORY[task as keyof typeof KANTO_STORY];
    await at(page,story.location as ZoneId);
    if (isStoryStage(task)) {
      await button('Continue').click();
      await button('Battle '+storyTeams[task][0]).click();
      await expect(page.getByRole('region',{name:'Trainer battle'})).toBeVisible();
      let b = await battle();
      if (['surge','lorelei','champion'].includes(task)) {
        await expect(button('Guard')).toBeInViewport();
        await page.screenshot({path:info.outputPath(task+'.png')});
      }
      while (b.phase === 'active' && b.turn < 120) {
        const action = chooseTurn(b);
        if (action.kind === 'move') await page.getByRole('group',{name:'Battle moves'}).getByRole('button').filter({hasText:action.name}).first().click();
        else if (action.kind === 'switch') await page.getByRole('group',{name:'Battle party'}).getByRole('button').nth(b.party.findIndex(p => p.id === action.partyId)).click();
        else if (action.kind === 'guard') await button('Guard').click();
        else await page.getByRole('button',{name:/^Potion/}).click();
        await expect.poll(async () => (await battle()).turn).toBe(b.turn+1);
        b = await battle();
      }
      console.log(task,b.phase,b.turn,b.party.map(p=>p.hp).join('/'));
      expect(b.phase,task).toBe('won');
      await button('Continue journey').click();
    }
    await button(isStoryStage(task) ? 'Start research' : story.action).click();
    await openSafariQuery(page);
    await page.getByText('SQL walkthrough',{exact:true}).click();
    await button('Load worked example').click();
    await button('Catch Pokémon').click();
    await button('Keep exploring').click();
    const pc = await collectionSnapshot(page);
    expect(pc.captures.some(p=>p.id===adventureRewardId(task))).toBe(true);
    if (['bill','surge','silph','earth'].includes(task)) {
      await button('PC Boxes').click();
      for (const slot of [1,2,3,8]) {
        const item = page.getByRole('button',{name:new RegExp('^Slot '+slot+':')});
        if (slot === 8 && task !== 'surge') continue;
        await item.click();
        if (slot === 8) await button('Add to party').click();
        const evolve = page.getByRole('button',{name:/^Evolve into/});
        while (await evolve.isVisible()) {
          const name = await evolve.textContent();
          await evolve.click();
          await expect(button(name!)).toHaveCount(0);
        }
      }
    }
  }
  const pc = await collectionSnapshot(page);
  expect(pc.trainerVictories).toHaveLength(18);
  expect(pc.captures.find(p=>p.id===adventureRewardId('champion'))?.activity?.hallOfFame).toHaveLength(6);
  await expect(page.getByLabel('Adventure objective')).toContainText('Badges · 8/8');
  const s = await saved(page);
  const path = regionJourney(s.zoneId,s.position,'hall-of-fame',s.fieldObstacles,{stopAtDestination:true}).path!;
  await page.locator('.safari-map').focus();
  for (const dir of path) await page.keyboard.press('Arrow'+dir[0].toUpperCase()+dir.slice(1));
  await expect(page.getByRole('region',{name:'Hall of Fame',exact:true})).toBeVisible();
  await page.screenshot({path:info.outputPath('hall.png')});
});

test('travelling party uses the destination cap and resumes wild battles in all three later regions', async ({page},info) => {
  test.setTimeout(90000);
  page.setDefaultTimeout(8000);
  await page.setViewportSize({width:1180,height:820});
  await seed(page,[...opening,'johto-elm','hoenn-birch'],false,true);
  const read = (): Promise<TrainerBattle> => page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:trainer-battle')!));
  const button = (name:string) => page.getByRole('button',{name,exact:true});
  for (const [region,zoneId,pokemonId,starterId,cap] of [
    ['johto','route-29',16,152,13],['hoenn','route-101',261,252,15],['sinnoh','route-201',396,undefined,11]
  ] as const) {
    const checkpoint = {...createSafariSession(zoneId),adventure:(await saved(page)).adventure,
      encounter:{id:region,pokemonId,level:8,assignmentId:'adventure-abilities',attempts:0,outcome:'active',fleeAfter:null}};
    await page.evaluate(s=>localStorage.setItem('pokesql:safari',JSON.stringify(s)),checkpoint);
    await page.reload();
    await button('Explore').click();
    await button('Fight').click();
    await expect(page.getByText('Level sync · Lv. '+cap+' max',{exact:false})).toBeVisible();
    const start = await read();
    expect(start.region).toBe(region);
    expect(start.starterId).toBe(starterId);
    expect(start.party[0].level).toBe(cap);
    await button('Guard').click();
    await expect.poll(async () => (await read()).turn).toBe(1);
    const turn = await read();
    await page.reload();
    await button('Explore').click();
    await expect(button('Forfeit battle')).toBeVisible();
    expect(await read()).toEqual(turn);
    await page.screenshot({path:info.outputPath(region+'.png')});
    await button('Forfeit battle').click();
    await expect(button('Fight')).toBeVisible();
    expect(currentLevel((await collectionSnapshot(page)).captures.find(p=>p.id===start.party[0].id)!)).toBeGreaterThan(cap);
  }
});
