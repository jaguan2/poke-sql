import { registerGifts } from "./gifts.mjs";
import { registerAdmin } from "./admin.mjs";
import { registerSaves } from "./saves.mjs";
import Fastify from "fastify";
import cookies from "@fastify/cookie";
import rateLimit from "@fastify/rate-limit";
import files from "@fastify/static";
import pg from "pg";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const app = Fastify({ bodyLimit: 4096, logger: { level: "warn" } });
const pool = new pg.Pool({ connectionTimeoutMillis: 5000 });
pool.on("error", error => app.log.error(error));
const origin = new URL(process.env.ORIGIN);
const signup = process.env.REGISTRATION === "open";
const sessionCookie = "pokesql_session";
const cookieOptions = { httpOnly: true, sameSite: "strict", secure: origin.protocol === "https:", path: "/" };
const digest = raw => createHash("sha256").update(raw).digest("hex");
const derive = promisify(scrypt);
const hash = (password, salt) => derive(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 160 * 1024 * 1024 });
const dist = resolve(process.env.WEB_DIST || "dist");
const index = await readFile(resolve(dist, "index.html"), "utf8");

await app.register(cookies);
await app.register(rateLimit, { global: false });
await app.register(files, { root: dist, serve: false, index: false });
app.addHook("onRequest", async (req, reply) => {
  reply.header("Cache-Control", "private, no-store").header("X-Frame-Options", "DENY")
    .header("X-Content-Type-Options", "nosniff");
  if (req.method === "POST" && req.headers.origin !== origin.origin)
    return reply.code(403).send({ error: "Use " + origin.origin + " to access this server." });
});
app.setErrorHandler((error, req, reply) => {
  if (error.statusCode === 429) return reply.code(429).send({ error: "Too many attempts. Try again in a minute." });
  if (error.statusCode && error.statusCode < 500) return reply.code(error.statusCode).send({ error: "Invalid request." });
  req.log.error({ code: error.code }, "Server request failed");
  reply.code(503).send({ error: "Account service unavailable. Please retry." });
});

async function account(req) {
  const token = req.cookies[sessionCookie];
  if (!token) return null;
  const result = await pool.query(`SELECT a.id, a.username, a.role FROM sessions s
    JOIN accounts a ON a.id=s.account_id WHERE s.token_hash=$1 AND s.expires_at>now()`, [digest(token)]);
  return result.rows[0] ?? null;
}
registerSaves(app, pool, account);
const limits = { config: { rateLimit: { max: 12, timeWindow: "1 minute" } } };
for (const action of ["login", "register"]) {
  app.post("/api/" + action, limits, async (req, reply) => {
    const register = action === "register";
    if (register && !signup) return reply.code(403).send({ error: "Registration is closed." });
    const { username, password } = req.body ?? {};
    if (typeof username !== "string" || !/^[a-zA-Z0-9_]{3,24}$/.test(username)
      || typeof password !== "string" || password.length < 12 || password.length > 128
      || Object.keys(req.body).length !== 2)
      return reply.code(400).send({ error: "Use 3–24 letters, digits or underscores and a 12–128 character password." });
    const name = username.toLowerCase();
    let stored;
    if (register) {
      const salt = randomBytes(16).toString("hex");
      stored = salt + ":" + (await hash(password, salt)).toString("hex");
    } else {
      const { rows: [user] } = await pool.query("SELECT password_hash FROM accounts WHERE username=$1", [name]);
      const [salt, expected] = user?.password_hash.split(":") ?? ["0".repeat(32), "0".repeat(128)];
      if (!timingSafeEqual(await hash(password, salt), Buffer.from(expected, "hex")) || !user)
        return reply.code(401).send({ error: "Incorrect username or password." });
      stored = user.password_hash;
    }
    // Insert the account (or record a login), rotate the previous session and
    // issue the new session atomically. A duplicate signup keeps the old session.
    const token = randomBytes(32).toString("hex");
    const write = register
      ? "INSERT INTO accounts(username,password_hash,last_login) VALUES($1,$2,now()) ON CONFLICT(username) DO NOTHING"
      : "UPDATE accounts SET last_login=now() WHERE username=$1 AND password_hash=$2";
    const result = await pool.query(`WITH logged AS (${write} RETURNING id),
      removed AS (DELETE FROM sessions WHERE expires_at<=now() OR (token_hash=$3 AND EXISTS(SELECT FROM logged)))
      INSERT INTO sessions(token_hash,account_id,expires_at) SELECT $4,id,now()+interval '12 hours' FROM logged`,
      [name, stored, digest(req.cookies[sessionCookie] ?? ""), digest(token)]);
    if (!result.rowCount) return reply.code(409).send({ error: register ? "Username already taken." : "Account changed. Sign in again." });
    reply.setCookie(sessionCookie, token, { ...cookieOptions, maxAge: 43200 });
    return { ok: true };
  });
}
app.post("/api/logout", async (req, reply) => {
  await pool.query("DELETE FROM sessions WHERE token_hash=$1", [digest(req.cookies[sessionCookie] ?? "")]);
  reply.clearCookie(sessionCookie, cookieOptions);
  return { ok: true };
});
app.get("/api/session", async req => {
  const user = await account(req);
  const save = user && (await pool.query("SELECT revision FROM trainer_saves WHERE account_id=$1", [user.id])).rows[0];
  return { user, signup, revision: save?.revision ?? 0 };
});
registerAdmin(app, pool, account);
registerGifts(app, pool, account, dist);
app.get("/health", async () => {
  await pool.query("SELECT account_id FROM trainer_saves LIMIT 0");
  return { ok: true };
});
app.get("/account", async (req, reply) => {
  const user = await account(req);
  if (user?.role === "admin") return reply.type("text/html")
    .send(index.replace("<head>", `<head><meta name="admin-account" content="${user.username}">`));
  return reply.sendFile("account.html", resolve("public"));
});
app.get("/account.css", (_, reply) => reply.sendFile("account.css", resolve("public")));
app.get("/account.js", (_, reply) => reply.sendFile("account.js", resolve("public")));
app.get("/", async (req, reply) => {
  const user = await account(req);
  if (!user) return reply.redirect("/account");
  return reply.type("text/html").send(index.replace("<head>", `<head><meta name="trainer-account" content="${user.id}">`));
});
app.get("/*", async (req, reply) => {
  const path = req.params["*"];
  if (!/^(assets|sprites|safari|music|game-ui)\//.test(path) && path !== "pokemon.sqlite") return reply.code(404).send();
  if (path.includes("..") || path.includes("\\") || /\.html?$|^sw\.js$|\/$/i.test(path))
    return reply.code(404).send();
  return reply.sendFile(path);
});
await app.listen({ host: process.env.HOST || "0.0.0.0", port: Number(process.env.PORT || 8080) });
