import { test, expect } from '@playwright/test';
import path from 'node:path';
import { createSafariSession } from '../../src/features/safari/model';
import { DIRECTION_STEP, regionPortals } from '../../src/features/safari/regions';
import { isWalkable, zoneById } from '../../src/features/safari/zones';

for (const width of [1600, 820]) for (const [region, id] of [['kanto','route-1'],['hoenn','route-103'],['johto','route-29']] as const) {
  test(`${region} exit directory and native crossing work offline at ${width}`, async ({ page, context }, info) => {
    await page.setViewportSize({ width, height: width === 820 ? 1180 : 1100 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const zone = zoneById(id);
    const portal = regionPortals(id)[0];
    const approach = Object.entries(DIRECTION_STEP).map(([direction, delta]) => ({ direction, position: { x: portal.x - delta.x, y: portal.y - delta.y } })).find(({ position }) => isWalkable(zone, position))!;
    const session = { ...createSafariSession(id), position: approach.position, bag: { repelSteps: 250, charmEnabled: false } };
    await page.addInitScript(session => {
      if (!localStorage.getItem('pokesql:safari')) localStorage.setItem('pokesql:safari', JSON.stringify(session));
    }, session);
    await page.goto('/'); await page.getByText('Available offline', { exact: true }).waitFor();
    await context.setOffline(true);
    await page.getByRole('button', { name: 'Explore', exact: true }).click();
    await page.getByRole('button', { name: 'Got it', exact: true }).click();
    const overview = page.locator('.safari-route-overview');
    await overview.locator('summary').click();
    const directory = page.getByRole('list', { name: 'Route exits', exact: true });
    await expect(directory).toBeVisible();
    for (const target of new Set(regionPortals(id).map(portal => portal.to))) await expect(directory).toContainText(zoneById(target).name);
    await expect(overview.locator('.safari-mini-exit')).toHaveCount(await directory.locator('li').count());
    await overview.screenshot({ path: info.outputPath('numbered-route-exits.png'), animations: 'disabled' });
    if (width === 1600) await overview.screenshot({ path: path.resolve(`../docs/screenshots/${region}-route-exits.png`), animations: 'disabled' });
    await overview.locator('summary').click();
    await page.getByRole('group', { name: `${zone.name} exploration map`, exact: true }).focus();
    await page.keyboard.press(`Arrow${approach.direction[0].toUpperCase()}${approach.direction.slice(1)}`);
    await expect(page.getByRole('group', { name: `${zoneById(portal.to).name} exploration map`, exact: true })).toBeVisible();
    await page.reload(); await page.getByRole('button', { name: 'Explore', exact: true }).click();
    await expect(page.getByRole('group', { name: `${zoneById(portal.to).name} exploration map`, exact: true })).toBeVisible();
  });
}
