import { expect, test } from '@playwright/test';

import { generateKeyPairSync, sign } from "node:crypto";

const url = "https://raw.githubusercontent.com/jaguan2/poke-sql/gifts/catalog.json";
test.beforeEach(async ({ page }) => { await page.route(url, route => route.abort()); });

for (const width of [1440, 820, 1180]) {
  test(`gift claim and trainer title persist at ${width}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: width === 1180 ? 820 : 1100 });
    await page.goto('/');
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const box = button('Gift Box');
    await expect(box.locator('.nav-count')).toHaveText('1');
    await box.click();
    await page.screenshot({ path: info.outputPath('gift.png') });
    await button('Claim gift').click();
    await expect(box.locator('.nav-count')).toHaveCount(0);
    await button('Use title').click();
    await button('View Trainer ID').click();
    const card = page.getByRole('article', { name: 'Your trainer card' });
    await expect(card).toContainText('Field Researcher');
    await card.screenshot({ path: info.outputPath('title.png') });
    await page.reload();
    await box.click();
    await expect(button('Claim gift')).toHaveCount(0);
    await button('Remove title').click();
    await button('Trainer ID').click();
    await expect(card).toBeVisible();
    await expect(card).not.toContainText('Field Researcher');
    await box.click();
    await expect(button('Use title')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test('a blocked claim remains available for retry', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Gift Box' }).click();
  await page.evaluate(() => {
    const save = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (key.startsWith('pokesql:gift:')) {
        Storage.prototype.setItem = save;
        throw new Error('full');
      }
      save.call(this, key, value);
    };
  });
  const claim = page.getByRole('button', { name: 'Claim gift' });
  await claim.click();
  await expect(page.getByRole('alert')).toContainText('Could not save');
  await claim.click();
  await expect(page.getByRole('button', { name: 'Use title' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});
test('signed shiny and candy delivery survives tampering, offline use and reload', async ({ page }, info) => {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const pin = publicKey.export({ type: "spki", format: "der" }).toString("base64");
  // Only swap the pinned key. The production Web Crypto signature check still runs.
  await page.addInitScript(key => {
    const original = SubtleCrypto.prototype.importKey;
    SubtleCrypto.prototype.importKey = function(...args: Parameters<typeof original>) {
      if (String(args[0]) === "spki") args[1] = Uint8Array.from(atob(key), c => c.charCodeAt(0));
      return Reflect.apply(original, this, args);
    };
  }, pin);
  const gift = { id: "test-1", title: "Electric surprise", message: "Welcome", starts: "", ends: "",
    pokemon: { profile: { id: 25, name: "Pikachu", type1: "electric", type2: null, generationId: 1, heightM: 0.4, weightKg: 6 }, level: 10, shiny: true },
    items: { rare: 1, small: 2 } };
  const payload = JSON.stringify({ revision: 2, gifts: [gift] });
  const signature = sign(null, Buffer.from(payload), privateKey).toString("base64");
  let data = payload;
  await page.route(url, route => route.fulfill({ json: { payload: data, signature }, headers: { "access-control-allow-origin": "*" } }));
  const button = (name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
  await page.goto("/");
  await button("Gift Box").click();
  await expect(page.getByText(/Shiny Pikachu/)).toBeVisible();
  await page.screenshot({ path: info.outputPath("delivery.png") });
  data = payload.replace("Electric surprise", "Fake");
  await button("Check for gifts").click();
  await expect(page.getByText(/Showing saved gifts/)).toBeVisible();
  await expect(button("Claim Fake")).toHaveCount(0);
  await page.route(url, route => route.abort());
  await page.reload();
  await button("Gift Box").click();
  await button("Claim Electric surprise").click();
  await button("Open Bag").click();
  const recipient = page.getByLabel("Candy recipient");
  await recipient.selectOption("gift:test-1");
  await button(/Rare Candy × 1/).click();
  await expect(recipient).toContainText("Lv. 11");
  await page.reload();
  await button("Gift Box").click();
  await expect(button("Open Bag")).toBeVisible();
  await expect(button("Claim Electric surprise")).toHaveCount(0);
  await button("Open Bag").click();
  await expect(recipient).toContainText("Lv. 11");
  await expect(button(/Exp. Candy S × 2/)).toBeVisible();
  await expect(button(/Rare Candy/)).toHaveCount(0);
});
