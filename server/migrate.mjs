import pg from "pg";
import { readFile, readdir } from "node:fs/promises";

const db = new pg.Client();
await db.connect();
try {
  await db.query("BEGIN");
  await db.query("SELECT pg_advisory_xact_lock(714398)");
  const role = await db.query("SELECT 1 FROM pg_roles WHERE rolname='pokesql_app'");
  if (!role.rowCount) await db.query("CREATE ROLE pokesql_app LOGIN");
  const password = process.env.APP_PASSWORD;
  if (!password || password.length < 24) throw Error("Missing application password");
  await db.query("ALTER ROLE pokesql_app PASSWORD " + pg.escapeLiteral(password));
  await db.query("CREATE TABLE IF NOT EXISTS migrations(name text PRIMARY KEY, applied_at timestamptz DEFAULT now())");
  for (const name of (await readdir("migrations")).filter(n => n.endsWith(".sql")).sort()) {
    if ((await db.query("SELECT 1 FROM migrations WHERE name=$1", [name])).rowCount) continue;
    await db.query(await readFile("migrations/" + name, "utf8"));
    await db.query("INSERT INTO migrations(name) VALUES ($1)", [name]);
  }
  await db.query("COMMIT");
} catch (error) {
  await db.query("ROLLBACK");
  throw error;
} finally { await db.end(); }
