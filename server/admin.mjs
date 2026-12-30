import { validIVs } from "./ivs.mjs";
// Project only display fields. A trainer's saved JSON is untrusted and can
// contain SQL drafts, catch queries and backup fields that stay private.
function decode(raw) {
  try { return JSON.parse(raw); } catch { return null; }
}
const text = (value, max = 80) => typeof value === "string" ? value.slice(0, max) : "";
const ids = values => Array.isArray(values)
  ? [...new Set(values.filter(v => typeof v === "string" && v.length <= 80))].slice(0, 500) : [];

function location(session) {
  const pos = session?.position;
  if (!session?.zoneId || !Number.isInteger(pos?.x) || !Number.isInteger(pos?.y)) return null;
  return { zone: text(session.zoneId), x: pos.x, y: pos.y };
}

function summary(row) {
  const adventure = decode(row.adventure);
  return {
    username: row.username, role: row.role, created_at: row.created_at, last_login: row.last_login,
    saved: row.updated_at, name: text(decode(row.name)), trainer: text(decode(row.trainer)),
    challenges: ids(decode(row.completed)), milestones: ids(adventure?.adventure?.completed),
    adventure: location(adventure), park: location(decode(row.park)), inPark: decode(row.view) === "park",
    owned: row.owned ?? 0,
  };
}

function pokemon(collection) {
  const party = Array.isArray(collection?.partyIds) ? collection.partyIds.slice(0, 6) : [];
  return (collection?.captures ?? []).flatMap(c => {
    const species = c?.training?.pokemon ?? c?.pokemon;
    if (!Number.isInteger(species?.id) || species.id < 1 || species.id > 1025) return [];
    return [{
      species: species.id, name: text(species.name), nickname: text(c.nickname, 24),
      level: Number.isInteger(c.level) ? c.level : null,
      xp: Number.isInteger(c.training?.xp) ? c.training.xp : null,
      ivs: validIVs(c.ivs) ? c.ivs : null,
      shiny: c.shiny === true, party: party.indexOf(c.id),
      box: Number.isInteger(c.boxId) ? c.boxId : null, slot: Number.isInteger(c.slot) ? c.slot + 1 : null,
    }];
  });
}

export function registerAdmin(app, pool, account) {
  const preHandler = async (req, reply) => {
    const user = await account(req);
    if (user?.role !== "admin") return reply.code(user ? 403 : 401).send({ error: "Administrator access required." });
  };
  app.get("/api/admin/users", { preHandler }, async () => {
    const result = await pool.query(`SELECT a.username,a.role,a.created_at,a.last_login,s.updated_at,
      s.progress->>'pokesql:trainer-name' AS name, s.progress->>'pokesql:trainer' AS trainer,
      s.progress->>'pokesql:completed' AS completed, s.progress->>'pokesql:safari' AS adventure,
      s.progress->>'pokesql:park' AS park, COALESCE(s.progress->>'pokesql:last-map', s.progress->>'pokesql:resume-view') AS view,
      json_array_length(s.collection->'captures') AS owned
      FROM accounts a LEFT JOIN trainer_saves s ON a.id=s.account_id
      ORDER BY s.updated_at DESC NULLS LAST, a.username`);
    return result.rows.map(summary);
  });
  app.get("/api/admin/users/:username/pokemon", { preHandler }, async (req, reply) => {
    const { rows: [row] } = await pool.query(`SELECT s.collection FROM accounts a
      LEFT JOIN trainer_saves s ON a.id=s.account_id WHERE a.username=$1`, [req.params.username]);
    if (!row) return reply.code(404).send({ error: "Trainer unavailable." });
    return pokemon(row.collection);
  });
}
