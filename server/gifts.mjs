import { validIVs } from "./ivs.mjs";
import { randomBytes, randomUUID, createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
import { join } from "node:path";

const hash = code => createHash("sha256").update(code).digest("hex");
const integer = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
const label = (s, max) => typeof s === "string" && s.trim() && s.length <= max && !s.includes("\0");
const instant = s => typeof s === "string" && /^\d{4}-/.test(s) && Number.isFinite(Date.parse(s))
  && new Date(s).toISOString() === s;
const active = "NOT retired AND starts <= statement_timestamp() AND (expires IS NULL OR expires > statement_timestamp())";
const eligible = "(everyone OR EXISTS (SELECT FROM gift_targets WHERE gift=g.id AND trainer=$1))";

async function transaction(pool, work) {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const result = await work(db);
    await db.query("COMMIT");
    return result;
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally { db.release(); }
}

export function registerGifts(app, pool, account, dist) {
  const dex = new DatabaseSync(join(dist, "pokemon.sqlite"), { readOnly: true });
  const profiles = dex.prepare("SELECT id,name,type1,type2,generation_id AS generationId,height_m AS heightM,weight_kg AS weightKg FROM pokedex ORDER BY id").all();
  dex.close();
  const species = profiles.map(({ id, name }) => ({ id, name, shiny: existsSync(join(dist, "sprites/shiny", id + ".png")) }));
  const admin = { preHandler: async (req, reply) => {
    const user = await account(req);
    if (user?.role !== "admin") return reply.code(user ? 403 : 401).send({ error: "Admin access required." });
    req.creator = user.id;
  } };
  app.get("/api/admin/gifts/species", admin, async () => ({ species, gifts: [] }));
  app.get("/api/admin/users/:username/gifts", admin, async (req, reply) => {
    const page = Number(req.query.page ?? 0);
    if (!integer(page, 0, 1000000)) return reply.code(400).send({ error: "Invalid page." });
    const { rows } = await pool.query(`SELECT g.id, reward, starts, expires, everyone,
        code_hash IS NOT NULL AS coded, c.claimed,
        CASE WHEN c.claimed IS NOT NULL THEN 'Claimed' WHEN retired THEN 'Retired'
          WHEN starts>now() THEN 'Scheduled' WHEN expires<=now() THEN 'Expired'
          WHEN capacity <= (SELECT count(*) FROM gift_claims WHERE gift=g.id) THEN 'Fully claimed'
          ELSE 'Unclaimed' END AS status
      FROM accounts a CROSS JOIN gifts g
      LEFT JOIN gift_claims c ON c.gift=g.id AND c.trainer=a.id
      WHERE a.username=$1 AND (c.claimed IS NOT NULL OR (everyone AND code_hash IS NULL AND starts>=a.created_at)
        OR (everyone AND code_hash IS NULL AND NOT retired AND (expires IS NULL OR expires>a.created_at))
        OR EXISTS (SELECT FROM gift_targets WHERE gift=g.id AND trainer=a.id))
      ORDER BY coalesce(c.claimed,g.created) DESC,g.id LIMIT 26 OFFSET $2`, [req.params.username, page * 25]);
    return { gifts: rows.slice(0, 25), more: rows.length > 25 };
  });
  app.get("/api/admin/gifts", admin, async () => {
    const { rows } = await pool.query(`SELECT id,revision,reward,starts,expires,capacity,code_hash IS NOT NULL AS coded,
      (SELECT count(*)::int FROM gift_claims WHERE gift=g.id) AS claims,
      CASE WHEN everyone THEN NULL ELSE ARRAY(SELECT username FROM gift_targets JOIN accounts ON accounts.id=trainer WHERE gift=g.id ORDER BY username) END AS targets,
      CASE WHEN retired THEN 'Retired' WHEN starts>now() THEN 'Scheduled' WHEN expires<=now() THEN 'Expired'
        WHEN capacity <= (SELECT count(*) FROM gift_claims WHERE gift=g.id) THEN 'Fully claimed' ELSE 'Active' END AS status
      FROM gifts g ORDER BY created DESC`);
    return { species, gifts: rows };
  });
  app.get("/api/admin/gifts/:id/claims", admin, async (req, reply) => {
    const page = Number(req.query.page ?? 0);
    if (!integer(page, 0, 1000000)) return reply.code(400).send({ error: "Invalid page." });
    const { rows } = await pool.query(`SELECT username, claimed FROM gift_claims JOIN accounts ON accounts.id=trainer
      WHERE gift=$1 ORDER BY claimed DESC, trainer LIMIT 26 OFFSET $2`, [req.params.id, page * 25]);
    return { claims: rows.slice(0, 25), more: rows.length > 25 };
  });

  app.post("/api/admin/gifts", admin, saveGift);
  app.post("/api/admin/gifts/:id/edit", admin, saveGift);
  async function saveGift(req, reply) {
    const editing = req.params.id !== undefined;
    const { title, message, targets, starts, expires, coded, capacity, pokemon, rare, small } = req.body ?? {};
    const invalid = () => reply.code(400).send({ error: "Check the reward, recipients and delivery dates." });
    if (!label(title, 60) || !label(message, 320) || typeof coded !== "boolean"
      || (targets !== null && (!Array.isArray(targets) || !integer(targets.length, 1, 100) || !targets.every(t => label(t, 32))))
      || (capacity !== null && (!coded || !integer(capacity, 1, 1000000)))
      || (starts !== null && !instant(starts)) || (expires !== null && (!instant(expires)
        || Date.parse(expires) <= Math.max(Date.now(), Date.parse(starts) || 0)))
      || !integer(rare, 0, 99) || !integer(small, 0, 99)) return invalid();
    const id = editing ? req.params.id : "host-" + randomUUID();
    const reward = { id, title: title.trim(), message: message.trim(), starts: "", ends: "", items: { rare, small }, pokemon: null };
    if (pokemon !== null) {
      const profile = profiles.find(p => p.id === pokemon?.id);
      if (!profile || !integer(pokemon.level, 5, 100) || typeof pokemon.shiny !== "boolean"
        || (pokemon.shiny && !species.find(p => p.id === profile.id).shiny)) return invalid();
      reward.pokemon = { profile, level: pokemon.level, shiny: pokemon.shiny };
      if (pokemon.ivs !== undefined) {
        if (!validIVs(pokemon.ivs)) return invalid();
        reward.pokemon.ivs = pokemon.ivs;
      }
    } else if (!rare && !small) return invalid();
    const code = coded && !editing ? randomBytes(10).toString("hex").toUpperCase() : null;
    const created = await transaction(pool, async db => {
      const users = targets && (await db.query("SELECT id FROM accounts WHERE username=ANY($1)", [targets])).rows;
      if (users && users.length !== targets.length) return false;
      if (editing) {
        if (!starts || !integer(req.body.revision, 1, 2147483647)) return false;
        // Check the live boundary after waiting for any concurrent claim or edit.
        await db.query("SELECT id FROM gifts WHERE id=$1 FOR UPDATE", [id]);
        const result = await db.query(`UPDATE gifts SET reward=$2, everyone=$3, starts=$4, expires=$5,
          capacity=$6, revision=revision+1 WHERE id=$1 AND revision=$7 AND NOT retired
          AND starts>clock_timestamp() AND $4>clock_timestamp() AND (code_hash IS NOT NULL)=$8
          AND NOT EXISTS (SELECT FROM gift_claims WHERE gift=$1)`,
          [id, reward, targets === null, starts, expires, capacity, req.body.revision, coded]);
        if (!result.rowCount) return "conflict";
        await db.query("DELETE FROM gift_targets WHERE gift=$1", [id]);
      } else await db.query(`INSERT INTO gifts(id,creator,reward,everyone,starts,expires,code_hash,capacity)
        VALUES ($1,$2,$3,$4,coalesce($5,now()),$6,$7,$8)`,
        [id, req.creator, reward, targets === null, starts, expires, code && hash(code), capacity]);
      if (users) await db.query("INSERT INTO gift_targets SELECT $1,unnest($2::uuid[])", [id, users.map(u => u.id)]);
      return true;
    });
    if (created === "conflict") return reply.code(409).send({ error: "Gift changed or no longer scheduled. Refresh and choose a future start." });
    if (!created) return invalid();
    return { id, code: code?.match(/.{4}/g).join("-") ?? null };
  }
  app.post("/api/admin/gifts/:id/retire", admin, async (req, reply) => {
    const result = await pool.query("UPDATE gifts SET retired=true WHERE id=$1", [req.params.id]);
    return result.rowCount ? { ok: true } : reply.code(404).send({ error: "Gift not found." });
  });

  async function trainer(req, reply) {
    const user = await account(req);
    if (!user || req.headers["x-trainer"] !== user.id) return reply.code(401).send({ error: "Sign in again." });
    req.trainer = user.id;
  }
  app.get("/api/gifts", { preHandler: trainer }, async req => {
    // Keep receipts visible after expiry so interrupted PC commits can be retried.
    if (req.query.pending === "1") {
      // Background checks exclude historical receipts and unrevealed codes.
      const { rows } = await pool.query(`SELECT reward,expires,false AS received FROM gifts g
        WHERE code_hash IS NULL AND ${active} AND ${eligible}
        AND NOT EXISTS (SELECT FROM gift_claims WHERE gift=g.id AND trainer=$1)
        ORDER BY created DESC`, [req.trainer]);
      return rows;
    }
    const { rows } = await pool.query(`SELECT reward,expires,c.claimed IS NOT NULL AS received FROM gifts g
      LEFT JOIN gift_claims c ON c.gift=g.id AND c.trainer=$1
      WHERE c.claimed IS NOT NULL OR (code_hash IS NULL AND ${active} AND ${eligible}) ORDER BY created DESC`, [req.trainer]);
    return rows;
  });
  app.post("/api/gifts/claim", { preHandler: trainer, config: { rateLimit: { max: 20, timeWindow: "1 minute" } } }, async (req, reply) => {
    const { id, code } = req.body ?? {};
    const unavailable = () => reply.code(409).send({ error: "Gift unavailable. Check the code, dates and whether you already claimed it." });
    const key = typeof code === "string" ? code.replace(/[-\s]/g, "").toUpperCase() : "";
    if (code !== undefined ? id !== undefined || !/^[A-F0-9]{20}$/.test(key) : !label(id, 64)) return unavailable();
    const reward = await transaction(pool, async db => {
      // Serialize claims and retirement. Count in a fresh statement after acquiring the lock.
      const { rows: [gift] } = await db.query(`SELECT id FROM gifts g WHERE ${eligible} AND
        ${key ? "code_hash=$2" : "id=$2 AND code_hash IS NULL"} FOR UPDATE`, [req.trainer, key ? hash(key) : id]);
      if (!gift) return null;
      const result = await db.query(`INSERT INTO gift_claims(gift,trainer,claimed)
        SELECT id,$1,statement_timestamp() FROM gifts g WHERE id=$2 AND ${active} AND ${eligible}
        AND (capacity IS NULL OR capacity > (SELECT count(*) FROM gift_claims WHERE gift=g.id))
        ON CONFLICT DO NOTHING RETURNING gift`, [req.trainer, gift.id]);
      return result.rowCount ? (await db.query("SELECT reward FROM gifts WHERE id=$1", [gift.id])).rows[0].reward : null;
    });
    return reward ?? unavailable();
  });
}
