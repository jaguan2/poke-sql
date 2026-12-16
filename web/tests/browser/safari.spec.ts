import { test, expect, type Page } from '@playwright/test';
import { createSafariSession, walkSafari } from '../../src/features/safari/model';
import type { SafariSession } from '../../src/features/safari/types';
import { entriesFor } from '../fixtures/pokemon-encounters';
import { nearSafariGrass, routePath, openSafariQuery } from '../fixtures/safari';
import { zoneById } from '../../src/features/safari/zones';
import { collectionSnapshot } from '../fixtures/pc';

async function seed(page: Page, session: SafariSession = nearSafariGrass()) {
  await page.addInitScript(session => {
    if (sessionStorage.getItem('safari-seeded')) return;
    localStorage.setItem('pokesql:safari', JSON.stringify(session));
    sessionStorage.setItem('safari-seeded', 'yes');
  }, session);
}
async function open(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Safari Zone/ })).toBeVisible();
}
async function encounter(page: Page) {
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.safari-battle-scene')).toBeVisible();
  await expect(page.getByRole('button', { name: /Catch Pokémon/ })).toBeVisible();
  await openSafariQuery(page);
  return page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:safari')!).encounter.pokemonId as number);
}
async function edit(page: Page, sql: string) {
  if (await page.locator('.safari-encounter').count()) await openSafariQuery(page);
  await page.locator('.cm-content').focus();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText(sql);
  await expect(page.locator('.cm-content')).toHaveText(sql, { useInnerText: true });
}
async function check(page: Page, sql: string) {
  await edit(page, sql);
  await page.getByRole('button', { name: /Catch Pokémon/ }).click();
}

test('a new named encounter starts a name query and completing it plays the catch animation', async ({ page }) => {
  await seed(page);
  await page.addInitScript(() => { Math.random = () => 0; });
  await open(page); await encounter(page);
  await expect(page.locator('.cm-content')).toHaveText('SELECT * FROM pokedex\nWHERE name = ', { useInnerText: true });
  await page.locator('.cm-content').focus(); await page.keyboard.press('ControlOrMeta+End');
  await page.keyboard.insertText("'Caterpie';");
  await page.getByRole('button', { name: 'Catch Pokémon', exact: true }).click();
  await expect(page.locator('.safari-battle-scene')).toHaveClass(/is-catching/);
  await expect(page.getByText('Gotcha! Caterpie was caught!', { exact: true })).toBeVisible();
  expect((await collectionSnapshot(page)).captures.map(capture => capture.pokemon.name)).toEqual(['Caterpie']);
});

test('restored encounters do not replay the battle entrance', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const saved = walkSafari(nearSafariGrass(), 'left', 1, 0, 'saved-encounter');
  await seed(page, saved);
  await open(page);
  await expect(page.getByRole('button', { name: /Catch Pokémon/ })).toBeVisible();
  await openSafariQuery(page);
  await expect(page.locator('.encounter-sprite')).toHaveCSS('animation-name', 'none');
  await expect(page.locator('.encounter-trainer')).toHaveCSS('animation-name', 'none');
  await page.getByRole('button', { name: 'Back to workspace', exact: true }).click();
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await expect(page.locator('.encounter-sprite')).toHaveCSS('animation-name', 'none');
});

