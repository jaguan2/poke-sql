import { test, expect, type Page } from '@playwright/test';
import { nearSafariGrass, openSafariQuery } from '../fixtures/safari';
import { collectionSnapshot } from '../fixtures/pc';
import { createParkSession } from '../../src/features/safari/park-model';
import { createSafariSession } from '../../src/features/safari/model';
import { sessionZone } from '../../src/features/safari/zones';

const settings = (page: Page) => page.getByRole('button', { name: 'Settings', exact: true });

for (const viewport of [{ width: 1440, height: 1000 }, { width: 820, height: 1180 }, { width: 1180, height: 820 }]) {
  test(`gameplay preferences persist without executing a draft at ${viewport.width}px`, async ({ page }, info) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await page.locator('.cm-content').fill('SELECT 123456 AS untouched;');
    await settings(page).click();
    const intro = page.getByRole('switch', { name: 'Skip encounter introductions' });
    const capture = page.getByRole('switch', { name: 'Skip catch animations' });
    const music = page.getByRole('switch', { name: 'Background music' });
    await expect(intro).not.toBeChecked(); await expect(capture).not.toBeChecked(); await expect(music).toBeChecked();
    await intro.check(); await capture.check(); await music.uncheck();
    await page.screenshot({ path: info.outputPath('gameplay-settings.png'), fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    await page.reload(); await settings(page).click();
    await expect(intro).toBeChecked(); await expect(capture).toBeChecked(); await expect(music).not.toBeChecked();
    await page.getByRole('button', { name: 'Done', exact: true }).click();
    await expect(page.locator('.cm-content')).toHaveText('SELECT 123456 AS untouched;');
    await expect(page.getByRole('cell', { name: '123456', exact: true })).toHaveCount(0);
    expect((await collectionSnapshot(page)).captures).toHaveLength(0);
  });
}

async function seedField(page: Page, skips = false) {
  await page.addInitScript(({ session, skips }) => {
    if (sessionStorage.getItem('gameplay-seeded')) return;
    sessionStorage.setItem('gameplay-seeded', 'yes');
    sessionStorage.setItem('pokesql:safari-controls-seen', 'yes');
    localStorage.setItem('pokesql:safari', JSON.stringify(session));
    localStorage.setItem('pokesql:skip-introductions', JSON.stringify(skips));
    localStorage.setItem('pokesql:skip-captures', JSON.stringify(skips));
    Math.random = () => 0;
  }, { session: nearSafariGrass(), skips });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/'); await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await expect(page.locator('.safari-map')).toBeVisible();
  await page.clock.install({ time: new Date('2026-12-04T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-04T12:00:01Z'));
  await page.locator('.safari-map').focus(); await page.keyboard.press('ArrowLeft');
}

test('Skip introduction is a one-time game command and never makes a catch', async ({ page }) => {
  await seedField(page);
  const skip = page.getByRole('region', { name: 'Game window', exact: true }).getByRole('button', { name: 'Skip introduction' });
  await expect(skip).toBeVisible();
  await skip.click();
  await expect(page.getByRole('group', { name: 'Encounter commands', exact: true })).toBeVisible();
  await expect(skip).toHaveCount(0);
  await page.clock.runFor(2000); // Old intro timers cannot advance a skipped encounter.
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:safari')!).encounter.attempts)).toBe(0);
  expect((await collectionSnapshot(page)).captures).toHaveLength(0);
  await settings(page).click();
  await expect(page.getByRole('switch', { name: 'Skip encounter introductions' })).not.toBeChecked();
});

test('saved skips remove waits but wrong SQL still cannot catch a Pokémon', async ({ page }) => {
  await seedField(page, true);
  await page.clock.runFor(10);
  await expect(page.getByRole('group', { name: 'Encounter commands', exact: true })).toBeVisible();
  await expect(page.locator('.encounter-sprite')).toHaveCSS('animation-name', 'none');
  await openSafariQuery(page);
  await page.locator('.cm-content').fill('SELECT 1;');
  await page.getByRole('button', { name: 'Catch Pokémon', exact: true }).click();
  await expect(page.getByText('Not quite.', { exact: false })).toBeVisible();
  expect((await collectionSnapshot(page)).captures).toHaveLength(0);
  await page.locator('.cm-content').fill("SELECT * FROM pokedex WHERE name='Caterpie';");
  await page.getByRole('button', { name: 'Catch Pokémon', exact: true }).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:safari')!).encounter.outcome)).toBe('caught');
  await page.clock.runFor(10);
  await expect(page.getByRole('article', { name: 'Caterpie Pokédex entry', exact: true })).toBeVisible();
  await expect(page.locator('.encounter-catch-ball')).toHaveCSS('animation-name', 'none');
  expect((await collectionSnapshot(page)).captures).toHaveLength(1);
  await page.reload(); await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await expect(page.locator('.safari-battle-scene')).toHaveClass(/is-caught/);
  expect((await collectionSnapshot(page)).captures).toHaveLength(1);
});

test('saved catch skip also settles Mystery after SQL verification', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('pokesql:skip-captures', 'true');
    localStorage.setItem('pokesql:mystery-round', JSON.stringify({ id: 'skip-mystery', targetId: 321, guessCount: 0, attempts: [] }));
  });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/'); await page.getByRole('button', { name: 'Who’s That Pokémon?', exact: true }).click();
  await page.getByRole('button', { name: 'Random practice', exact: true }).click();
  await page.clock.install({ time: new Date('2026-12-04T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-04T12:00:01Z'));
  await page.locator('.cm-content').fill('SELECT id FROM pokedex WHERE id=321;');
  await page.getByRole('button', { name: /Run query/ }).click();
  await expect.poll(async () => (await collectionSnapshot(page)).captures.length).toBe(1);
  await page.clock.runFor(10);
  await expect(page.getByRole('group', { name: 'Mystery Pokémon encounter', exact: true })).toHaveClass(/is-caught/);
  await expect(page.locator('.encounter-catch-ball')).toHaveCSS('animation-name', 'none');
});

