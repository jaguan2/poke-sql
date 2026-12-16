import { test, expect } from '@playwright/test';
import { zoneById } from '../../src/features/safari/zones';
import { createSafariSession } from '../../src/features/safari/model';
import { collectionSnapshot } from '../fixtures/pc';
import type { SafariSession } from '../../src/features/safari/types';

const saved = (page: import('@playwright/test').Page): Promise<SafariSession> => page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:safari')!));
for (const viewport of [{ width: 1440, height: 1000 }, { width: 820, height: 1180 }, { width: 1180, height: 820 }]) {
  test(`research, map pins and assisted rewards persist offline at ${viewport.width}×${viewport.height}`, async ({ page, context }, info) => {
    test.setTimeout(90000); await page.setViewportSize(viewport); await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(session => {
      if (!localStorage.getItem('pokesql:safari')) localStorage.setItem('pokesql:safari', JSON.stringify(session));
      sessionStorage.setItem('pokesql:safari-controls-seen', 'yes');
    }, createSafariSession());
    await page.goto('/'); await page.getByRole('button', { name: 'Explore', exact: true }).click();
    const research = page.getByRole('region', { name: 'Encounter research', exact: true });
    const game = page.getByRole('region', { name: 'Game window', exact: true });
    await expect(game.locator('.cm-content')).toHaveCount(0);
    await page.locator('.region-map > summary').click();
    await page.getByLabel('Find Pokémon', { exact: true }).fill('Pikachu');
    await expect(page.locator('.region-map-place.is-target')).not.toHaveCount(0);
    await page.getByRole('button', { name: 'Research Pikachu with SQL', exact: true }).click();
    await expect(research.locator('.cm-content')).toContainText("pokemon_name = 'Pikachu'");
    await expect(research.locator('table')).toHaveCount(0);
    await page.locator('.region-map > summary').click();
    await research.getByRole('button', { name: 'Research locations', exact: true }).click();
    await expect(research.getByRole('button', { name: 'Pin Pikachu · Viridian Forest', exact: true })).toBeVisible();
    expect((await collectionSnapshot(page)).captures).toHaveLength(0);
    await research.getByRole('button', { name: 'Pin Pikachu · Viridian Forest', exact: true }).click();
    await expect(game.locator('.safari-tracked-target')).toContainText('Viridian Forest');
    await expect(game.locator('.adventure-route')).toContainText('Route 1');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await research.scrollIntoViewIfNeeded();
    await page.screenshot({ path: info.outputPath('research-map-target.png') });
    if (viewport.width === 1440) {
      await research.locator('.cm-content').fill('WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x+1 FROM n WHERE x<100000000) SELECT SUM(x) FROM n;');
      await research.getByRole('button', { name: 'Research locations', exact: true }).click();
      await research.getByRole('button', { name: 'Stop query', exact: true }).click();
      await expect(research.getByRole('alert')).toContainText('stopped');
      expect((await collectionSnapshot(page)).captures).toHaveLength(0);
    }
    await research.locator('.cm-content').fill('DELETE FROM encounters;');
    await research.getByRole('button', { name: 'Research locations', exact: true }).click();
    await expect(research.getByRole('alert')).toBeVisible();
    await research.locator('.cm-content').fill('SELECT -- preserved research draft');
    await page.reload(); await page.getByRole('button', { name: 'Explore', exact: true }).click();
    await expect(research.locator('.cm-content')).toContainText('preserved research draft');
    await expect(research.locator('table')).toHaveCount(0); expect((await saved(page)).target?.pokemonId).toBe(25);
    // A map lookup must be consumed once, rather than replacing later draft edits on return.
    await page.locator('.region-map > summary').click();
    await page.getByLabel('Find Pokémon', { exact: true }).fill('Pikachu');
    await page.getByRole('button', { name: 'Research Pikachu with SQL', exact: true }).click();
    await page.locator('.region-map > summary').click();
    await research.locator('.cm-content').fill('-- research draft after map lookup');
    await page.getByRole('button', { name: 'Visit Professor Oak', exact: true }).click();
    await game.getByRole('button', { name: /^Choose Squirtle/ }).click();
    await page.getByLabel('Play style', { exact: true }).selectOption('assisted');
    await expect(page.getByRole('heading', { name: 'Assisted play', exact: true })).toBeVisible();
    await page.getByText('Show SQL', { exact: true }).click();
    await expect(page.locator('.safari-assisted-sql')).toContainText('id = 7');
    expect((await collectionSnapshot(page)).captures).toHaveLength(0);
    if (viewport.width === 1440) { await page.reload(); await page.getByRole('button', { name: 'Explore', exact: true }).click(); }
    expect((await collectionSnapshot(page)).captures).toHaveLength(0); expect((await saved(page)).encounter?.attempts).toBe(0);
    await game.getByRole('button', { name: 'Catch Pokémon', exact: true }).dblclick();
    await expect(page.getByRole('button', { name: 'Keep exploring', exact: true })).toBeVisible();
    let collection = await collectionSnapshot(page);
    expect(collection.captures).toHaveLength(1); expect(collection.captures[0]).toMatchObject({ assisted: true, pokemon: { id: 7 }, activity: { kind: 'oak' } });
    expect(collection.captures[0].sql).toContain('id = 7'); expect(collection.partyIds).toEqual(['safari:kanto-v1:oak']);
    await page.screenshot({ path: info.outputPath('assisted-starter.png') });
    await page.getByRole('button', { name: 'Keep exploring', exact: true }).click();
    await expect(research.locator('.cm-content')).toContainText('research draft after map lookup');
    if (viewport.width === 1440) {
      for (const [zoneId, action] of [['viridian-city', 'Investigate Route 1 sighting'], ['viridian-forest', 'Start forest survey'], ['pewter-city', 'Challenge Brock']] as const) {
        await page.evaluate(zone => {
          const session = JSON.parse(localStorage.getItem('pokesql:safari')!);
          localStorage.setItem('pokesql:safari', JSON.stringify({ ...session, zoneId: zone.id, layoutRevision: zone.layoutRevision ?? 0, position: zone.start, encounter: null, exploration: undefined, visited: [...new Set([...session.visited, zone.id])] }));
        }, zoneById(zoneId));
        await page.reload(); await page.getByRole('button', { name: 'Explore', exact: true }).click();
        await game.getByRole('button', { name: action, exact: true }).click();
        await game.getByRole('button', { name: 'Catch Pokémon', exact: true }).click();
        await expect(page.getByRole('button', { name: 'Keep exploring', exact: true })).toBeVisible();
        await page.getByRole('button', { name: 'Keep exploring', exact: true }).click();
        if (zoneId === 'viridian-forest') {
          await expect(game.locator('.adventure-route')).toHaveCount(0);
          await game.locator('.safari-tracked-target').getByRole('button', { name: 'Clear target', exact: true }).click();
          await expect(game.locator('.adventure-route')).toHaveCount(1);
        }
      }
      const captures = (await collectionSnapshot(page)).captures;
      expect(captures).toHaveLength(4); expect(captures.every(c => c.assisted)).toBe(true);
      expect(captures.find(c => c.id === 'safari:kanto-v1:oak')?.training?.xp).toBe(400);
      await expect(page.getByRole('complementary', { name: 'Adventure objective' })).toContainText('Boulder Badge earned');
      expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:completed') ?? '[]'))).toEqual([]);
    }
    await page.getByLabel('Play style', { exact: true }).selectOption('sql');
    expect((await saved(page)).adventure?.completed).toContain('oak');
    await expect(page.getByText('SQL available offline', { exact: true })).toBeVisible({ timeout: 60000 });
    await context.setOffline(true); await page.reload(); await page.getByRole('button', { name: 'Explore', exact: true }).click();
    collection = await collectionSnapshot(page); expect(collection.captures).toHaveLength(viewport.width === 1440 ? 4 : 1); expect((await saved(page)).playStyle).toBe('sql');
    await research.locator('.cm-content').fill("SELECT location, location_id, pokemon_id FROM encounter_locations WHERE pokemon_name='Mudkip';");
    await research.getByRole('button', { name: 'Research locations', exact: true }).click();
    await expect(research.getByRole('button', { name: 'Pin Mudkip · Littleroot Town', exact: true })).toBeVisible();
    expect((await saved(page)).catches).toBe(viewport.width === 1440 ? 4 : 1);
  });
}
