import { test, expect } from '@playwright/test';
import { entriesFor } from '../fixtures/pokemon-encounters';
import { collectionSnapshot } from '../fixtures/pc';

test('old PC saves gain stable IVs, appraisal and isolated collection SQL', async ({page}, info) => {
  await page.setViewportSize({width: 1440, height: 1024});
  await page.addInitScript(value => localStorage.setItem('pokesql:encounters', JSON.stringify(value)), await entriesFor([1, 4, 7]));
  const button = (name: string) => page.getByRole('button', {name, exact: true});
  await page.goto('/');
  await button('PC Boxes').click();
  await button('Slot 1: Bulbasaur').click();
  const before = await collectionSnapshot(page);
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('pokesql-collection-v1');
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('captures', 'readwrite');
      const store = tx.objectStore('captures');
      const all = store.getAll();
      all.onsuccess = () => {
        for (const c of all.result) {
          delete c.ivs;
          c.importedNote = 'kept';
          store.put(c);
        }
      };
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onabort = () => reject(tx.error);
    };
  }));
  await page.reload();
  await button('PC Boxes').click();
  await button('Slot 1: Bulbasaur').click();
  const after = await collectionSnapshot(page);
  expect(after).toEqual({ ...before, captures: before.captures.map(c => ({ ...c, importedNote: 'kept' })) });
  await page.locator('summary').filter({hasText:'Appraise'}).click();
  await expect(page.locator('.pc-appraisal meter')).toHaveCount(6);
  await page.screenshot({path:info.outputPath('appraisal.png')});
  await page.setViewportSize({ width:820, height:1180 });
  await page.locator('details').filter({has: page.locator('meter')}).scrollIntoViewIfNeeded();
  await page.screenshot({path:info.outputPath('appraisal-tablet.png')});
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByLabel('Sort collection').selectOption('ivs');
  await expect(page.locator('.pc-search-result')).toHaveCount(3);
  await button('Free practice').click();
  const editor = page.locator('.cm-content');
  await editor.fill('SELECT 992;');
  await button('Collection SQL').click();
  const run = () => page.getByRole('button',{name:/Run query/}).click();
  await run();
  await expect(page.getByRole('cell',{name:'Bulbasaur'})).toBeVisible();
  await page.screenshot({path:info.outputPath('collection-query.png')});
  await editor.fill('SELECT SUM(iv_total) AS total FROM my_pokemon m JOIN pokedex p ON p.id=m.pokemon_id;');
  await run();
  const sum = after.captures.flatMap(c => c.ivs!).reduce((a,b) => a+b,0);
  await expect(page.getByRole('cell',{name:String(sum)})).toBeVisible();
  await editor.fill('DELETE FROM my_pokemon;');
  await run();
  await expect(page.getByText(/Use one SELECT/)).toBeVisible();
  await button('Back to free practice').click();
  await expect(editor).toHaveText('SELECT 992;');
  await editor.fill('SELECT * FROM my_pokemon;');
  await run();
  await expect(page.getByText(/no such table: my_pokemon/)).toBeVisible();
  await page.reload();
  await button('PC Boxes').click();
  await button('Slot 1: Bulbasaur').click();
  expect(await collectionSnapshot(page)).toEqual(after);
});
