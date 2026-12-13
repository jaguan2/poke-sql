import { expect, test, type Page } from '@playwright/test';

async function run(page: Page, sql: string) {
  await page.locator('.cm-content').fill(sql);
  await page.getByRole('button', { name: /Run query/ }).click();
  await expect(page.getByRole('searchbox', { name: 'Filter result rows' })).toBeVisible();
}

test('filter searches every page, preserves SQL order and duplicates, and never reruns the script', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  const script = "CREATE TABLE runs(n); INSERT INTO runs VALUES(1); SELECT id, name FROM pokemon ORDER BY id; SELECT NULL AS v UNION ALL SELECT x'01' UNION ALL SELECT NULL;";
  await run(page, script);
  const rows = page.locator('.table-scroll tbody tr');
  const filter = page.getByRole('searchbox', { name: 'Filter result rows' });
  await page.getByRole('button', { name: 'Next rows' }).click();
  await expect(rows.first()).toContainText('Oshawott');
  await filter.fill('BuLbAsAuR');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('Bulbasaur');
  await filter.fill('1025');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('1025');
  await filter.fill('no such species');
  await expect(page.getByText('No matching rows', { exact: true })).toBeVisible();
  await expect(rows).toHaveCount(0);
  await filter.press('Escape');
  await expect(filter).toHaveValue('');
  await expect(rows.first()).toContainText('Bulbasaur');
  await filter.fill('pikachu');
  await page.getByRole('button', { name: 'Next result' }).click();
  await expect(filter).toHaveValue('');
  await filter.fill('null');
  await expect(rows).toHaveText(['NULL', 'NULL']);
  await filter.fill('blob');
  await expect(rows).toHaveText(['<blob>']);
  await expect(page.locator('.cm-content')).toHaveText(script);
  await page.screenshot({ path: info.outputPath('filter-desktop.png') });
  await page.locator('.cm-content').fill('SELECT COUNT(*) AS total FROM runs;');
  await page.getByRole('button', { name: /Run query/ }).click();
  await expect(rows).toHaveText(['1']);
  await expect(filter).toHaveCount(0);
});

test.describe('tablet results', () => {
  test.use({ viewport: { width: 820, height: 1180 }, hasTouch: true });
  test('capped results paginate matching rows and reset on clear and replacement', async ({ page }, info) => {
    await page.goto('/');
    await run(page, "SELECT a.id, CASE WHEN a.id % 2 = 0 THEN 'even' ELSE 'odd' END AS parity FROM pokemon a CROSS JOIN pokemon b;");
    const filter = page.getByRole('searchbox', { name: 'Filter result rows' });
    await filter.fill('odd');
    await expect(page.getByText(/Fetched rows only/)).toBeVisible();
    await page.getByRole('button', { name: 'Next rows' }).tap();
    await expect(page.getByRole('status').filter({ hasText: 'Rows 501' })).toBeVisible();
    await expect(page.locator('.table-scroll tbody tr').first()).toContainText('odd');
    const clear = page.getByRole('button', { name: 'Clear filter' });
    await page.screenshot({ path: info.outputPath('filter-tablet.png') });
    await clear.tap();
    await expect(filter).toBeFocused();
    await expect(page.getByRole('status').filter({ hasText: 'Rows 1–500' })).toBeVisible();
    await filter.fill('odd');
    await run(page, 'SELECT name FROM pokemon ORDER BY id LIMIT 2;');
    await expect(filter).toHaveValue('');
    await expect(page.locator('.table-scroll tbody tr')).toHaveText(['Bulbasaur', 'Ivysaur']);
  });
});
