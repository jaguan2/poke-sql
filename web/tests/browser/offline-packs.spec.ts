import { test, expect } from '@playwright/test';
import { serveOfflineSite } from '../fixtures/offline-site';
import { downloadOfflinePacks } from '../fixtures/offline-packs';

test('core installation excludes optional downloads; Settings installs a region that survives origin shutdown', async ({ page }) => {
  test.setTimeout(60000);
  const site = await serveOfflineSite();
  try {
    await page.goto(site.url);
    await expect(page.getByText('SQL available offline', { exact: true })).toBeVisible({ timeout: 30000 });
    expect(Object.keys(site.state.requests).filter(path => /music\/.*\.mp3$/.test(path) || path.startsWith('safari/worlds/'))).toEqual([]);
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    const downloads = page.getByRole('region', { name: 'Offline downloads' });
    await expect(downloads.getByRole('button', { name: 'Download Kanto', exact: true })).toBeEnabled();
    await downloads.getByRole('button', { name: 'Download Kanto', exact: true }).click();
    await expect(downloads).toContainText('Download complete.');
    await expect(downloads.getByRole('button', { name: 'Download Kanto', exact: true })).toHaveCount(0);
    await site.close();
    await page.reload();
    const image = await page.evaluate(async () => {
      const response = await fetch(new URL('safari/worlds/kanto/pallet-town.tmj', location.href));
      const value = await response.json(); return { ok: response.ok, width: value.width };
    });
    expect(image).toEqual({ ok: true, width: 24 });
    await expect(page.getByRole('button', { name: /Run query/ })).toBeEnabled();
  } finally { await site.close(); }
});

test('a failed optional pack stays incomplete while SQL and the original save stay intact', async ({ page }) => {
  const site = await serveOfflineSite();
  try {
    await page.goto(site.url);
    await expect(page.getByText('SQL available offline', { exact: true })).toBeVisible({ timeout: 30000 });
    const raw = await page.evaluate(() => localStorage.getItem('pokesql:safari'));
    site.state.failPath = 'safari/worlds/kanto/pallet-town.tmj';
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    const downloads = page.getByRole('region', { name: 'Offline downloads' });
    await downloads.getByRole('button', { name: 'Download Kanto', exact: true }).click();
    await expect(downloads).toContainText('failed verification');
    await expect(downloads.getByRole('button', { name: 'Download Kanto', exact: true })).toBeEnabled();
    expect(await page.evaluate(() => localStorage.getItem('pokesql:safari'))).toBe(raw);
    site.state.failPath = '';
    await downloadOfflinePacks(page, ['kanto']);
    await site.close(); await page.reload();
    await page.locator('.cm-content').fill('SELECT COUNT(*) AS species FROM pokemon;');
    await page.getByRole('button', { name: /Run query/ }).click();
    await expect(page.locator('tbody')).toHaveText('1025');
  } finally { await site.close(); }
});

test('a legacy complete cache retains its regional files without downloading unchanged assets again', async ({ page }) => {
  test.setTimeout(60000);
  const site = await serveOfflineSite();
  try {
    await page.goto(site.url);
    await downloadOfflinePacks(page, ['kanto']);
    await page.evaluate(async () => {
      const keys = await caches.keys(), prefix = `pokesql-offline:${new URL('./', location.href).href}:`;
      const legacy = await caches.open(`${prefix}legacy-full-tree`);
      for (const name of keys.filter(name => name.startsWith(prefix))) {
        const source = await caches.open(name);
        for (const request of await source.keys()) {
          if (request.url.endsWith('__pokesql_pack__')) continue;
          await legacy.put(request, (await source.match(request, { ignoreVary: true }))!);
        }
        await caches.delete(name);
      }
    });
    const regionalBefore = Object.entries(site.state.requests).filter(([path]) => path.startsWith('safari/worlds/kanto/')).reduce((sum, [, count]) => sum + count, 0);
    site.state.revision = 2;
    const installed = await page.evaluate(async () => {
      const registration = (await navigator.serviceWorker.getRegistration())!;
      const ready = new Promise<string>(resolve => registration.addEventListener('updatefound', () => {
        const worker = registration.installing!;
        worker.addEventListener('statechange', () => { if (['installed', 'redundant'].includes(worker.state)) resolve(worker.state); });
      }, { once: true }));
      await registration.update(); return ready;
    });
    expect(installed).toBe('installed');
    const regionalAfter = Object.entries(site.state.requests).filter(([path]) => path.startsWith('safari/worlds/kanto/')).reduce((sum, [, count]) => sum + count, 0);
    expect(regionalAfter).toBe(regionalBefore);
    expect(await page.evaluate(async () => {
      const name = (await caches.keys()).find(name => name.includes(':pack:kanto:'))!;
      const cache = await caches.open(name);
      const metadata = await (await cache.match(new URL('__pokesql_pack__', location.href)))!.json();
      return { id: metadata.id, map: !!await cache.match(new URL('safari/worlds/kanto/pallet-town.tmj', location.href), { ignoreVary: true }) };
    })).toEqual({ id: 'kanto', map: true });
  } finally { await site.close(); }
});
