import { test, expect, type Page } from '@playwright/test';
import { serveOfflineSite as serve } from "../fixtures/offline-site";

const available = (page: Page) => page.getByText('SQL available offline', { exact: true });
async function update(page: Page) {
  return page.evaluate(async () => {
    const registration = (await navigator.serviceWorker.getRegistration())!;
    return new Promise<string>((resolve, reject) => {
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing!;
        const changed = () => {
          if (worker.state === 'installed' || worker.state === 'redundant') { worker.removeEventListener('statechange', changed); resolve(worker.state); }
        };
        worker.addEventListener('statechange', changed); changed();
      }, { once: true });
      registration.update().catch(reject);
    });
  });
}

test('failed offline installation cleans partial files and succeeds after retry', async ({ page, context }) => {
  test.setTimeout(90000);
  const server = await serve(); server.state.failSprite = true;
  try {
    await page.goto(server.url);
    await expect(page.getByRole('button', { name: /Run query/ })).toBeVisible();
    await expect(page.getByText('Offline download failed — reload to retry')).toBeVisible({ timeout: 25000 });
    expect(await page.evaluate(() => caches.keys())).toEqual([]);
    server.state.failSprite = false;
    await page.reload();
    await expect(available(page)).toBeVisible({ timeout: 30000 });
    expect(await page.evaluate(() => navigator.serviceWorker.controller?.state)).toBe('activated');
    await context.setOffline(true); await page.reload();
    await page.locator('.cm-content').fill('SELECT name, sprite_url FROM pokedex WHERE id = 1;');
    await page.getByRole('button', { name: /Run query/ }).click();
    await expect(page.locator('tbody tr').first().getByRole('cell', { name: 'Bulbasaur', exact: true })).toBeVisible();
    await expect.poll(() => page.locator('img.sprite').first().evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth === 96)).toBe(true);
  } finally { await server.close(); }
});

test('a completed install is not advertised offline until the page is controlled', async ({ page, context }) => {
  test.setTimeout(60000);
  const server = await serve(); server.state.claim = false;
  try {
    await page.goto(server.url);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    expect(await page.evaluate(() => navigator.serviceWorker.controller)).toBeNull();
    await expect(available(page)).toHaveCount(0);
    await expect(page.getByText('Reload to enable offline access', { exact: true })).toBeVisible();
    await page.evaluate(async () => (await navigator.serviceWorker.ready).active!.postMessage('claim-test'));
    await expect(available(page)).toBeVisible();
    expect(await page.evaluate(() => navigator.serviceWorker.controller?.state)).toBe('activated');
    await context.setOffline(true); await page.reload();
    await expect(page.getByRole('button', { name: /Run query/ })).toBeVisible();
    await expect(available(page)).toBeVisible();
  } finally { await server.close(); }
});

test('failed and waiting updates preserve the old usable cache and unrelated caches', async ({ page, context }, info) => {
  test.setTimeout(120000);
  const server = await serve();
  try {
    await page.goto(server.url); await expect(available(page)).toBeVisible({ timeout: 30000 });
    const databaseRequests = server.state.requests['pokemon.sqlite'];
    await page.evaluate(() => caches.open('another-app-cache'));
    server.state.revision = 2; server.state.failSprite = true;
    expect(await update(page)).toBe('redundant');
    await expect(available(page)).toBeVisible();
    let keys = await page.evaluate(() => caches.keys());
    expect(keys.some(k => k.endsWith('offline-test-1'))).toBe(true);
    expect(keys.some(k => k.endsWith('offline-test-2'))).toBe(false);
    expect(keys).toContain('another-app-cache');
    server.state.revision = 3; server.state.failSprite = false;
    expect(await update(page)).toBe('installed');
    await expect(page.getByText('Update ready — reopen all PokéSQL tabs', { exact: true })).toBeVisible();
    keys = await page.evaluate(() => caches.keys());
    expect(keys.some(k => k.endsWith('offline-test-1'))).toBe(true);
    expect(keys.some(k => k.endsWith('offline-test-3'))).toBe(true);
    expect(server.state.requests['pokemon.sqlite']).toBe(databaseRequests);
    const beforeReload = await page.evaluate(async () => {
      const registration = (await navigator.serviceWorker.getRegistration())!;
      return { controller: navigator.serviceWorker.controller?.state, active: registration.active?.state, waiting: registration.waiting?.state,
        caches: await Promise.all((await caches.keys()).map(async key => {
          const cache = await caches.open(key), url = new URL('index.html', location.href).href;
          return { key, index: !!await cache.match(url), ignoreVary: !!await cache.match(url, { ignoreVary: true }), entries: (await cache.keys()).length };
        })) };
    });
    expect(beforeReload.caches.find(cache => cache.key.endsWith('offline-test-1'))?.index).toBe(true);
    await info.attach('offline-update-before-reload.json', { contentType: 'application/json', body: JSON.stringify(beforeReload, null, 2) });
    await context.setOffline(true); await page.reload();
    await expect(page.getByRole('button', { name: /Run query/ })).toBeVisible();
    await page.locator('.cm-content').fill('SELECT COUNT(*) AS species FROM pokemon;');
    await page.getByRole('button', { name: /Run query/ }).click();
    await expect(page.locator('tbody tr').first().getByRole('cell', { name: '1025', exact: true })).toBeVisible();
    expect(await page.evaluate(() => caches.keys())).toContain('another-app-cache');
  } finally { await server.close(); }
});
