import { test, expect, type Page } from '@playwright/test';
import { adventureAccess, adventureAssignment } from '../../src/features/safari/adventure';
import { battleActions, actionSql, maxHp, type TrainerBattle } from '../../src/features/battle/model';
import { regionJourney, openSafariQuery } from '../fixtures/safari';
import { collectionSnapshot } from '../fixtures/pc';
import type { SafariSession } from '../../src/features/safari/types';
import type { ZoneId } from '../../src/features/safari/zones';
const session = (page: Page): Promise<SafariSession> => page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:safari')!));
const battle = (page: Page): Promise<TrainerBattle> => page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:trainer-battle')!));
async function query(page: Page, sql: string) {
  await page.locator('.cm-content').fill(sql);
  await page.getByRole('button', { name: 'Run battle SQL', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Run battle SQL', exact: true })).toHaveAttribute('data-busy','false');
}
async function finish(page: Page, assisted = false) {
  for (let i = 0; i < 100; i++) {
    const b = await battle(page);
    if (b.phase !== 'active') {
      expect(b.phase).toBe('won');
      return;
    }
    const p = b.party[b.active], actions = battleActions(b);
    const a = p.hp === 0 ? actions.find(a => a.kind === 'switch') : p.hp <= maxHp(p) / 2 && b.potions ? actions.find(a => a.kind === 'potion') : actions.filter(a => a.kind === 'move').sort((a, c) => c.expectedDamage! - a.expectedDamage!)[0];
    expect(a).toBeDefined();
    if (assisted) {
      if (a!.kind === 'potion')
        await page.getByRole('button', { name: /^Potion ·/ }).click();
      else if (a!.kind === 'move')
        await page.getByRole('group', { name: 'Battle moves', exact: true }).getByRole('button', { name: new RegExp(a!.name) }).click();
      else
        await page.getByRole('group', { name: 'Battle party', exact: true }).getByRole('button').filter({ hasText: a!.name.replace('Switch to ', '') }).click();
    }
    else
      await query(page, actionSql(a!.action));
    await expect.poll(async () => (await battle(page)).turn).toBe(b.turn + 1);
  }
  throw new Error('Battle did not end');
}
async function walk(page: Page, destination: ZoneId) {
  const s = await session(page);
  const path = regionJourney(s.zoneId, s.position, destination, s.fieldObstacles, { access: id => adventureAccess(s, id), stopAtDestination: true }).path;
  expect(path, `${s.zoneId} to ${destination}`).toBeDefined();
  // Use actual keyboard movement through every portal; no position injection.
  for (const direction of path!) {
    const before = await session(page);
    if (!before.bag?.repelSteps) {
      await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Bag', exact: true }).click();
      await page.getByRole('button', { name: 'Max Repel', exact: false }).click();
      await page.getByRole('button', { name: 'Use', exact: true }).click();
      await page.getByRole('button', { name: 'Close Bag', exact: true }).click();
    }
    await page.locator('.safari-map').focus();
    await page.keyboard.press({ up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }[direction]);
    await expect.poll(async () => (await session(page)).steps).toBe(before.steps + 1);
  }
  expect((await session(page)).zoneId).toBe(destination);
}
async function catchTask(page: Page, task: 'oak' | 'viridian' | 'forest', id: number, name: string) {
  await openSafariQuery(page);
  await page.locator('.cm-content').fill(adventureAssignment(`adventure-${task}`, { id, name }).sql);
  await page.getByRole('button', { name: 'Catch Pokémon', exact: true }).click();
  await page.getByRole('button', { name: 'Keep exploring', exact: true }).click();
}
async function begin(page: Page, startBattle = true) {
  page.setDefaultTimeout(10000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await page.getByRole('button', { name: 'Skip tutorial', exact: true }).click();
  await page.getByRole('button', { name: 'Choose Bulbasaur' }).click();
  await catchTask(page, 'oak', 1, 'Bulbasaur');
  await page.getByRole('region', { name: 'Game window', exact: true }).getByRole('button', { name: 'Bag', exact: true }).click();
  await page.getByRole('button', { name: 'Max Repel', exact: false }).click();
  await page.getByRole('button', { name: 'Use', exact: true }).click();
  await page.getByRole('button', { name: 'Close Bag', exact: true }).click();
  await walk(page, 'route-1');
  if (!startBattle) return;
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Battle Rival', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Trainer battle', exact: true })).toBeVisible();
}
test('walk Oak → rival → forest → Brock; SQL research, reload and rewards preserve the journey', async ({ page }, info) => {
  test.setTimeout(180000);
  await page.setViewportSize({ width: 1600, height: 1100 });
  await begin(page);
  const original = await battle(page);
  await query(page, 'SELECT name,power FROM battle_moves;');
  await expect(page.getByText('Research results.', { exact: false })).toBeVisible();
  expect((await battle(page)).turn).toBe(0);
  await query(page, 'DELETE FROM pokemon;');
  expect((await battle(page)).turn).toBe(0);
  await page.locator('.cm-content').fill('WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x+1 FROM n) SELECT SUM(x) FROM n;');
  await page.getByRole('button', { name: 'Run battle SQL', exact: true }).click();
  await page.getByRole('button', { name: /Stop battle query/ }).click();
  await expect(page.getByRole('button', { name: 'Run battle SQL', exact: true })).toBeEnabled();
  expect((await battle(page)).turn).toBe(0);
  await query(page, actionSql(battleActions(original)[0].action));
  const first = await battle(page);
  expect(first.turn).toBe(1);
  await page.reload();
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
  expect(await battle(page)).toEqual(first);
  await page.screenshot({ path: info.outputPath('rival-desktop.png'), fullPage: true });
  await finish(page);
  await expect(page.getByRole('button', { name: 'Continue journey', exact: true })).toBeEnabled();
  expect((await collectionSnapshot(page)).captures).toHaveLength(1);
  await page.getByRole('button', { name: 'Continue journey', exact: true }).click();
  await walk(page, 'viridian-city');
  await page.getByRole('button', { name: 'Investigate Route 1 sighting', exact: true }).click();
  await catchTask(page, 'viridian', 16, 'Pidgey');
  await walk(page, 'viridian-forest');
  await page.getByRole('button', { name: 'Start forest survey', exact: true }).click();
  await catchTask(page, 'forest', 10, 'Caterpie');
  await walk(page, 'pewter-gym');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Battle Brock', exact: true }).click();
  await finish(page);
  await expect(page.getByRole('button', { name: 'Continue journey', exact: true })).toBeEnabled();
  let pc = await collectionSnapshot(page);
  expect(pc.captures).toHaveLength(3);
  expect(pc.trainerVictories?.map(v => v.stage)).toEqual(['rival', 'brock']);
  expect(pc.captures.some(c => [74, 95].includes(c.pokemon.id))).toBe(false);
  await page.screenshot({ path: info.outputPath('brock-desktop.png'), fullPage: true });
  await page.reload();
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
  expect((await collectionSnapshot(page)).captures).toEqual(pc.captures);
  await page.getByRole('button', { name: 'Continue journey', exact: true }).click();
  await expect(page.getByRole('complementary', { name: 'Adventure objective' })).toContainText('Boulder Badge earned');
  await walk(page, 'route-3');
  expect((await session(page)).adventure?.completed).toContain('pewter');
});
for (const viewport of [{ width: 820, height: 1180 }, { width: 1180, height: 820 }])
  test(`assisted battle and failed reward retry at ${viewport.width}×${viewport.height}`, async ({ page }, info) => {
    test.setTimeout(90000);
    await page.setViewportSize(viewport);
    await begin(page);
    await page.getByLabel('Play style',{exact:true}).selectOption('assisted');
  await page.screenshot({ path: info.outputPath('rival-tablet.png'), fullPage: true });
    // Abort only PC readwrite transactions, preserving the saved won battle outbox.
    await page.evaluate(() => { const original = IDBDatabase.prototype.transaction; (window as any).restoreBattleTransactions = () => { IDBDatabase.prototype.transaction = original; }; IDBDatabase.prototype.transaction = function (...args: any[]) { const tx = original.apply(this, args as any); if (this.name === 'pokesql-collection-v1' && args[1] === 'readwrite')
      queueMicrotask(() => { try {
        tx.abort();
      }
      catch { } }); return tx; }; });
    await finish(page, true);
    await expect(page.getByRole('button', { name: 'Continue journey', exact: true })).toBeDisabled();
    const won = await battle(page);
    expect((await collectionSnapshot(page)).trainerVictories ?? []).toHaveLength(0);
    if(viewport.width===820){
      await page.reload();
      await page.getByRole('button',{name:'Explore',exact:true}).click();
      expect((await battle(page)).phase).toBe('won');
      expect((await battle(page)).turn).toBe(won.turn);
    }else await page.evaluate(() => (window as any).restoreBattleTransactions());
    await page.getByRole('button', { name: 'Retry reward save', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Continue journey', exact: true })).toBeEnabled();
    expect((await battle(page)).turn).toBe(won.turn);
    expect((await collectionSnapshot(page)).trainerVictories).toHaveLength(1);
    await page.reload();
    await page.getByRole('button', { name: 'Explore', exact: true }).click();
    expect((await battle(page)).turn).toBe(won.turn);
    expect((await collectionSnapshot(page)).trainerVictories).toHaveLength(1);
  });


test.describe('battle draft and dialogue controls', () => {
  test.use({ hasTouch: true });
  for (const viewport of [{ width: 1440, height: 1100 }, { width: 820, height: 1180 }, { width: 1180, height: 820 }]) {
    test(`manual research and Assisted switching survive reload at ${viewport.width}`, async ({ page }, info) => {
      test.setTimeout(60000);
      await page.setViewportSize(viewport);
      await begin(page, false);
      await expect(page.getByRole('complementary', { name: 'Adventure objective' })).toContainText('Battle your rival on Route 1');
      await page.keyboard.press('Escape');
      await expect(page.getByRole('heading', { name: 'Your rival', exact: true })).toHaveCount(0);
      await expect(page.locator('.safari-map')).toBeFocused();
      const steps = (await session(page)).steps;
      await page.keyboard.press('ArrowUp');
      await expect.poll(async () => (await session(page)).steps).toBe(steps + 1);
      await page.getByRole('button', { name: 'Talk to Rival', exact: true }).tap();
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
      await page.getByRole('button', { name: 'Battle Rival', exact: true }).click();
      const manual = '-- My unfinished research\nSELECT name FROM battle_moves;';
      await query(page, manual);
      await expect(page.locator('.battle-sql-panel [role="alert"]')).toHaveCount(0);
      await expect(page.getByText('Research results.', { exact: false })).toBeVisible();
      expect((await battle(page)).turn).toBe(0);
      await page.getByLabel('Play style', { exact: true }).selectOption('assisted');
      await page.getByRole('group', { name: 'Battle moves', exact: true }).getByRole('button', { name: /Tackle/ }).tap();
      await expect.poll(async () => (await battle(page)).turn).toBe(1);
      const after = await battle(page);
      expect(after.draft).toBe(manual);
      expect(after.lastAssistedSql).toContain("'move:33'");
      await page.getByText('Last assisted SQL', { exact: true }).click();
      await expect(page.locator('.battle-assisted-sql code')).toHaveText(after.lastAssistedSql!);
      await page.getByLabel('Play style', { exact: true }).selectOption('sql');
      await expect(page.locator('.cm-content')).toContainText('My unfinished research');
      await page.reload();
      await page.getByRole('button', { name: 'Explore', exact: true }).click();
      expect((await battle(page)).turn).toBe(1);
      expect((await battle(page)).draft).toBe(manual);
      expect((await battle(page)).lastAssistedSql).toBe(after.lastAssistedSql);
      await page.getByText('Last assisted SQL', { exact: true }).click();
      await expect(page.locator('.battle-assisted-sql code')).toHaveText(after.lastAssistedSql!);
      await page.screenshot({ path: info.outputPath('battle-draft-resumed.png') });
    });
  }
});
