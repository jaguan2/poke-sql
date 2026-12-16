import { test, expect, type Page } from '@playwright/test';
import { nearSafariGrass, openSafariQuery } from '../fixtures/safari';
import { collectionSnapshot } from '../fixtures/pc';

async function openEncounter(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(session => {
    if (sessionStorage.getItem('catalog-test-seeded')) return;
    sessionStorage.setItem('catalog-test-seeded', 'yes');
    localStorage.setItem('pokesql:safari', JSON.stringify(session));
  }, { ...nearSafariGrass('coast'), encounter: { id: 'catalog-catch', pokemonId: 131, level: 37, assignmentId: 'field-notes', attempts: 0, outcome: 'active', fleeAfter: 8 } });
  await page.goto('/'); await page.getByRole('button', { name: 'Explore', exact: true }).click();
}
async function catchLapras(page: Page) {
  await openSafariQuery(page); await page.locator('.cm-content').fill('SELECT id, name, type1, type2 FROM pokedex WHERE id = 131;');
  await page.getByRole('button', { name: 'Catch Pokémon', exact: true }).click();
}

test.use({ serviceWorkers: 'block' });
test('descriptions load on demand and a failed load keeps the capture safe until reload', async ({ page }) => {
  let requests = 0;
  await page.route('**/assets/pokedex-entries-*.js', route => { requests++; return route.abort(); });
  await openEncounter(page);
  expect(requests).toBe(0);
  await catchLapras(page);
  const entry = page.getByRole('article', { name: 'Lapras Pokédex entry', exact: true });
  await expect(entry).toContainText('Pokédex entry unavailable. Reload to retry.');
  await expect(entry.getByRole('heading', { name: 'Lapras', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Keep exploring', exact: true })).toBeEnabled();
  expect(requests).toBeGreaterThan(0);
  expect((await collectionSnapshot(page)).captures.map(capture => capture.id)).toEqual(['safari:catalog-catch']);
  await page.unroute('**/assets/pokedex-entries-*.js'); await page.reload();
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await expect(entry.locator('.safari-entry-description')).toContainText('Crossing icy seas');
  expect((await collectionSnapshot(page)).captures.map(capture => capture.id)).toEqual(['safari:catalog-catch']);
});


test.describe('first offline entry', () => {
  test.use({ serviceWorkers: 'allow' });
  test('a description not previously opened is available for the first offline catch', async ({ page, context }) => {
    await openEncounter(page); await page.getByText('SQL available offline', { exact: true }).waitFor();
    await context.setOffline(true); await catchLapras(page);
    const entry = page.getByRole('article', { name: 'Lapras Pokédex entry', exact: true });
    await expect(entry.locator('.safari-entry-description')).toContainText('Crossing icy seas');
    await expect(entry.locator('footer')).toContainText('Pokémon Shield');
    expect((await collectionSnapshot(page)).captures.map(capture => capture.id)).toEqual(['safari:catalog-catch']);
  });
});
