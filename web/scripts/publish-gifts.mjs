import { homedir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { createPublicKey, verify } from "node:crypto";
import { readFileSync } from "node:fs";
import pin from "../src/shared/gift-key.json" with { type: "json" };
import { parseCatalog } from "../src/shared/gift-catalog.ts";

const publicKey = createPublicKey({ key: Buffer.from(pin, "base64"), type: "spki", format: "der" });
function checked(json) {
  const { payload, signature } = JSON.parse(json);
  if (Buffer.byteLength(json) > 65536 || !verify(null, Buffer.from(payload), publicKey, Buffer.from(signature, "base64")))
    throw Error("Invalid catalog signature or size.");
  return parseCatalog(payload);
}

// Build an isolated single-file tree. Never stage, switch branches or force push.
export function publish(remote, raw) {
  const git = (args, input) => execFileSync("git", args, { input, encoding: "utf8", timeout: 60000 }).trim();
  const local = checked(raw);
  const ref = "refs/heads/gifts";
  const head = git(["ls-remote", remote, ref]).split(/\s/)[0];
  if (head) {
    git(["fetch", "--no-tags", "--no-write-fetch-head", remote, ref]);
    if (git(["ls-tree", "--name-only", head]) !== "catalog.json") throw Error("Unexpected gifts branch contents.");
    const prior = checked(git(["show", head + ":catalog.json"]));
    if (prior.revision >= local.revision) throw Error("Already published or stale. Check the live catalog before editing.");
  }
  const blob = git(["hash-object", "-w", "--stdin"], raw);
  const tree = git(["mktree"], "100644 blob " + blob + "\tcatalog.json\n");
  const commit = git(["commit-tree", tree, ...(head ? ["-p", head] : []), "-m", "Mystery Gifts revision " + local.revision]);
  git(["push", remote, commit + ":" + ref]);
  console.log("Published signed revision", local.revision, "with", local.gifts.length, "events.");
}

if (process.argv[2] === "--publish")
  publish("https://github.com/jaguan2/poke-sql.git", readFileSync(join(homedir(), ".pokesql", "catalog.json"), "utf8"));
