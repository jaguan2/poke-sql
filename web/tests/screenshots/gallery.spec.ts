import { test, expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { entriesFor } from '../fixtures/pokemon-encounters';
import { createAdventureSession, createSafariSession } from '../../src/features/safari/model';
import { createParkSession } from '../../src/features/safari/park-model';
import { sessionZone } from '../../src/features/safari/zones';
import { openSafariQuery } from '../fixtures/safari';
import { createCollection, deposit } from '../../src/features/pc/model';
import type { Collection } from '../../src/features/pc/types';
import type { SafariSession } from '../../src/features/safari/types';

// Keep the public gallery small: one purpose per image, all eight themes, and
// two tablet views. Functional sprites/maps are not gallery screenshots.
export const GALLERY_FILES = [
  'sql-workspace.png', 'daily-mystery.png', 'schema-guide.png',
  'adventure-starters.png', 'adventure-battle.png', 'kanto-region-map.png',
  'hoenn-exploration.png', 'johto-exploration.png', 'safari-zone.png',
  'safari-encounter.png', 'safari-catch.png', 'encounter-research.png',
  'pc-boxes.png', 'trainer-id.png', 'pokedex.png', 'settings.png',
  'tablet-workspace.png', 'tablet-adventure.png',
] as const;
const output = path.resolve(process.env.POKESQL_SCREENSHOT_DIR ?? '../docs/screenshots');
const day = '2026-12-06';
const demoIds = [1, 6, 9, 25, 131, 133, 154, 181, 257, 282, 330, 448];
const park = createParkSession(17, day);
const visitor = sessionZone(park).species.find(p => p.id > 493 && p.weight > 0)!;

test.beforeAll(async () => {
  expect(GALLERY_FILES.length).toBeLessThanOrEqual(20);
  await mkdir(output, { recursive: true });
});

async function collection(solo = false): Promise<Collection> {
  const entries = await entriesFor(solo ? [1] : demoIds);
  const caughtAt = '2026-12-01T12:00:00.000Z';
  const result = deposit({ ...createCollection(), migrated: true }, entries.map(({ pokemon }, i) => ({
    id: i === 0 ? 'safari:kanto-v1:oak' : `safari:gallery-${pokemon.id}`,
    pokemon, source: 'safari', sources: ['safari'], level: i === 0 ? 5 : 20 + i * 2,
    ball: 'poke-ball', caughtAt, firstRecordedAt: caughtAt, location: i === 0 ? 'Pallet Town' : 'Demonstration save',
    attempts: 1, sql: `SELECT id,name,type1,type2 FROM pokedex WHERE id=${pokemon.id};`,
    ...(i === 0 ? { activity: { version: 1, kind: 'oak', partyIds: [] } } : {}),
  })));
  return { ...result, featuredIds: result.captures.slice(0, 6).map(c => c.id), partyIds: result.captures.slice(0, solo ? 1 : 6).map(c => c.id) };
}

async function open(page: Page, theme: string, options: { safari?: SafariSession; park?: SafariSession; fresh?: boolean; solo?: boolean; date?: string } = {}) {
  await page.clock.setFixedTime(options.date ?? `${day}T12:00:00Z`);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const owned = options.fresh ? { ...createCollection(), migrated: true } : await collection(options.solo);
  await page.addInitScript(({ theme, safari, park, fresh }) => {
    if (sessionStorage.getItem('gallery-initialized')) return;
    sessionStorage.setItem('gallery-initialized', 'yes');
    sessionStorage.setItem('pokesql:safari-controls-seen', 'yes');
    const settings: Record<string, unknown> = {
      'ball-theme': theme, trainer: 'wally', 'trainer-name': 'Alex',
      'trainer-id': { id: '14463', issuedAt: '2026-12-01T12:00:00.000Z' },
      'music-enabled': false, 'skip-introductions': true, 'skip-captures': true,
      safari, park, completed: fresh ? [] : ['first-partners', 'charizard-profile', 'fast-ghosts', 'generation-counts'],
    };
    for (const [key, value] of Object.entries(settings)) localStorage.setItem(`pokesql:${key}`, JSON.stringify(value));
  }, { theme, safari: options.safari ?? { ...createSafariSession('pallet-town'), catches: options.fresh ? 0 : demoIds.length }, park: options.park ?? park, fresh: !!options.fresh });
  await page.goto('/');
  await page.getByRole('button', { name: 'PC Boxes', exact: true }).click();
  await expect(page.locator('.pc-box').first()).toBeVisible();
  // Populate only this disposable context. No real profile or developer save is used.
  await page.evaluate(owned => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('pokesql-collection-v1', 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result, tx = db.transaction(['captures', 'metadata'], 'readwrite');
      tx.objectStore('captures').clear();
      for (const capture of owned.captures) tx.objectStore('captures').put(capture);
      const { captures: _, ...metadata } = owned;
      tx.objectStore('metadata').put(metadata, 'state');
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onabort = tx.onerror = () => { db.close(); reject(tx.error); };
    };
  }), owned);
  await page.reload();
  await expect(page.getByText('SQL available offline', { exact: true })).toBeVisible({ timeout: 30000 });
}

