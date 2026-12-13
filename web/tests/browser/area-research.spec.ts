import { test, expect } from '@playwright/test';
import { createSafariSession } from '../../src/features/safari/model';

for (const width of [1440, 820]) {
  test(`area research previews, pins and restores manual work at ${width}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 1100 });
    await page.addInitScript(session => {
      if (!localStorage.getItem('pokesql:safari')) localStorage.setItem('pokesql:safari', JSON.stringify(session));
      sessionStorage.setItem('pokesql:safari-controls-seen', 'yes');
    }, createSafariSession());
    await page.goto('/');
    const explore = page.getByRole('button', { name: 'Explore', exact: true });
    await explore.click();
    const panel = page.getByRole('region', { name: 'Encounter research' });
    const editor = panel.locator('.cm-content');
    const draft = 'SELECT 77 AS my_notes;';
    await editor.fill(draft);
    await panel.getByRole('button', { name: 'Query here · Pallet Town' }).click();
    await expect(editor).toContainText('pallet-town');
    await expect(panel.locator('table')).toHaveCount(0);
    await page.locator('.region-map > summary').click();
    await page.getByLabel('Area', { exact: true }).selectOption('viridian-forest');
    await page.getByRole('button', { name: 'Research Viridian Forest with SQL' }).click();
    await expect(editor).toContainText('viridian-forest');
    await panel.getByRole('button', { name: 'Research locations' }).click();
    await expect(panel.getByRole('columnheader', { name: 'chance_pct' })).toBeVisible();
    await panel.getByRole('button', { name: 'Pin Pikachu · Viridian Forest' }).click();
    await expect(panel.getByRole('button', { name: 'Tracking Pikachu · Viridian Forest' })).toHaveAttribute('aria-pressed', 'true');
    await panel.screenshot({ path: info.outputPath('area-research.png') });
    await panel.getByRole('button', { name: 'Back to my draft' }).click();
    await expect(editor).toHaveText(draft);
    await panel.getByRole('button', { name: 'Query here · Pallet Town' }).click();
    await page.reload();
    await explore.click();
    await expect(editor).toHaveText(draft);
    await expect(panel.locator('table')).toHaveCount(0);
    await expect(page.locator('.safari-tracked-target')).toContainText('Pikachu');
    await editor.fill('SELECT pokemon_name, location_id, pokemon_id FROM encounter_locations WHERE region = \'Kanto\';');
    await panel.getByRole('button', { name: 'Research locations' }).click();
    const filter = panel.getByRole('searchbox', { name: 'Filter map pins' });
    await filter.fill('no such place');
    await expect(panel.getByText(/No matching pins/)).toBeVisible();
    await filter.fill('Pikachu');
    await expect(panel.getByRole('button', { name: 'Tracking Pikachu · Viridian Forest' })).toBeVisible();
    await expect(panel.getByRole('group', { name: 'Map pins' })).not.toContainText('Caterpie');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
