import { test, expect } from '@playwright/test';
test.use({ serviceWorkers: 'block' });

for (const key of ['safari', 'park']) {
  test(`${key}: unsupported save survives workspace entry, reload and explicit backed-up replacement`, async ({ page }) => {
    const raw = JSON.stringify({ version: 99, marker: `original-${key}`, draft: 'SELECT future_progress;' });
    await page.addInitScript(({ key, raw }) => {
      if (!localStorage.getItem('test-seeded')) {
        localStorage.setItem(`pokesql:${key}`, raw);
        localStorage.setItem('test-seeded', '1');
      }
    }, { key, raw });
    await page.goto('/');
    await expect(page.getByRole('button', { name: /Run query/ })).toBeEnabled();
    expect(await page.evaluate(key => localStorage.getItem(`pokesql:${key}`), key)).toBe(raw);
    await page.reload();
    await expect(page.getByRole('button', { name: /Run query/ })).toBeEnabled();
    expect(await page.evaluate(key => localStorage.getItem(`pokesql:${key}`), key)).toBe(raw);
    await page.getByRole('button', { name: key === 'park' ? 'Safari Zone' : 'Explore', exact: true }).click();
    const recovery = page.getByRole('region', { name: key === 'park' ? 'Safari Zone recovery' : 'Adventure recovery' });
    await expect(recovery).toContainText('made by a newer version');
    const downloadPromise = page.waitForEvent('download');
    await recovery.getByRole('button', { name: 'Download original save' }).click();
    const download = await downloadPromise;
    const stream = await download.createReadStream();
    const chunks = []; for await (const chunk of stream!) chunks.push(chunk);
    expect(Buffer.concat(chunks).toString()).toBe(raw);
    await recovery.getByRole('button', { name: 'Back up and start new expedition' }).click();
    await expect(recovery).toHaveCount(0);
    const saved = await page.evaluate(key => ({ current: JSON.parse(localStorage.getItem(`pokesql:${key}`)!),
      backups: Object.keys(localStorage).filter(k => k.startsWith(`pokesql:recovery:${key}:`)).map(k => localStorage.getItem(k)) }), key);
    expect(saved.current.version).toBe(3);
    expect(saved.backups).toEqual([raw]);
  });
}

test('a failed recovery backup preserves malformed data and blocks expedition autosave', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('pokesql:safari', '{unfinished-save');
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (key.startsWith('pokesql:recovery:')) throw new DOMException('Full', 'QuotaExceededError');
      return write.call(this, key, value);
    };
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await page.getByRole('button', { name: 'Back up and start new expedition' }).click();
  await expect(page.getByRole('alert')).toContainText('could not be replaced safely');
  expect(await page.evaluate(() => localStorage.getItem('pokesql:safari'))).toBe('{unfinished-save');
});