test('saved skips apply to Oak introductions and the separate Safari park controller', async ({ page }) => {
  const park = createParkSession(17), visitor = sessionZone(park).species.find(p => p.weight > 0)!;
  await page.addInitScript(({ park, visitor, adventure }) => {
    localStorage.setItem('pokesql:safari', JSON.stringify(adventure));
    localStorage.setItem('pokesql:park', JSON.stringify({ ...park, encounter: { id: 'skip-park', pokemonId: visitor.id, assignmentId: 'field-notes', attempts: 0, outcome: 'active', fleeAfter: null } }));
    localStorage.setItem('pokesql:skip-introductions', 'true'); localStorage.setItem('pokesql:skip-captures', 'true');
  }, { park, visitor, adventure: createSafariSession() });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/'); await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await page.getByRole('button', { name: 'Visit Professor Oak', exact: true }).click();
  await page.clock.install({ time: new Date('2026-12-04T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-04T12:00:01Z'));
  await page.getByRole('button', { name: /^Choose Bulbasaur/ }).click(); await page.clock.runFor(10);
  await openSafariQuery(page);
  await page.locator('.cm-content').fill('SELECT id,name,type1 FROM pokedex WHERE id=1;');
  await page.getByRole('button', { name: 'Catch Pokémon', exact: true }).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:safari')!).encounter.outcome)).toBe('caught');
  await page.clock.runFor(10); await page.getByRole('button', { name: 'Keep exploring', exact: true }).click();
  await page.getByRole('button', { name: 'Safari Zone', exact: true }).click(); await openSafariQuery(page);
  await page.locator('.cm-content').fill(`SELECT id,name,type1,type2 FROM pokedex WHERE id=${visitor.id};`);
  await page.getByRole('button', { name: 'Catch Pokémon', exact: true }).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:park')!).encounter.outcome)).toBe('caught');
  await page.clock.runFor(10); await expect(page.locator('.safari-battle-scene')).toHaveClass(/is-caught/);
  expect((await collectionSnapshot(page)).captures).toHaveLength(2);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:safari')!).catches)).toBe(1);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pokesql:park')!).catches)).toBe(1);
});