async function shoot(page: Page, name: typeof GALLERY_FILES[number], focus?: string) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    for (const image of document.images) image.loading = 'eager';
  });
  await expect.poll(() => page.locator('img').evaluateAll(images => images.every(image => image.complete && image.naturalWidth > 0)), { timeout: 10000 }).toBe(true);
  // Main scrolls independently of the window; capture its opening content.
  await page.locator('.main').evaluate(element => { element.scrollTop = 0; element.scrollLeft = 0; });
  await page.evaluate(() => window.scrollTo(0, 0));
  if (focus) await page.locator(focus).scrollIntoViewIfNeeded();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  for (const canvas of await page.locator('.safari-world-ground').all()) await expect(canvas).toHaveAttribute('data-ready', 'true');
  await page.screenshot({ path: path.join(output, name), animations: 'disabled', style: 'details[open]::details-content { transition:none!important; block-size:auto!important; opacity:1!important; }' });
}

async function explore(page: Page) {
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await expect(page.locator('.safari-map')).toBeVisible();
}
async function query(page: Page, text: string, action = /Run query/) {
  await page.locator('.cm-content').fill(text);
  await page.getByRole('button', { name: action }).click();
}
const teamSql = "SELECT name, sprite_url, type1, type2, hp, speed\nFROM pokedex\nWHERE name IN ('Venusaur', 'Charizard', 'Blastoise', 'Pikachu', 'Eevee', 'Dragonite')\nORDER BY id;";

test('SQL workspace', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1200 });
  await open(page, 'master-ball');
  await page.getByRole('button', { name: 'Free practice', exact: true }).click();
  await query(page, teamSql); await expect(page.locator('tbody tr')).toHaveCount(6);
  await shoot(page, 'sql-workspace.png');
});

test('daily mystery', async ({ page }) => {
  // A historical puzzle avoids publishing today's answer.
  await page.setViewportSize({ width: 1600, height: 1800 });
  await open(page, 'dive-ball', { date: '2026-01-01T12:00:00Z' });
  await page.getByRole('button', { name: 'Who’s That Pokémon?', exact: true }).click();
  for (const [i, name] of ['Pikachu', 'Ampharos', 'Jolteon'].entries()) {
    await query(page, `SELECT id,name FROM pokedex WHERE name='${name}';`);
    await expect(page.locator('.mystery-table tbody tr')).toHaveCount(i + 1);
  }
  await shoot(page, 'daily-mystery.png');
});

test('schema and guide', async ({ page }) => {
  await open(page, 'great-ball');
  await page.getByRole('button', { name: 'Schema & guide', exact: true }).click();
  await expect(page.getByRole('list', { name: 'pokedex columns', exact: true })).toBeVisible();
  await shoot(page, 'schema-guide.png');
});

test('Adventure starter choices', async ({ page }) => {
  await open(page, 'poke-ball', { fresh: true, safari: createAdventureSession() });
  await explore(page); await page.getByRole('button', { name: 'Skip tutorial', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Choose Bulbasaur' })).toBeVisible();
  await shoot(page, 'adventure-starters.png');
});

test('Adventure SQL battle', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1200 });
  const safari: SafariSession = { ...createSafariSession('route-1'), catches: 1,
    adventure: { version: 1, active: true, openingStory: 1, completed: ['oak'], starterId: 1 } };
  await open(page, 'great-ball', { solo: true, safari });
  await explore(page); await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Battle Rival', exact: true }).click();
  await page.getByRole('group', { name: 'Battle moves', exact: true }).getByRole('button', { name: /Tackle/ }).click();
  await page.getByRole('button', { name: 'Run battle SQL', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Rival · Turn 2', exact: true })).toBeVisible();
  await shoot(page, 'adventure-battle.png');
});

test('Kanto region map', async ({ page }) => {
  await open(page, 'dusk-ball'); await explore(page);
  await page.locator('.region-map > summary').click();
  await shoot(page, 'kanto-region-map.png');
});

for (const [zone, theme, file] of [
  ['sootopolis-city', 'dive-ball', 'hoenn-exploration.png'],
  ['ecruteak-city', 'luxury-ball', 'johto-exploration.png'],
] as const) test(zone, async ({ page }) => {
  await open(page, theme, { safari: createSafariSession(zone) }); await explore(page);
  await shoot(page, file);
});

test('rotating Safari Zone', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1200 });
  await open(page, 'dusk-ball');
  await page.getByRole('button', { name: 'Safari Zone', exact: true }).click();
  await page.locator('.safari-park-lodge > summary').click();
  await expect(page.getByRole('group', { name: 'Safari park map', exact: true }).getByRole('button')).toHaveCount(6);
  await shoot(page, 'safari-zone.png');
});

