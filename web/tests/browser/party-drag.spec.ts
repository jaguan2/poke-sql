import { test, expect, type Page, type Locator } from '@playwright/test';
import { entriesFor } from '../fixtures/pokemon-encounters';
import { collectionSnapshot } from '../fixtures/pc';

async function openParty(page: Page) {
  await page.addInitScript(entries => {
    if (sessionStorage.getItem('party-drag-seeded')) return;
    sessionStorage.setItem('party-drag-seeded', 'yes'); localStorage.setItem('pokesql:encounters', JSON.stringify(entries));
  }, await entriesFor([1, 4, 7, 10, 25, 133]));
  await page.goto('/'); await page.getByRole('button', { name: 'PC Boxes', exact: true }).click();
  const selected = page.getByRole('region', { name: 'Selected Pokémon', exact: true });
  for (let slot = 1; slot <= 6; slot++) {
    await page.getByRole('button', { name: new RegExp(`^Slot ${slot}:`) }).click();
    await selected.getByRole('button', { name: 'Add to party', exact: true }).click();
    await expect(selected.getByRole('button', { name: 'Remove from party', exact: true })).toBeEnabled();
  }
  const party = page.getByRole('region', { name: 'Active party', exact: true });
  await party.locator('summary').click(); await party.scrollIntoViewIfNeeded();
  return party;
}
const member = (party: Locator, id: string) => party.locator(`[data-party-id="${id}"] .pc-party-member`);
async function startDrag(page: Page, source: Locator, target: Locator) {
  await source.scrollIntoViewIfNeeded();
  const a = (await source.boundingBox())!, b = (await target.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
}

test('dragging party members shifts order, previews without saving, and persists offline', async ({ page, context }, info) => {
  await page.setViewportSize({ width: 1440, height: 1100 }); const party = await openParty(page);
  const before = await collectionSnapshot(page), [first, second, third, fourth, fifth, last] = before.partyIds;
  await startDrag(page, member(party, first), member(party, last));
  await expect(page.locator('.pc-party-drag-ghost')).toBeVisible();
  const floating = (await page.locator('.pc-party-drag-ghost').boundingBox())!, destination = (await member(party, last).boundingBox())!;
  expect(Math.abs(floating.x + floating.width / 2 - destination.x - destination.width / 2)).toBeLessThan(2);
  expect(floating.y).toBeLessThan(destination.y + destination.height / 2);
  expect(floating.y + floating.height).toBeGreaterThan(destination.y + destination.height / 2);
  await expect(party.locator('.is-drop-target')).toHaveAttribute('data-party-id', last);
  expect((await collectionSnapshot(page)).partyIds).toEqual(before.partyIds);
  await party.screenshot({ path: info.outputPath('party-drag-preview.png') });
  await page.mouse.up();
  await expect.poll(async () => (await collectionSnapshot(page)).partyIds).toEqual([second, third, fourth, fifth, last, first]);
  await expect(page.locator('.pc-party-drag-ghost')).toHaveCount(0);
  // A completed drag must not also select the dragged Pokémon in the PC.
  await expect(page.getByRole('region', { name: 'Selected Pokémon', exact: true }).getByRole('heading', { name: 'Eevee', exact: true })).toBeVisible();
  await member(party, first).dragTo(member(party, second));
  await expect.poll(async () => (await collectionSnapshot(page)).partyIds).toEqual(before.partyIds);
  const saved = await collectionSnapshot(page); expect(saved.captures).toEqual(before.captures); expect(saved.featuredIds).toEqual(before.featuredIds);
  await expect(page.getByText('SQL available offline', { exact: true })).toBeVisible({ timeout: 30000 });
  await context.setOffline(true); await page.reload(); await page.getByRole('button', { name: 'PC Boxes', exact: true }).click();
  expect((await collectionSnapshot(page)).partyIds).toEqual(before.partyIds);
});

test('Escape, blur, leaving the party and closing its panel cancel a gesture without changing saves', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1100 }); const party = await openParty(page);
  const before = await collectionSnapshot(page), [first, second] = before.partyIds;
  for (const reason of ['escape', 'blur', 'outside', 'collapse'] as const) {
    await startDrag(page, member(party, first), member(party, second)); await expect(page.locator('.pc-party-drag-ghost')).toBeVisible();
    if (reason === 'escape') await page.keyboard.press('Escape');
    if (reason === 'blur') await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    if (reason === 'outside') {
      const box = (await party.boundingBox())!; await page.mouse.move(box.x - 8, box.y + 20);
    }
    if (reason === 'collapse') { await party.locator('summary').focus(); await page.keyboard.press('Enter'); }
    await page.mouse.up(); await expect(page.locator('.pc-party-drag-ghost')).toHaveCount(0);
    expect(await collectionSnapshot(page)).toEqual(before);
    if (reason === 'collapse') await party.locator('summary').click();
  }
  // A normal click remains available after cancelled drags.
  await member(party, first).click();
  await expect(page.getByRole('region', { name: 'Selected Pokémon', exact: true }).getByRole('heading', { name: 'Bulbasaur', exact: true })).toBeVisible();
});

test.describe('touch party dragging', () => {
  test.use({ hasTouch: true, isMobile: true });
  for (const viewport of [{ width: 820, height: 1180 }, { width: 1180, height: 820 }]) {
    test(`finger dragging changes the leader and touch cancellation is safe at ${viewport.width}×${viewport.height}`, async ({ page, context }, info) => {
      await page.setViewportSize(viewport); const party = await openParty(page);
      const before = await collectionSnapshot(page), [first, second, third, ...rest] = before.partyIds;
      const source = member(party, third), target = member(party, first); await source.scrollIntoViewIfNeeded();
      const a = (await source.boundingBox())!, b = (await target.boundingBox())!, input = await context.newCDPSession(page);
      const start = { x: a.x + a.width / 2, y: a.y + a.height / 2, id: 1 }, end = { x: b.x + b.width / 2, y: b.y + b.height / 2, id: 1 };
      const move = async () => {
        await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
        for (let step = 1; step <= 8; step++) await input.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...end, x: start.x + (end.x - start.x) * step / 8, y: start.y + (end.y - start.y) * step / 8 }] });
      };
      await move(); await expect(page.locator('.pc-party-drag-ghost')).toBeVisible();
      await input.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
      await expect(page.locator('.pc-party-drag-ghost')).toHaveCount(0); expect((await collectionSnapshot(page)).partyIds).toEqual(before.partyIds);
      await move(); await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await expect.poll(async () => (await collectionSnapshot(page)).partyIds).toEqual([third, first, second, ...rest]);
      expect((await collectionSnapshot(page)).captures).toEqual(before.captures);
      await party.screenshot({ path: info.outputPath('touch-party-reordered.png') });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    });
  }
});