test('tracking previews are free, and Ctrl+Enter catches instead of only previewing', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seed(page, { ...nearSafariGrass('volcano'), encounter: {
    id: 'track-growlithe', pokemonId: 58, level: 8, assignmentId: 'tracking', attempts: 0, outcome: 'active', fleeAfter: 5,
  } });
  await open(page);
  const scene = page.getByRole('group', { name: 'Wild Pokémon encounter', exact: true });
  const chances = page.getByRole('progressbar', { name: 'Catch chances remaining' });
  const throwBall = page.getByRole('button', { name: 'Catch Pokémon', exact: true });
  await expect(scene.getByRole('heading', { name: '???', exact: true })).toBeVisible();
  await expect(scene.getByText('Lv.8')).toBeVisible();
  await expect(scene.locator('.encounter-sprite')).toHaveCount(0);
  const candidates = "SELECT id FROM pokedex WHERE generation_id = 1 AND type1 = 'fire' AND height_m < 0.8";
  await edit(page, candidates);
  await page.getByRole('button', { name: 'Preview SQL', exact: true }).click();
  await expect(page.getByText('3 rows returned. Use another clue to narrow the search.')).toBeVisible();
  await expect(chances).toHaveAttribute('value', '5');
  await throwBall.click();
  await expect(chances).toHaveAttribute('value', '4');
  await edit(page, `${candidates} AND weight_kg >= 15;`);
  await page.keyboard.press('ControlOrMeta+Enter');
  await expect(page.getByRole('img', { name: 'Wild Growlithe', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Open PC Boxes', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Slot 1: Growlithe, level 8', exact: true })).toBeVisible();
  expect((await collectionSnapshot(page)).captures).toHaveLength(1);
});

test('Run away returns to the route on a phone and clears the tracking encounter after reload', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seed(page, { ...nearSafariGrass('volcano'), encounter: {
    id: 'skip-pony', pokemonId: 77, level: 9, assignmentId: 'tracking', attempts: 0, outcome: 'active', fleeAfter: null,
  }, draft: 'SELECT id FROM pokedex' });
  await open(page);
  await page.getByRole('button', { name: 'Run away', exact: true }).click();
  const map = page.getByRole('group', { name: 'Ember Foothills exploration map', exact: true });
  await expect(map).toBeFocused();
  await expect(page.getByText('You got away safely.')).toBeVisible();
  await expect(page.locator('.safari-pass strong')).toHaveText('00');
  await page.reload();
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await expect(map).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:safari')!))).toMatchObject({ encounter: null, draft: '', catches: 0 });
});

test('fresh encounters rustle on the map, slide into battle, and then unlock the SQL catch', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await seed(page);
  await open(page);
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByText('Something is moving in the grass!', { exact: true })).toBeVisible();
  await page.waitForTimeout(130);
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.safari-player')).toHaveAttribute('data-x', String(nearSafariGrass().position.x - 1));
  await expect(page.getByRole('button', { name: /Catch Pokémon/ })).toHaveCount(0);
  await expect(page.locator('.is-entering .encounter-sprite')).toHaveCSS('animation-name', 'safari-slide-wild');
  await expect(page.locator('.is-entering .encounter-trainer')).toHaveCSS('animation-name', 'safari-slide-trainer');
  await expect(page.locator('.safari-battle-wipe span').first()).toHaveCSS('animation-name', 'safari-wipe-left');
  await page.screenshot({ path: info.outputPath('sliding-encounter.png') });
  await expect(page.getByRole('button', { name: /Catch Pokémon/ })).toBeEnabled();
  await expect(page.locator('.encounter-sprite')).toHaveCSS('animation-name', 'none');
});

