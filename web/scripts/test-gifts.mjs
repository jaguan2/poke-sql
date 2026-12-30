import { execFileSync, spawn } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { once } from "node:events";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

mkdirSync("test-results", { recursive: true });
const root = resolve(mkdtempSync("test-results/gift-author-"));
const cwd = join(root, "web");
for (const file of ["scripts/gifts.mjs", "scripts/publish-gifts.mjs", "src/shared/gift-catalog.ts",
  "src/shared/pokemon/profile.ts", "src/shared/pokemon/ivs.ts", "src/shared/pokemon/shiny-sprites.json", "public/pokemon.sqlite"]) {
  mkdirSync(resolve(cwd, file, ".."), { recursive: true });
  copyFileSync(file, join(cwd, file));
}
const env = { ...process.env, USERPROFILE: root, HOME: root };
const args = ["--experimental-strip-types", "--experimental-sqlite", "scripts/gifts.mjs"];
execFileSync(process.execPath, [...args, "init"], { cwd, env });
const { publish } = await import(pathToFileURL(join(cwd, "scripts/publish-gifts.mjs")));
const remote = join(root, "remote.git");
const git = (...cmd) => execFileSync("git", cmd, { cwd: root, encoding: "utf8",
  env: { ...env, GIT_AUTHOR_NAME: "Test", GIT_AUTHOR_EMAIL: "test@example.invalid" } });
git("init", "--bare", remote);
git("init", ".");
git("config", "user.name", "Gift test");
git("config", "user.email", "test@example.invalid");
process.chdir(root);
const raw = () => readFileSync(join(root, ".pokesql", "catalog.json"), "utf8");
publish(remote, raw());
const server = spawn(process.execPath, args, { cwd, env });
try {
  const [line] = await once(server.stdout, "data", { signal: AbortSignal.timeout(10000) });
  const url = new URL(String(line).split(" ")[1]);
  assert.match(await (await fetch(url)).text(), /Pikachu #25 ★/);
  const body = new URLSearchParams({ id: "sample", title: "Test", message: "Hello", starts: "", ends: "",
    species: "25", level: "10", shiny: "on", rare: "2", small: "3", revision: "1" });
  const post = origin => fetch(url, { method: "POST", headers: { origin }, body, redirect: "manual" });
  assert.equal((await post("https://example.invalid")).status, 403);
  assert.equal((await post(url.origin)).status, 303);
  assert.equal((await post(url.origin)).status, 400);
  publish(remote, raw());
  assert.throws(() => publish(remote, raw()), /Already published/);
  const live = JSON.parse(git("--git-dir", remote, "show", "gifts:catalog.json"));
  const gift = JSON.parse(live.payload).gifts[0];
  assert.equal(gift.pokemon.profile.name, "Pikachu");
  assert.equal(gift.pokemon.shiny, true);
  assert.equal(gift.items.small, 3);
  console.log("Isolated generator and two signed publications passed.");
} finally { server.kill(); }