test('master music switch stops live playback, persists across areas and never autoplays on re-enable', async ({ page }) => {
  await page.goto('/');
  const audio = page.getByLabel('Music playback');
  await page.getByLabel('Music track').selectOption('kanto-route-1');
  await audio.click({ position: { x: 20, y: 18 } });
  await expect.poll(() => audio.evaluate((a: HTMLAudioElement) => !a.paused && a.currentTime > 0)).toBe(true);
  await audio.evaluate((a: HTMLAudioElement) => { a.volume = .12; });
  await settings(page).click(); await page.getByRole('switch', { name: 'Background music' }).uncheck();
  await expect(audio).toBeHidden();
  expect(await audio.evaluate((a: HTMLAudioElement) => a.paused && !a.hasAttribute('src') && !a.controls)).toBe(true);
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
  expect(await audio.evaluate((a: HTMLAudioElement) => a.paused && !a.hasAttribute('src'))).toBe(true);
  await page.reload(); await settings(page).click();
  await expect(page.getByRole('switch', { name: 'Background music' })).not.toBeChecked();
  await expect(page.getByLabel('Music track')).toBeDisabled();
  await page.getByRole('switch', { name: 'Background music' }).check();
  await expect(audio).toBeVisible();
  expect(await audio.evaluate((a: HTMLAudioElement) => ({ paused: a.paused, volume: a.volume }))).toEqual({ paused: true, volume: .12 });
  await expect(page.getByLabel('Music track')).toHaveValue('kanto-route-1');
});

test('invalid saved flags use defaults and blocked storage still applies session preferences', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('pokesql:skip-introductions', '"true"');
    localStorage.setItem('pokesql:skip-captures', '1');
    localStorage.setItem('pokesql:music-enabled', 'null');
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (['pokesql:skip-introductions', 'pokesql:skip-captures', 'pokesql:music-enabled'].includes(key)) throw new Error('Storage unavailable');
      original.call(this, key, value);
    };
  });
  await page.goto('/'); await settings(page).click();
  await expect(page.getByRole('switch', { name: 'Skip encounter introductions' })).not.toBeChecked();
  await expect(page.getByRole('switch', { name: 'Skip catch animations' })).not.toBeChecked();
  await expect(page.getByRole('switch', { name: 'Background music' })).toBeChecked();
  await page.getByRole('switch', { name: 'Skip encounter introductions' }).check();
  await page.getByRole('switch', { name: 'Skip catch animations' }).check();
  await page.getByRole('switch', { name: 'Background music' }).uncheck();
  await expect(page.locator('html')).toHaveAttribute('data-skip-introductions', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-skip-captures', 'true');
  await expect(page.getByLabel('Music playback')).toBeHidden();
  await expect(page.getByRole('status').filter({ hasText: /could not save/ })).toBeVisible();
});

test('master scales music and Bag effects independently without overwriting their levels', async ({ page }, info) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function() {
      if (this.src.endsWith('/sounds/bag-open.wav')) {
        document.body.dataset.bagVolume = String(this.volume);
      }
      return play.call(this);
    };
  });
  await page.goto('/');
  const slider = (name: string) => page.getByRole('slider', { name, exact: true });
  const audio = page.locator('audio');
  const loudness = () => audio.evaluate(player => player.volume);
  const bag = page.getByRole('button', { name: 'Bag', exact: true });
  await settings(page).click();
  const effects = page.getByRole('switch', { name: 'Sound effects' });
  await expect(effects).not.toBeChecked();
  await effects.check();
  await slider('Master volume').fill('50');
  await slider('Music volume').fill('40');
  await slider('Effects volume').fill('60');
  await expect.poll(loudness).toBeCloseTo(.2);
  await page.screenshot({ path: info.outputPath('audio-settings.png') });
  await bag.click();
  await expect(page.locator('body')).toHaveAttribute('data-bag-volume', '0.3');
  await settings(page).click();
  await slider('Master volume').press('Home');
  await expect.poll(loudness).toBe(0);
  await page.reload();
  await expect.poll(loudness).toBe(0);
  await bag.click();
  await expect(page.getByRole('button', { name: 'Close Bag' })).toBeVisible();
  expect(await page.locator('body').getAttribute('data-bag-volume')).toBeNull();
  await settings(page).click();
  await expect(slider('Music volume')).toHaveValue('40');
  await expect(slider('Effects volume')).toHaveValue('60');
  await expect(effects).toBeChecked();
  await slider('Master volume').fill('50');
  await expect.poll(loudness).toBeCloseTo(.2);
  await audio.evaluate(a => { a.volume = .15; });
  await expect(slider('Music volume')).toHaveValue('30');
  await slider('Master volume').press('End');
  await expect.poll(loudness).toBeCloseTo(.3);
});