test('successful catches register habitat progress and move the shaking patch; leaving does neither', async ({ page }, info) => {
  await seed(page);
  await open(page);
  const progress = page.getByRole('progressbar', { name: 'Verdant Forest collection progress' });
  await expect(progress).toHaveAttribute('value', '0');
  const initialPatch = await page.locator('.safari-rustle').evaluate(node => [node.getAttribute('data-x'), node.getAttribute('data-y')]);
  await encounter(page);
  await page.getByRole('button', { name: 'Run away', exact: true }).click();
  await expect(page.getByRole('group', { name: 'Verdant Forest exploration map' })).toBeFocused();
  await expect(progress).toHaveAttribute('value', '0');
  expect(await page.locator('.safari-rustle').evaluate(node => [node.getAttribute('data-x'), node.getAttribute('data-y')])).toEqual(initialPatch);
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.safari-player')).toHaveAttribute('data-x', String(nearSafariGrass().position.x));
  await page.waitForTimeout(130); // Respect the shared keyboard/touch walking cadence.
  const id = await encounter(page);
  const name = await page.locator('#safari-wild-name').evaluate(node => node.childNodes[0].textContent);
  await check(page, `SELECT id, name, type1, type2 FROM pokedex WHERE id=${id};`);
  await expect(page.getByText('Gotcha!', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Keep exploring', exact: true }).click();
  await expect(progress).toHaveAttribute('value', '1');
  await expect(page.getByRole('row', { name: `${name}: registered`, exact: true })).toBeVisible();
  const nextPatch = await page.locator('.safari-rustle').evaluate(node => [node.getAttribute('data-x'), node.getAttribute('data-y')]);
  expect(nextPatch).not.toEqual(initialPatch);
  await page.setViewportSize({ width: 1440, height: 1200 });
  await page.screenshot({ path: info.outputPath('habitat-progress.png'), animations: 'disabled' });
  await page.reload();
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await expect(progress).toHaveAttribute('value', '1');
  expect(await page.locator('.safari-rustle').evaluate(node => [node.getAttribute('data-x'), node.getAttribute('data-y')])).toEqual(nextPatch);
});

test('walking controls, collisions, biome pools and featured areas work with keyboard movement', async ({ page }, info) => {
  await seed(page, { ...createSafariSession('forest'), position: { x: 2, y: 8 } });
  await page.setViewportSize({ width: 1440, height: 1200 });
  await open(page);
  const player = page.locator('.safari-player');
  const map = page.getByRole('group', { name: 'Verdant Forest exploration map' });
  await map.focus(); await page.keyboard.press('ArrowLeft');
  await expect(player).toHaveAttribute('data-x', '2');
  await expect(player).toHaveAttribute('data-facing', 'left');
  await page.waitForTimeout(130);
  await page.keyboard.press('d');
  await expect(player).toHaveAttribute('data-x', '3');
  const pool = page.getByRole('complementary', { name: 'Verdant Forest encounter pool' });
  await expect(pool.getByRole('row', { name: 'Unknown common Pokémon', exact: true }).first()).toBeVisible();
  await expect(pool).not.toContainText('Caterpie');
  await page.locator('.safari-area-picker > summary').click();
  await page.getByRole('button', { name: /Willow Wetlands/ }).click();
  await expect(page.getByRole('group', { name: 'Willow Wetlands exploration map' })).toBeVisible();
  await expect(page.locator('.safari-field-guide img.safari-silhouette[src$="/54.png"]')).toBeVisible();
  await page.locator('.safari-area-picker > summary').click();
  await page.getByRole('button', { name: /Amber Ridge/ }).click();
  await expect(page.locator('.safari-field-guide img.safari-silhouette[src$="/246.png"]')).toBeVisible();
  await expect(page.locator('.safari-zones button')).toHaveCount(9);
  await expect(page.locator('.safari-zones button:disabled')).toHaveCount(0);
  await expect(page.locator('.safari-zones')).toContainText('Featured today');
  await page.locator('.safari-area-picker > summary').click();
  await page.getByRole('button', { name: /Verdant Forest/ }).click();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('radio', { name: 'Dusk Ball', exact: true }).check();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(page.getByText('SQL available offline', { exact: true })).toBeVisible({ timeout: 25000 });
  await page.screenshot({ path: info.outputPath('safari-forest-desktop.png'), animations: 'disabled' });
});

test('rustling grass opens a sliding encounter; only a correct SQL assignment registers the catch', async ({ page }, info) => {
  await seed(page); await page.setViewportSize({ width: 1440, height: 1300 }); await open(page);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('radio', { name: 'Master Ball', exact: true }).check();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.safari-encounter')).toHaveClass(/is-entering/);
  expect(await page.locator('.encounter-sprite').evaluate(el => getComputedStyle(el).animationName)).toBe('safari-slide-wild');
  await expect(page.getByRole('button', { name: /Catch Pokémon/ })).toBeVisible();
  await openSafariQuery(page);
  const id = await page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:safari')!).encounter.pokemonId as number);
  await edit(page, `SELECT id, name, type1, type2\nFROM pokedex\nWHERE id = ${id};`);
  await page.screenshot({ path: info.outputPath('safari-sql-encounter-desktop.png'), animations: 'disabled' });
  await check(page, 'SELECT id, name, type1, type2 FROM pokedex WHERE id=1025;');
  await expect(page.getByText('Not quite.', { exact: false })).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:encounters')!).length)).toBe(0);
  await check(page, 'DELETE FROM pokemon;');
  await expect(page.getByRole('alert')).toContainText('one SELECT');
  await edit(page, `SELECT id, name, type1, type2\nFROM pokedex\nWHERE id = ${id};`);
  await page.keyboard.press('ControlOrMeta+Enter');
  await expect(page.getByText('Gotcha!', { exact: false })).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.screenshot({ path: info.outputPath('safari-caught-desktop.png'), animations: 'disabled' });
  await page.getByRole('button', { name: 'View Pokédex', exact: true }).click();
  await page.getByLabel('Status', { exact: true }).selectOption('owned');
  await expect(page.locator('.encounter-card')).toHaveCount(1);
  await expect(page.locator('.encounter-sources')).toHaveText('Safari Zone');
  await expect(page.locator('.encounter-card')).toContainText('Best solve: 2 attempts');
  await page.reload();
  await page.getByRole('button', { name: /^My Pokédex/ }).click();
  await page.getByLabel('Status', { exact: true }).selectOption('owned');
  await expect(page.locator('.encounter-card')).toHaveCount(1);
  await expect(page.locator('.encounter-sources')).toHaveText('Safari Zone');
  await page.getByRole('button', { name: /^Achievements/ }).click();
  await expect(page.getByRole('article', { name: 'Pokédex explorer', exact: true }).getByRole('progressbar')).toHaveAttribute('value', '1');
});

test('Safari survives offline reload without replaying its SQL draft and catches ignore practice database edits', async ({ page, context }) => {
  await seed(page); await page.goto('/');
  await edit(page, "UPDATE pokemon SET name='Practice only' WHERE id=10; DROP VIEW pokedex;");
  await page.getByRole('button', { name: /Run query/ }).click();
  await expect(page.locator('.status-bar')).toContainText('Statement executed');
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
  const id = await encounter(page);
  await edit(page, 'DROP TABLE pokemon;');
  await expect(page.getByText('SQL available offline', { exact: true })).toBeVisible({ timeout: 25000 });
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:safari')!));
  await context.setOffline(true); await page.reload();
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await openSafariQuery(page);
  await expect(page.locator('.cm-content')).toHaveText('DROP TABLE pokemon;');
  await expect(page.locator('.safari-encounter')).not.toHaveClass(/is-entering/);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:safari')!).encounter)).toEqual(before.encounter);
  await check(page, `SELECT id, name, type1, type2 FROM pokedex WHERE id=${id};`);
  await expect(page.getByText('Gotcha!', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Keep exploring', exact: true }).click();
  await expect(page.locator('.safari-map')).toBeVisible();
  await page.getByRole('button', { name: 'Back to workspace', exact: true }).click();
  await edit(page, 'SELECT name FROM pokemon WHERE id=10;');
  await page.getByRole('button', { name: /Run query/ }).click();
  await expect(page.getByRole('cell', { name: 'Practice only', exact: true })).toBeVisible();
});

test('stopping a catch query preserves the encounter and exploration controls stay disabled while checking', async ({ page }) => {
  await seed(page); await open(page); const id = await encounter(page);
  await check(page, 'SELECT COUNT(*) FROM pokemon a CROSS JOIN pokemon b CROSS JOIN pokemon c CROSS JOIN pokemon d;');
  await expect(page.getByRole('button', { name: 'Back to workspace', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Explore', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: '■ Stop query', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Query stopped');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:safari')!).encounter.attempts)).toBe(0);
  await check(page, `SELECT id, name, type1, type2 FROM pokedex WHERE id=${id};`);
  await expect(page.getByText('Gotcha!', { exact: false })).toBeVisible();
});

test('walking and SQL catches advance all four assignments without duplicating registered species', async ({ page }, info) => {
  test.setTimeout(60000); // Four complete battle entrances plus SQL checks and a reload.
  await seed(page, createSafariSession('forest'));
  // Keep encounter rolls reproducible; all movement, grading and collection updates are real.
  await page.addInitScript(() => { Math.random = () => 0; });
  await open(page);
  const walk = async (directions: string[]) => {
    for (const direction of directions) {
      await page.keyboard.press(`Arrow${direction[0].toUpperCase()}${direction.slice(1)}`);
      await page.waitForTimeout(130); // Respect the shared keyboard/touch walking cadence.
    }
  };
  const forest = zoneById('forest');
  await walk(routePath('forest', forest.start, forest.rustle));
  const assignments = [
    {
      title: 'Field notes', name: 'Caterpie',
      sql: "SELECT id AS dex, name AS pokemon, type1 AS primary_type, type2 AS secondary_type FROM pokedex WHERE name = 'Caterpie';",
    },
    {
      title: 'Stat scan', name: 'Weedle',
      sql: "SELECT name, hp, attack, speed FROM pokemon WHERE name = 'Weedle';",
    },
    {
      title: 'Type tracker', name: 'Caterpie',
      sql: "SELECT p.name, t.name AS typing, pt.slot FROM types t JOIN pokemon_types pt ON pt.type_id = t.id JOIN pokemon p ON p.id = pt.pokemon_id WHERE p.name = 'Caterpie' ORDER BY pt.slot;",
    },
    {
      title: 'Ability survey', name: 'Weedle',
      sql: "WITH found AS (SELECT id, name FROM pokemon WHERE name = 'Weedle') SELECT f.name, a.name AS ability, pa.is_hidden FROM found f JOIN pokemon_abilities pa ON pa.pokemon_id = f.id JOIN abilities a ON a.id = pa.ability_id ORDER BY pa.is_hidden, a.name;",
    },
  ];
  for (const [index, assignment] of assignments.entries()) {
    await test.step(`Walk, attempt, and catch: ${assignment.title}`, async () => {
      if (index > 0) await walk(['right', 'left']);
      await openSafariQuery(page);
      await expect(page.getByRole('heading', { name: assignment.title, exact: true })).toBeVisible();
      await expect(page.getByRole('img', { name: `Wild ${assignment.name}`, exact: true })).toBeVisible();
      await check(page, 'SELECT 1;');
      await expect(page.getByText('Not quite.', { exact: false })).toBeVisible();
      await expect(page.locator('.safari-query-actions')).toContainText('1 checked query');
      await expect(page.locator('.safari-pass strong')).toHaveText(String(index).padStart(2, '0'));
      await check(page, assignment.sql);
      await expect(page.getByText(`Gotcha! ${assignment.name} was caught!`, { exact: true })).toBeVisible();
      await expect(page.locator('.safari-catch-summary')).toContainText('Completed in 2 queries.');
      await expect(page.locator('.safari-pass strong')).toHaveText(String(index + 1).padStart(2, '0'));
      if (index < assignments.length - 1) await page.getByRole('button', { name: 'Keep exploring', exact: true }).click();
    });
  }
  await page.reload();
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await expect(page.locator('.safari-pass strong')).toHaveText('04');
  await expect(page.getByText('Gotcha! Weedle was caught!', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Keep exploring', exact: true }).click();
  await expect(page.getByRole('progressbar', { name: 'Verdant Forest collection progress' })).toHaveAttribute('value', '2');
  await page.getByRole('button', { name: /^My Pokédex/ }).click();
  await page.getByLabel('Status', { exact: true }).selectOption('owned');
  await expect(page.locator('.encounter-card')).toHaveCount(2);
  await expect(page.locator('.encounter-card').filter({ hasText: 'Caterpie' })).toContainText('Best solve: 2 attempts');
  await expect(page.locator('.encounter-card').filter({ hasText: 'Weedle' })).toContainText('Best solve: 2 attempts');
  await page.screenshot({ path: info.outputPath('four-catches-two-species.png'), fullPage: true });
  await page.getByRole('button', { name: /^Achievements/ }).click();
  await expect(page.getByRole('article', { name: 'Pokédex explorer', exact: true }).getByRole('progressbar')).toHaveAttribute('value', '2');
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await walk(['right', 'left']);
  await openSafariQuery(page);
  await expect(page.getByRole('heading', { name: 'Field notes', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Run away', exact: true }).click();
  await expect(page.locator('.safari-pass strong')).toHaveText('04');
  await expect(page.getByRole('progressbar', { name: 'Verdant Forest collection progress' })).toHaveAttribute('value', '2');
});

test('guide examples fill the active catch draft without grading, while roaming examples open free practice', async ({ page }) => {
  await seed(page); await open(page); const id = await encounter(page);
  await page.getByRole('button', { name: 'Schema & guide', exact: true }).click();
  await page.getByRole('button', { name: 'Schema & guide', exact: true }).click();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'Schema & guide', exact: true }).click();
  const guide = page.getByRole('region', { name: 'SQL guide', exact: true });
  const joins = guide.locator('details').filter({ has: page.getByText('JOIN tables', { exact: true }) });
  await joins.locator('summary').click();
  await joins.getByRole('button', { name: 'Load example', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Safari Zone/ })).toBeVisible();
  await openSafariQuery(page);
  await expect(page.locator('.cm-content')).toContainText('JOIN pokemon_types AS pt');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:safari')!).encounter)).toMatchObject({ pokemonId: id, attempts: 0, outcome: "active", fleeAfter: null });
  await page.getByRole('button', { name: 'Run away', exact: true }).click();
  await page.getByRole('button', { name: 'Schema & guide', exact: true }).click();
  await joins.locator('summary').click();
  await joins.getByRole('button', { name: 'Load example', exact: true }).click();
  await expect(page.getByRole('button', { name: /Run query/ })).toBeVisible();
  await expect(page.locator('.cm-content')).toContainText('JOIN pokemon_types AS pt');
  await expect(page.locator('tbody tr')).toHaveCount(0);
});

test('collection recovery keeps valid discoveries and backs up the original save when one row is corrupt', async ({ page }) => {
  const entries = await entriesFor([6, 25]);
  const original = JSON.stringify([entries[0], { ...entries[1], firstFoundAt: 'invalid-date' }]);
  await page.addInitScript(original => {
    if (sessionStorage.getItem('recovery-seeded')) return;
    localStorage.setItem('pokesql:encounters', original);
    sessionStorage.setItem('recovery-seeded', 'yes');
  }, original);
  await page.goto('/'); await page.getByRole('button', { name: /^My Pokédex/ }).click();
  await expect(page.getByRole('article', { name: 'Charizard', exact: true })).toBeVisible();
  await expect(page.getByText('Valid entries were recovered', { exact: false })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('pokesql:encounters-recovery'))).toBe(original);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:encounters')!).length)).toBe(1);
  await page.reload(); await page.getByRole('button', { name: /^My Pokédex/ }).click();
  await expect(page.getByRole('article', { name: 'Charizard', exact: true })).toBeVisible();
});

test('a blocked recovery backup preserves the original save instead of overwriting it', async ({ page }) => {
  const [entry] = await entriesFor([6]);
  const original = JSON.stringify([entry, null]);
  await page.addInitScript(original => {
    localStorage.setItem('pokesql:encounters', original);
    const originalSet = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (key === 'pokesql:encounters-recovery') throw new DOMException('Quota', 'QuotaExceededError');
      originalSet.call(this, key, value);
    };
  }, original);
  await page.goto('/'); await page.getByRole('button', { name: /^My Pokédex/ }).click();
  await expect(page.getByRole('article', { name: 'Charizard', exact: true })).toBeVisible();
  await expect(page.getByText('This device could not save your Pokédex.', { exact: false })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('pokesql:encounters'))).toBe(original);
});

test.describe('Safari touch input', () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } });
  test('swipes walk in each direction; taps and menus do not walk, and cancellation or blur stops further steps', async ({ page, context }) => {
    await seed(page, createSafariSession('forest')); await open(page);
    await page.getByRole('button', { name: 'Got it', exact: true }).tap();
    const map = page.locator('.safari-map');
    const player = page.locator('.safari-player');
    await map.scrollIntoViewIfNeeded();
    const client = await context.newCDPSession(page);
    async function swipe(dx: number, dy: number, end: 'touchEnd' | 'touchCancel' | 'blur' = 'touchEnd') {
      const bounds = (await map.boundingBox())!;
      const x = bounds.x + bounds.width / 2, y = bounds.y + bounds.height / 2;
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 1, x, y }] });
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ id: 1, x: x + dx, y: y + dy }] });
      if (end === 'blur') await page.evaluate(() => window.dispatchEvent(new Event('blur')));
      await client.send('Input.dispatchTouchEvent', { type: end === 'touchCancel' ? 'touchCancel' : 'touchEnd', touchPoints: [] });
      await page.waitForTimeout(130);
    }
    for (const [dx, dy, x, y] of [[-60, 0, 9, 17], [60, 0, 10, 17], [0, -60, 10, 16], [0, 60, 10, 17]]) {
      await swipe(dx, dy);
      await expect(player).toHaveAttribute('data-x', String(x));
      await expect(player).toHaveAttribute('data-y', String(y));
    }
    // Chrome's raw touch injection suppresses the next native tap even on a
    // plain HTML page; use locator clicks for menus and touch for the swipes.
    await page.locator('.safari-area-picker > summary').click();
    await expect(page.locator('.safari-area-picker')).toHaveAttribute('open', '');
    await map.scrollIntoViewIfNeeded();
    await swipe(-60, 0);
    await page.locator('.safari-area-picker > summary').click();
    await expect(page.locator('.safari-area-picker')).not.toHaveAttribute('open');
    await map.scrollIntoViewIfNeeded();
    await swipe(5, 5);
    await expect(player).toHaveAttribute('data-x', '10');
    await swipe(-60, 0, 'touchCancel');
    await expect(player).toHaveAttribute('data-x', '9');
    await swipe(-60, 0, 'blur');
    await expect(player).toHaveAttribute('data-x', '8');
    await expect(player).toHaveAttribute('data-y', '17');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:safari')!).steps)).toBe(6);
    await client.detach();
  });
});

