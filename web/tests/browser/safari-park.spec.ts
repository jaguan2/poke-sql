import { test, expect } from '@playwright/test';
import { createSafariSession } from '../../src/features/safari/model';
import { createParkSession } from '../../src/features/safari/park-model';
import { encounterTable, sessionZone, rustlingPatch, weatherFor, zoneById } from '../../src/features/safari/zones';
import { safariAssignment } from '../../src/features/safari/assignments';
import { routePath, openSafariQuery } from '../fixtures/safari';
import { collectionSnapshot } from '../fixtures/pc';
import type { SafariSession } from '../../src/features/safari/types';

for (const viewport of [{ width: 1440, height: 1000 }, { width: 820, height: 1180 }, { width: 1180, height: 820 }]) {
  test(`separate Safari expeditions, sightings and modern catches persist offline at ${viewport.width}×${viewport.height}`, async ({ page, context }, info) => {
    test.setTimeout(120000); await page.setViewportSize(viewport); await page.emulateMedia({ reducedMotion: 'reduce' });
    const initial = createParkSession(17), zone = sessionZone(initial), today = new Date().toISOString().slice(0,10);
    let activeDay = today;
    const followingDay = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) + 86400000).toISOString().slice(0,10);
    await page.clock.setFixedTime(`${today}T12:00:00Z`);
    const wanted = zone.species.find(p => p.id > 493 && p.weight > 0)!;
    const table = encounterTable(zone, weatherFor(zone, today), undefined, today), index = table.rows.findIndex(r => r.pokemon.id === wanted.id);
    const pick = (table.rows.slice(0,index).reduce((sum,r) => sum+r.weight,0) + table.rows[index].weight/2) / table.totalWeight;
    await page.addInitScript(({ initial, adventure, pick }) => {
      if (!localStorage.getItem('pokesql:park')) localStorage.setItem('pokesql:park', JSON.stringify(initial));
      if (!localStorage.getItem('pokesql:safari')) localStorage.setItem('pokesql:safari', JSON.stringify(adventure));
      sessionStorage.setItem('pokesql:safari-controls-seen', 'yes'); Math.random = () => pick;
    }, { initial, adventure: createSafariSession(), pick });
    const snapshot = (key: string): Promise<SafariSession> => page.evaluate(key => JSON.parse(localStorage.getItem(`pokesql:${key}`)!), key);
    await page.goto('/'); await page.getByRole('button', { name: 'Safari Zone', exact: true }).click();
    await expect(page.getByText(/Choose your first partner with Professor Oak/)).toBeVisible();
    await page.getByRole('button', { name: 'Explore', exact: true }).click();
    await page.getByRole('button', { name: 'Visit Professor Oak', exact: true }).click();
    await page.getByRole('button', { name: /^Choose Bulbasaur/ }).click(); await openSafariQuery(page);
    await page.locator('.cm-content').fill('SELECT id,name,type1 FROM pokedex WHERE id=1;');
    await page.getByRole('button', { name: 'Catch Pokémon', exact: true }).click();
    await page.getByRole('button', { name: 'Keep exploring', exact: true }).click();
    // Park the regional adventure with an unfinished, valid research encounter.
    await page.evaluate(zone => {
      const s = JSON.parse(localStorage.getItem('pokesql:safari')!);
      localStorage.setItem('pokesql:safari', JSON.stringify({ ...s, zoneId: zone.id, layoutRevision: zone.layoutRevision ?? 0, position: zone.start, encounter: null }));
    }, zoneById('viridian-city'));
    await page.reload(); await page.getByRole('button', { name: 'Explore', exact: true }).click();
    await page.getByRole('button', { name: 'Investigate Route 1 sighting', exact: true }).click(); await openSafariQuery(page);
    await page.locator('.cm-content').fill('SELECT -- parked regional adventure');
    const parked = await snapshot('safari');
    await page.getByRole('button', { name: 'Safari Zone', exact: true }).click();
    await page.locator('.safari-park-lodge > summary').click();
    await expect(page.getByRole('group', { name: 'Safari park map', exact: true }).getByRole('button')).toHaveCount(6);
    await page.locator('.safari-park-lodge > summary').click();
    const preview = page.getByRole('region', { name: "Today's Safari Pokémon", exact: true });
    await expect(preview.locator(`[data-pokemon-id="${wanted.id}"] img`)).toHaveClass('is-silhouette');
    await preview.getByText(/All six habitats/).click();
    await expect(preview.locator('.safari-silhouette-habitat')).toHaveCount(6);
    const expectedIds = initial.park!.habitats.flatMap(h => encounterTable(sessionZone({ zoneId: h.id, park: initial.park }), 'clear', undefined, today).rows.map(r => r.pokemon.id)).sort((a,b) => a-b);
    expect((await preview.locator('[data-pokemon-id]').evaluateAll(nodes => nodes.map(n => Number(n.getAttribute('data-pokemon-id'))))).sort((a,b) => a-b)).toEqual(expectedIds);
    await preview.getByText(/All six habitats/).click();
    const research = page.getByRole('region', { name: 'Encounter research', exact: true });
    await research.locator('.cm-content').fill(`SELECT habitat,pokemon_name,location_id,pokemon_id FROM safari_sightings WHERE pokemon_id=${wanted.id};`);
    await research.getByRole('button', { name: 'Research locations', exact: true }).click();
    await research.getByRole('button', { name: `Pin ${wanted.name} · ${zone.name}`, exact: true }).click();
    await expect(page.locator('.safari-park-area[data-target=true]')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.locator('.safari-park-lodge > summary').click();
    await page.getByRole('region', { name: 'Safari lodge', exact: true }).scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath('safari-lodge.png') });
    await page.locator('.safari-park-lodge > summary').click();
    await page.locator('.safari-map').focus();
    for (const direction of routePath(zone.id, initial.position, rustlingPatch(zone, 0, initial.position)!)) {
      await page.keyboard.press(`Arrow${direction[0].toUpperCase()}${direction.slice(1)}`);
      if ((await snapshot('park')).encounter) break;
    }
    await expect(page.getByRole('group', { name: 'Encounter commands', exact: true })).toBeVisible();
    expect((await snapshot('park')).encounter?.pokemonId).toBe(wanted.id);
    await openSafariQuery(page); await page.locator('.cm-content').fill('SELECT -- unfinished Safari visitor');
    await page.getByRole('button', { name: 'Explore', exact: true }).click();
    await openSafariQuery(page); await expect(page.locator('.cm-content')).toContainText('parked regional adventure');
    expect(await snapshot('safari')).toEqual(parked);
    await expect(page.getByText('Available offline', { exact: true })).toBeVisible({ timeout: 60000 });
    await context.setOffline(true); await page.reload();
    await page.getByRole('button', { name: 'Safari Zone', exact: true }).click(); await openSafariQuery(page);
    await expect(page.locator('.cm-content')).toContainText('unfinished Safari visitor');
    expect((await collectionSnapshot(page)).captures).toHaveLength(1);
    const active = await snapshot('park');
    await page.locator('.cm-content').fill(safariAssignment(active.encounter!.assignmentId, wanted).sql);
    await page.getByRole('button', { name: 'Catch Pokémon', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Keep exploring', exact: true })).toBeVisible();
    expect((await collectionSnapshot(page)).captures).toHaveLength(2);
    await page.getByRole('button', { name: 'Keep exploring', exact: true }).click();
    await expect(preview.locator(`[data-pokemon-id="${wanted.id}"]`)).toHaveAttribute('data-revealed', 'true');
    await page.locator('.safari-park-lodge > summary').click();
    await page.getByRole('button', { name: 'Start new expedition', exact: true }).click();
    expect((await snapshot('park')).park?.round).toBe(1); expect((await snapshot('park')).catches).toBe(1);
    await research.getByRole('button', { name: 'Research locations', exact: true }).click();
    await page.reload(); await page.getByRole('button', { name: 'Safari Zone', exact: true }).click();
    expect((await snapshot('park')).park?.round).toBe(1);
    expect(await snapshot('safari')).toEqual(parked);
    expect((await collectionSnapshot(page)).captures).toHaveLength(2);
    if (viewport.width === 1440) {
      // The second mode shares the same capture authority while leaving the regional query parked.
      const next = await snapshot('park'), visitor = sessionZone(next).species.find(p => p.weight > 0)!;
      await page.evaluate(id => {
        const s = JSON.parse(localStorage.getItem('pokesql:park')!);
        localStorage.setItem('pokesql:park', JSON.stringify({ ...s, encounter: { id: 'park-assisted-check', pokemonId: id, assignmentId: 'field-notes', attempts: 0, outcome: 'active', fleeAfter: null, level: 13 }, draft: '-- preserved manual Safari draft' }));
      }, visitor.id);
      await page.reload(); await page.getByRole('button', { name: 'Safari Zone', exact: true }).click();
      activeDay = followingDay(activeDay);
      await page.clock.setFixedTime(`${activeDay}T12:00:00Z`);
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      expect((await snapshot('park')).park?.round).toBe(1);
      expect((await snapshot('park')).encounter?.id).toBe('park-assisted-check');
      await page.getByLabel('Play style', { exact: true }).selectOption('assisted');
      await page.getByRole('region', { name: 'Game window', exact: true }).getByRole('button', { name: 'Catch Pokémon', exact: true }).dblclick();
      await expect(page.getByRole('button', { name: 'Keep exploring', exact: true })).toBeVisible();
      const captures = (await collectionSnapshot(page)).captures;
      expect(captures).toHaveLength(3); expect(captures.find(c => c.id === 'safari:park-assisted-check')?.assisted).toBe(true);
      expect((await snapshot('park')).draft).toBe('-- preserved manual Safari draft');
      expect((await snapshot('safari')).draft).toBe(parked.draft);
      await page.getByRole('button', { name: 'Keep exploring', exact: true }).click();
      await expect.poll(async () => (await snapshot('park')).park?.round).toBe(2);
      await page.getByRole('button', { name: 'Bag', exact: true }).first().click();
      await page.getByRole('button', { name: 'Key Items', exact: true }).click();
      await page.getByRole('button', { name: /Eon Flute/ }).click();
      await expect(page.getByRole('button', { name: 'Use', exact: true })).toBeDisabled();
      await page.getByRole('button', { name: 'Close Bag', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Safari Zone', exact: true })).toBeVisible();
    }
    const beforeDaily = await snapshot('park'), count = (await collectionSnapshot(page)).captures.length;
    activeDay = followingDay(activeDay);
    await page.clock.setFixedTime(`${activeDay}T12:00:00Z`);
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect.poll(async () => (await snapshot('park')).park?.round).toBe(beforeDaily.park!.round + 1);
    const daily = await snapshot('park');
    expect(daily.park?.day).toBe(activeDay);
    expect(daily.park?.habitats.map(h => h.id)).not.toEqual(beforeDaily.park!.habitats.map(h => h.id));
    await expect(research.locator('table')).toHaveCount(0);
    await expect(preview).toContainText(activeDay);
    await page.screenshot({ path: info.outputPath('daily-silhouettes.png') });
    await page.reload(); await page.getByRole('button', { name: 'Safari Zone', exact: true }).click();
    expect((await snapshot('park')).park).toEqual(daily.park);
    expect((await collectionSnapshot(page)).captures).toHaveLength(count);
  });
}
