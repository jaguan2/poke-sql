import { validIVs } from "./ivs.mjs";
const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
const size = value => Buffer.byteLength(JSON.stringify(value));
const sqlite = Buffer.from("SQLite format 3\0");

function validRegionalParty(pc) {
  const regions = new Set(["kanto", "johto", "hoenn", "sinnoh"]);
  if (pc.levelSync !== undefined && (!object(pc.levelSync)
    || Object.entries(pc.levelSync).some(([key,value]) => !regions.has(key) || typeof value !== "boolean"))) return false;
  if (pc.partyPresets === undefined) return true;
  const owned = new Set(pc.captures.map(c => c?.id));
  return object(pc.partyPresets) && Object.entries(pc.partyPresets).every(([key,ids]) =>
    regions.has(key) && Array.isArray(ids) && ids.length > 0 && ids.length <= 6 && new Set(ids).size === ids.length
    && ids.every(id => typeof id === "string" && owned.has(id)));
}

function validate(body) {
  if (!object(body) || body.format !== 1 || !Number.isInteger(body.revision)
    || body.revision < 0 || body.revision >= 2147483647
    || Object.keys(body).some(key => !["format", "revision", "progress", "collection", "workspace"].includes(key))
    || !object(body.progress) || size(body.progress) > 10 * 1024 * 1024) return false;
  for (const [key, value] of Object.entries(body.progress)) {
    if (!/^pokesql:[a-zA-Z0-9_.:-]{1,240}$/.test(key) || typeof value !== "string") return false;
  }
  const pc = body.collection;
  if (pc !== null && pc !== undefined && (!object(pc) || pc.schemaVersion !== 2 || !Array.isArray(pc.captures)
    || pc.captures.some(c => c?.ivs !== undefined && !validIVs(c.ivs))
    || !validRegionalParty(pc) || !Array.isArray(pc.boxes) || !pc.boxes.length || !Array.isArray(pc.partyIds)
    || !Array.isArray(pc.featuredIds) || size(pc) > 8 * 1024 * 1024)) return false;
  if (body.workspace !== null && body.workspace !== undefined) {
    if (typeof body.workspace !== "string" || body.workspace.length > 22369624) return false;
    const bytes = Buffer.from(body.workspace, "base64");
    if (!bytes.subarray(0, sqlite.length).equals(sqlite) || bytes.length % 512 !== 0
      || bytes.length > 16777216 || bytes.toString("base64") !== body.workspace) return false;
  }
  return true;
}

export function registerSaves(app, pool, account) {
  // The authenticated session owns the row. Reject old tabs after an account switch.
  const preHandler = async (req, reply) => {
    const user = await account(req);
    if (!user || req.headers["x-trainer"] !== user.id)
      return reply.code(401).send({ error: "Sign in again to sync." });
    req.trainerId = user.id;
  };
  app.decorateRequest("trainerId", null);
  app.get("/api/save", { preHandler }, async req => {
    const { rows: [row] } = await pool.query(
      "SELECT revision, updated_at, progress, collection, workspace FROM trainer_saves WHERE account_id=$1", [req.trainerId]);
    if (!row) return { format: 1, revision: 0 };
    return { format: 1, ...row, workspace: row.workspace?.toString("base64") ?? null };
  });
  app.post("/api/save", { preHandler, bodyLimit: 40 * 1024 * 1024 }, async (req, reply) => {
    if (!validate(req.body)) return reply.code(400).send({ error: "Unsupported or oversized save." });
    const { revision, progress, collection, workspace } = req.body;
    const args = [req.trainerId, JSON.stringify(progress), collection ? JSON.stringify(collection) : null,
      workspace ? Buffer.from(workspace, "base64") : null];
    // Keep large, unchanged values in PostgreSQL on routine movement and draft saves.
    const result = revision === 0
      ? await pool.query(`INSERT INTO trainer_saves(account_id,revision,progress,collection,workspace)
          VALUES($1,1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING revision`, args)
      : await pool.query(`UPDATE trainer_saves SET revision=revision+1, updated_at=now(),
          progress=$2, collection=CASE WHEN $6 THEN $3::json ELSE collection END,
          workspace=CASE WHEN $7 THEN $4::bytea ELSE workspace END
          WHERE account_id=$1 AND revision=$5 RETURNING revision`,
          [...args, revision, collection !== undefined, workspace !== undefined]);
    if (!result.rowCount) return reply.code(409).send({ error: "Save changed on another device." });
    return result.rows[0];
  });
}
