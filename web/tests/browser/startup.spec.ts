import { test, expect, type Page } from '@playwright/test';
import { serveOfflineSite } from '../fixtures/offline-site';

async function submit(page: Page, sql: string) {
  await page.locator('.cm-content').fill(sql);
  await page.getByRole('button', { name: /Run query/ }).click();
}
async function firstPartners(page: Page) {
  await page.getByRole('button', { name: 'Challenges', exact: true }).click();
  await page.getByRole('button', { name: /First partners/ }).click();
  await submit(page, 'SELECT name, type1 FROM pokedex WHERE id IN (1,4,7);');
  await expect(page.getByText('✓ Correct! Challenge completed.')).toBeVisible();
}

test.describe('cold SQL startup', () => {
  // Observe runtime requests rather than the service worker's complete precache.
  test.use({ serviceWorkers: 'block' });
  test('free practice starts without game grading; a first challenge loads it on demand', async ({ page }) => {
    await page.setViewportSize({ width: 820, height: 1180 });
    const requests: string[] = [];
    const screens: string[] = [];
    page.on('request', request => {
      if (/\/isolated-query-[^/]+\.js$/.test(request.url())) requests.push(request.url());
      if (/\/(GameControllers|GameScreen|SafariZone|PCBoxes|Profiles|Settings|PersonalPokedex|PokemonMystery|TrainerBattle|assignments|bag-model)-[^/]+\.js$/.test(request.url())) screens.push(request.url());
    });
    await page.goto('/');
    await expect(page.getByRole('button', { name: /Run query/ })).toBeEnabled();
    await submit(page, "SELECT 'ready' AS result;");
    await expect(page.locator('tbody')).toHaveText('ready');
    expect(requests).toEqual([]);
    expect(screens).toEqual([]);
    await firstPartners(page);
    expect(requests.length).toBeGreaterThan(0);
    expect(screens).toEqual([]);
  });

  test('a failed optional screen keeps navigation and SQL drafts recoverable', async ({ page }) => {
    await page.route('**/assets/PCBoxes-*.js', route => route.abort());
    await page.goto('/');
    const draft = "SELECT 'keep my draft' AS result;";
    await submit(page, draft);
    await expect(page.locator('tbody')).toHaveText('keep my draft');
    await page.getByRole('button', { name: 'PC Boxes', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('This screen could not load.');
    await page.getByRole('button', { name: 'Free practice', exact: true }).click();
    await expect(page.locator('.cm-content')).toHaveText(draft);
    await page.unroute('**/assets/PCBoxes-*.js');
    await page.reload();
    await expect(page.locator('.cm-content')).toHaveText(draft);
    await page.getByRole('button', { name: 'PC Boxes', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'PC Boxes', exact: true })).toBeVisible();
  });

  test('SQLite downloads while the database response is pending, then SQL runs', async ({ page }) => {
    let wasmRequested = false;
    let release!: () => void;
    const databaseGate = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/pokemon.sqlite', async route => { await databaseGate; await route.continue(); });
    await page.route('**/sql-wasm-*.wasm', async route => {
      wasmRequested = true;
      release();
      await route.continue();
    });
    try {
      await page.goto('/');
      await expect.poll(() => wasmRequested).toBe(true);
      await expect(page.getByRole('button', { name: /Run query/ })).toBeEnabled();
      await submit(page, "SELECT 'parallel load' AS result;");
      await expect(page.locator('tbody')).toHaveText('parallel load');
    } finally { release(); }
  });

  test('an early SQLite download failure recovers on reload without executing the saved draft', async ({ page }) => {
    const draft = 'DELETE FROM pokemon;';
    await page.addInitScript(sql => {
      if (!localStorage.getItem('pokesql:drafts')) localStorage.setItem('pokesql:drafts', JSON.stringify({ sandbox: sql }));
    }, draft);
    await page.route('**/sql-wasm-*.wasm', route => route.abort());
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Could not load PokéSQL' })).toBeVisible();
    await page.unroute('**/sql-wasm-*.wasm');
    await page.getByRole('button', { name: 'Try again', exact: true }).click();
    await expect(page.locator('.cm-content')).toHaveText(draft);
    await expect(page.locator('tbody')).toHaveCount(0);
    await submit(page, 'SELECT COUNT(*) AS count FROM pokemon;');
    await expect(page.locator('tbody')).toHaveText('1025');
  });
});

test('a never-opened challenge loads and grades offline after initial caching', async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 820 });
  const site = await serveOfflineSite();
  try {
    await page.goto(site.url);
    await expect(page.getByText('SQL available offline', { exact: true })).toBeVisible({ timeout: 25000 });
    // Stop the real origin. WebKit's setOffline emulation rejects SW responses
    // too (Playwright #42775), even when no network request is needed.
    await site.close();
    await firstPartners(page);
    await page.reload();
    await page.getByRole('button', { name: 'Challenges', exact: true }).click();
    await expect(page.getByRole('button', { name: /✓. First partners/ })).toBeVisible();
  } finally { await site.close(); }
});
