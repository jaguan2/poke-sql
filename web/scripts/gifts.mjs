import { createServer } from "node:http";
import { createPublicKey, generateKeyPairSync, randomUUID, sign, verify } from "node:crypto";
import { existsSync, readFileSync, writeFileSync, renameSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { parseCatalog } from "../src/shared/gift-catalog.ts";
import shiny from "../src/shared/pokemon/shiny-sprites.json" with { type: "json" };

const folder = join(homedir(), ".pokesql");
const secret = join(folder, "gifts.pem");
const pin = "src/shared/gift-key.json";
const output = join(folder, "catalog.json");
const encode = key => key.export({ format: "der", type: "spki" }).toString("base64");

if (process.argv[2] === "init") {
  if (existsSync(pin) || existsSync(output)) throw Error("Already initialized. Restore your original signing key.");
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  writeFileSync(secret, privateKey.export({ format: "pem", type: "pkcs8" }), { mode: 0o600, flag: "wx" });
  writeFileSync(pin, JSON.stringify(encode(publicKey)) + "\n", { flag: "wx" });
}
const key = readFileSync(secret);
const pub = createPublicKey(key);
if (encode(pub) !== JSON.parse(readFileSync(pin))) throw Error("Wrong gift signing key.");

function save(data) {
  const payload = JSON.stringify(data);
  parseCatalog(payload);
  const signature = sign(null, Buffer.from(payload), key).toString("base64");
  const json = JSON.stringify({ payload, signature }, null, 2) + "\n";
  if (Buffer.byteLength(json) > 65536) throw Error("Catalog full. Retire old events first.");
  const tmp = output + "." + randomUUID();
  writeFileSync(tmp, json, { flag: "wx" });
  renameSync(tmp, output);
}
if (process.argv[2] === "init") save({ revision: 1, gifts: [] });
function check(raw) {
  const { payload, signature } = JSON.parse(raw);
  if (!verify(null, Buffer.from(payload), pub, Buffer.from(signature, "base64"))) throw Error("Invalid catalog signature.");
  return parseCatalog(payload);
}
if (!existsSync(output)) {
  const response = await fetch("https://raw.githubusercontent.com/jaguan2/poke-sql/gifts/catalog.json", { redirect: "error", signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw Error("Cannot load the current catalog.");
  const raw = await response.text();
  check(raw);
  writeFileSync(output, raw, { flag: "wx" });
}
const read = () => check(readFileSync(output));
let catalog = read();
if (process.argv[2]) {
  console.log("Verified revision", catalog.revision, catalog.gifts.map(g => g.id));
  process.exit(0);
}

const db = new DatabaseSync("public/pokemon.sqlite", { readOnly: true });
const species = db.prepare("SELECT id,name,type1,type2,generation_id AS generationId,height_m AS heightM,weight_kg AS weightKg FROM pokedex ORDER BY id").all();
db.close();
const token = "/" + randomUUID();
let origin;
const server = createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  if (req.url !== token || "http://" + req.headers.host !== origin) return res.writeHead(404).end();
  try {
    if (req.method !== "GET") {
      if (req.method !== "POST" || req.headers.origin !== origin || !(Number(req.headers["content-length"]) <= 8192))
        return res.writeHead(403).end();
      let body = "";
      for await (const chunk of req) body += chunk;
      const f = Object.fromEntries(new URLSearchParams(body));
      if (Number(f.revision) !== catalog.revision || read().revision !== catalog.revision) throw Error("Catalog changed. Restart the generator.");
      const profile = species.find(p => p.id === Number(f.species));
      if (f.species && !profile) throw Error("Unknown species.");
      const gift = { id: f.id, title: f.title, message: f.message, starts: f.starts, ends: f.ends,
        pokemon: profile ? { profile, level: Number(f.level), shiny: !!f.shiny } : null,
        items: { rare: Number(f.rare), small: Number(f.small) } };
      if (!f.retire && f.shiny && (!profile || !shiny.includes(profile.id))) throw Error("Select a species marked ★ for a shiny.");
      const gifts = f.retire ? catalog.gifts.filter(g => g.id !== f.retire) : [...catalog.gifts, gift];
      const next = { revision: catalog.revision + 1, gifts };
      save(next);
      catalog = next;
      return res.writeHead(303, { Location: token }).end();
    }
    const escape = s => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
    const revision = '<input type=hidden name=revision value="' + catalog.revision + '">';
    res.end(`<!doctype html><meta charset=utf-8><title>Mystery Gift generator</title>
      <style>body{max-width:680px;margin:3em auto;padding:0 1em;font:16px/1.5 system-ui;color:#15334f}
      input,select,textarea,button{padding:9px;font:inherit;max-width:90%;border:1px solid #9ab;border-radius:6px}
      label{display:block;margin:14px 0}button{background:#075c56;color:white;cursor:pointer}fieldset{border:1px solid #abc}</style>
      <h1>Mystery Gift generator</h1><p>Signed local catalog · Revision ${catalog.revision}. Review the deliveries, then run <code>npm run gifts:publish</code> from web to publish them.</p>
      ${catalog.gifts.map(g => `<form method=post>${revision}<b>${escape(g.title)}</b> · ${g.id} · ${g.starts || "Now"} – ${g.ends || "Open"}
        <p>${escape(g.message)}</p>
        <button name=retire value="${g.id}">Retire locally</button>
        <p>${g.pokemon ? (g.pokemon.shiny ? "★ " : "") + escape(g.pokemon.profile.name) + " Lv. " + g.pokemon.level : ""}
        · Rare Candy × ${g.items.rare} · Exp. Candy S × ${g.items.small}</p></form>`).join("")}
      <form method=post>${revision}<fieldset><legend>New delivery</legend>
      <label>Permanent ID <input name=id required pattern="[a-z0-9][a-z0-9\\-]{0,63}" placeholder="summer-2027"></label>
      <label>Title <input name=title required maxlength=60></label>
      <label>Message<br><textarea name=message required maxlength=320 cols=46></textarea></label>
      <label>Starts (UTC) <input type=date name=starts></label><label>Ends before (UTC) <input type=date name=ends></label>
      <label>Pokémon <select name=species><option value="">Items only</option>${species.map(p =>
        `<option value="${p.id}">${escape(p.name)} #${p.id}${shiny.includes(p.id) ? " ★" : ""}</option>`).join("")}</select></label>
      <label>Level <input type=number name=level min=5 max=100 value=10 required></label>
      <label><input type=checkbox name=shiny> Shiny (★ species only)</label>
      <label>Rare Candy <input type=number name=rare min=0 max=99 value=0 required></label>
      <label>Exp. Candy S <input type=number name=small min=0 max=99 value=0 required></label>
      <button>Add and sign locally</button></fieldset></form>`);
  } catch (error) {
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.writeHead(400).end(error.message + " Go back to correct the form.");
  }
});
server.listen(0, "127.0.0.1", () => {
  origin = "http://127.0.0.1:" + server.address().port;
  console.log("Open", origin + token, "· Ctrl+C to stop");
});