test('mobile Safari controls and SQL catch layout fit without nested page scrolling, including reduced motion', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seed(page);
  for (const width of [320, 390, 620]) {
    await page.setViewportSize({ width, height: 844 });
    await open(page);
    await page.locator('.safari-map').scrollIntoViewIfNeeded();
    await expect(page.locator('.safari-player')).toBeInViewport();
    await expect(page.getByRole('button', { name: /^Move (left|right|up|down)$/ })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    if (width === 320) {
      await encounter(page);
      await expect(page.locator('.safari-battle-scene')).toBeInViewport();
      expect(await page.locator('.encounter-sprite').evaluate(el => getComputedStyle(el).animationName)).toBe('none');
      await page.locator('.safari-query-actions').scrollIntoViewIfNeeded();
      await expect(page.getByRole('button', { name: /Catch Pokémon/ })).toBeInViewport();
      const nested = await page.locator('.app,.body,.main,.safari-zone,.safari-assignment').evaluateAll(elements => elements.some(el => /auto|scroll/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 1));
      expect(nested).toBe(false);
      await page.screenshot({ path: info.outputPath('safari-catch-mobile-320.png') });
      await page.getByRole('button', { name: 'Run away', exact: true }).click();
    }
    await page.screenshot({ path: info.outputPath(`safari-mobile-${width}.png`), fullPage: true });
  }
});
