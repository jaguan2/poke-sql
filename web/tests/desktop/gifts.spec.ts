import { test, expect, _electron as electron } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { readFileSync } from "node:fs";

test("desktop verifies the fixed gift feed while keeping external URLs blocked", async ({}, info) => {
  const data = info.outputPath("profile");
  await mkdir(data, { recursive: true });
  const env = { ...process.env, POKESQL_TEST: "1", POKESQL_TEST_DATA: data };
  delete env.ELECTRON_RUN_AS_NODE;
  const app = await electron.launch({ args: ["."], env });
  try {
    if (!process.env.POKESQL_LIVE_GIFTS) {
      await app.evaluate((_, raw) => {
        globalThis.fetch = async url => {
          if (String(url) !== "https://raw.githubusercontent.com/jaguan2/poke-sql/gifts/catalog.json") throw Error("Unexpected URL");
          return new Response(raw);
        };
      }, readFileSync("tests/fixtures/empty-gifts.json", "utf8"));
    }
    const page = await app.firstWindow();
    await page.getByRole("button", { name: "Gift Box" }).click();
    await expect(page.getByText("Gifts up to date.")).toBeVisible({ timeout: 12000 });
    expect(await page.evaluate(() => fetch("https://example.invalid/").then(() => false, () => true))).toBe(true);
    expect(await page.evaluate(() => fetch("/gift-feed", { method: "POST" }).then(r => r.status))).toBe(404);
  } finally { await app.close(); }
});