test('Safari SQL encounter and catch', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1200 });
  const active: SafariSession = { ...park, encounter: { id: 'gallery-visitor', pokemonId: visitor.id, level: 18, assignmentId: 'field-notes', attempts: 0, outcome: 'active', fleeAfter: null },
    draft: `SELECT id, name, type1, type2\nFROM pokedex\nWHERE id = ${visitor.id};` };
  await open(page, 'ultra-ball', { park: active });
  await page.getByRole('button', { name: 'Safari Zone', exact: true }).click();
  await openSafariQuery(page); await shoot(page, 'safari-encounter.png');
  await query(page, active.draft, /^Catch Pokémon$/);
  await expect(page.getByRole('article', { name: `${visitor.name} Pokédex entry`, exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('group', { name: 'Poké Ball colors', exact: true }).getByRole('radio', { name: 'Heal Ball', exact: true }).click();
  await page.getByRole('button', { name: 'Safari Zone', exact: true }).click();
  await page.setViewportSize({ width: 1600, height: 1500 });
  await shoot(page, 'safari-catch.png');
});

test('SQL encounter research', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1200 });
  await open(page, 'ultra-ball', { safari: createSafariSession('pewter-city') }); await explore(page);
  const research = page.getByRole('region', { name: 'Encounter research', exact: true });
  await research.locator('.cm-content').fill("SELECT pokemon_name, location, method, base_chance,\n       location_id, pokemon_id\nFROM encounter_locations\nWHERE pokemon_name = 'Pikachu' AND region = 'Kanto'\nORDER BY base_chance DESC;");
  await research.getByRole('button', { name: 'Research locations', exact: true }).click();
  await expect(research.locator('tbody tr').first()).toBeVisible();
  await shoot(page, 'encounter-research.png');
});

test('PC Boxes', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1400 });
  await open(page, 'heal-ball');
  await page.getByRole('button', { name: 'PC Boxes', exact: true }).click();
  await page.getByRole('button', { name: /^Slot \d+: Lapras/ }).click();
  await shoot(page, 'pc-boxes.png');
});

test('Trainer ID', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1200 });
  await open(page, 'great-ball'); await page.getByRole('button', { name: 'Profiles', exact: true }).click();
  await expect(page.getByRole('list', { name: 'Featured Pokémon lineup', exact: true })).toBeVisible();
  await shoot(page, 'trainer-id.png');
});

test('Pokédex', async ({ page }) => {
  await open(page, 'luxury-ball'); await page.getByRole('button', { name: 'My Pokédex', exact: true }).click();
  await expect(page.getByRole('article', { name: 'Charizard', exact: true })).toBeVisible();
  await shoot(page, 'pokedex.png');
});

test('settings and themes', async ({ page }) => {
  await open(page, 'master-ball'); await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(page.getByRole('group', { name: 'Poké Ball colors', exact: true }).getByRole('radio')).toHaveCount(8);
  await shoot(page, 'settings.png');
});

test.describe('tablet gallery', () => {
  test.use({ hasTouch: true, isMobile: true });
  test('portrait SQL workspace', async ({ page }) => {
    await page.setViewportSize({ width: 820, height: 1180 }); await open(page, 'poke-ball');
    await page.getByRole('button', { name: 'Free practice', exact: true }).click();
    await page.getByRole('button', { name: 'Hide menu', exact: true }).tap();
    await query(page, "SELECT name, sprite_url, type1, hp\nFROM pokedex\nWHERE generation_id = 1\nORDER BY hp DESC LIMIT 5;");
    await expect(page.locator('tbody tr')).toHaveCount(5);
    await shoot(page, 'tablet-workspace.png');
  });
  test('landscape Adventure', async ({ page }) => {
    const safari: SafariSession = { ...createSafariSession(), catches: 1,
      adventure: { version: 1, active: true, openingStory: 1, completed: ['oak'], starterId: 1 } };
    await page.setViewportSize({ width: 1180, height: 820 }); await open(page, 'dive-ball', { solo: true, safari });
    await explore(page); await page.getByRole('button', { name: 'Hide menu', exact: true }).tap();
    await shoot(page, 'tablet-adventure.png', '.safari-map');
  });
});
