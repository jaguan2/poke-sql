import { test, expect } from '@playwright/test';
import { createSafariSession } from '../../src/features/safari/model';
import { collectionSnapshot } from '../fixtures/pc';
import type { SafariSession } from '../../src/features/safari/types';

for (const [zoneId, pokemonId, source] of [['viridian-forest', 25, undefined], ['route-103', 278, 'overworld-water']] as const) {
  test(`assisted wild catch in ${zoneId} preserves a manual draft and uses the durable reward flow`, async ({ page }) => {
    const session: SafariSession = { ...createSafariSession(zoneId), playStyle: 'assisted', draft: '-- unsent manual draft',
      encounter: { id: `assisted-wild-${zoneId}`, pokemonId, assignmentId: 'field-notes', attempts: 0, outcome: 'active', fleeAfter: null, level: 13, source } };
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(session => {
      if (!localStorage.getItem('pokesql:safari')) localStorage.setItem('pokesql:safari', JSON.stringify(session));
    }, session);
    await page.goto('/'); await page.getByRole('button', { name: 'Explore', exact: true }).click();
    await page.getByLabel('Play style', { exact: true }).selectOption('sql');
    await page.getByRole('region', { name: 'Game window', exact: true }).getByRole('button', { name: 'Catch Pokémon', exact: true }).click();
    await expect(page.locator('.cm-content')).toContainText('unsent manual draft');
    await page.getByLabel('Play style', { exact: true }).selectOption('assisted');
    await page.reload(); await page.getByRole('button', { name: 'Explore', exact: true }).click();
    expect((await collectionSnapshot(page)).captures).toHaveLength(0);
    await page.getByRole('region', { name: 'Game window', exact: true }).getByRole('button', { name: 'Catch Pokémon', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Keep exploring', exact: true })).toBeVisible();
    const capture = (await collectionSnapshot(page)).captures[0];
    expect(capture).toMatchObject({ pokemon: { id: pokemonId }, assisted: true, level: 13, attempts: 1 });
    expect(capture.sql).toContain(`id = ${pokemonId}`); expect(capture.sql).not.toContain('unsent');
    const caught = await page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:safari')!));
    expect(caught.draft).toBe('-- unsent manual draft'); expect(caught.lastCatch.assisted).toBe(true);
    await page.reload(); expect((await collectionSnapshot(page)).captures).toHaveLength(1);
  });
}
