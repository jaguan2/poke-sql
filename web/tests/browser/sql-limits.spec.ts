import { test, expect } from '@playwright/test';

test('the worker accepts the SQL length boundary and recovers after rejecting an oversized script', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  const run = page.getByRole('button', { name: /Run query/ });
  await expect(run).toBeEnabled();
  const query = "SELECT 'accepted' AS result;".padEnd(100_000, ' ');
  await page.locator('.cm-content').fill(query);
  await run.click();
  await expect(page.locator('tbody')).toHaveText('accepted');
  await page.locator('.cm-content').fill(`${query} `);
  await run.click();
  await expect(page.getByRole('alert')).toContainText('Keep SQL scripts below 100,000 characters.');
  await page.locator('.cm-content').fill("SELECT 'recovered' AS result;");
  await run.click();
  await expect(page.locator('tbody')).toHaveText('recovered');
});

test('memory limits reject large results and restore checkpoints without replaying a stopped script', async ({ page }) => {
  await page.goto('/');
  const run = page.getByRole('button', { name: /Run query/ });
  await expect(run).toBeEnabled();
  const execute = async (sql: string) => { await page.locator('.cm-content').fill(sql); await run.click(); };
  await execute('CREATE TABLE memory_probe(value INTEGER); INSERT INTO memory_probe VALUES(1); SELECT value FROM memory_probe;');
  await expect(page.locator('tbody')).toHaveText('1');
  await execute('SELECT zeroblob(8388608);');
  await expect(page.getByRole('alert')).toContainText('A result cell exceeds 1 MiB');
  await execute('BEGIN; INSERT INTO memory_probe VALUES(2); SELECT zeroblob(70000000);');
  await expect(page.getByRole('alert')).toContainText('SQL memory limit');
  await execute('SELECT value FROM memory_probe;');
  await expect(page.locator('tbody')).toHaveText('1');
  await execute('PRAGMA hard_heap_limit = 1;');
  await expect(page.getByRole('alert')).toContainText('SQL memory limit');
  await execute('SELECT value FROM memory_probe;');
  await expect(page.locator('tbody')).toHaveText('1');
});
