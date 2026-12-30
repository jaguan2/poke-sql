import type { Database } from "sql.js";
import type { TableInfo } from "../../shared/sql/types";
import { runStatements } from "../../shared/sql/engine";
import { opponentPlan, stat, battleActions, fighterName, isTrainerBattle, maxHp, type TrainerBattle } from "./model";
const actionFields = { action: "TEXT", kind: "TEXT", name: "TEXT", move_id: "INTEGER", type: "TEXT", power: "INTEGER", effectiveness: "REAL", expected_damage: "INTEGER", party_id: "TEXT", pp: "INTEGER", accuracy: "INTEGER", priority: "INTEGER", effect: "TEXT" };
const partyFields = { party_id: "TEXT", name: "TEXT", level: "INTEGER", hp: "INTEGER", max_hp: "INTEGER", active: "INTEGER", status: "TEXT", speed: "INTEGER", focused: "INTEGER" };
const opponentFields = { name: "TEXT", level: "INTEGER", hp: "INTEGER", max_hp: "INTEGER", status: "TEXT", speed: "INTEGER", planned_move: "TEXT", incoming_damage: "INTEGER" };
export const BATTLE_SCHEMA: TableInfo[] = Object.entries({ battle_actions: actionFields, battle_moves: actionFields, battle_party: partyFields, battle_opponent: opponentFields }).map(([name, fields]) => ({ name, kind: "view", columns: Object.entries(fields).map(([name, type]) => ({ name, type, pk: false })) }));
export function queryBattleAction(db: Database, sql: string, battle: TrainerBattle) {
  if (!isTrainerBattle(battle) || battle.phase !== "active")
    throw new Error("This battle is no longer active.");
  const table = (name: string, fields: Record<string, string>, values: (string | number | null)[][]) => {
    db.run(`CREATE TEMP TABLE ${name} (${Object.entries(fields).map(([n, t]) => `${n} ${t}`).join(",")})`);
    const statement = db.prepare(`INSERT INTO ${name} VALUES (${Object.keys(fields).map(() => "?").join(",")})`);
    try {
      for (const row of values)
        statement.run(row);
    }
    finally {
      statement.free();
    }
  };
  const actions = battleActions(battle);
  table("battle_actions", actionFields, actions.map(a => [a.action, a.kind, a.name, a.moveId, a.type, a.power, a.effectiveness, a.expectedDamage, a.partyId, a.pp ?? null, a.accuracy ?? null, a.priority ?? null, a.effect || null]));
  db.run("CREATE TEMP VIEW battle_moves AS SELECT * FROM battle_actions WHERE kind='move'");
  table("battle_party", partyFields, battle.party.map((p, i) => [p.id, fighterName(p), p.level, p.hp, maxHp(p), Number(i === battle.active), p.status ?? null, stat(p, "speed"), Number(!!p.focused)]));
  const foe = battle.opponents[battle.opponent];
  const plan = opponentPlan(battle);
  table("battle_opponent", opponentFields, [[fighterName(foe), foe.level, foe.hp, maxHp(foe),
    foe.status ?? null, stat(foe, "speed"), plan.move.name, plan.hit]]);
  db.run("PRAGMA query_only=ON");
  const results = runStatements(db, sql, true);
  const value = results[0]?.values[0]?.[0];
  const scalar = results.length === 1 && results[0].columns.length === 1 && results[0].values.length === 1;
  const action = scalar && typeof value === "string" && actions.some(a => a.action === value) ? value : undefined;
  // A scalar name/type is still useful research. Only an explicit command
  // result should receive illegal-action feedback; aliases remain flexible.
  const command = scalar && (results[0].columns[0].toLowerCase() === "action"
    || typeof value === "string" && /^(move:|switch:|potion$)/.test(value));
  return { results, battleAction: action, ...(command && !action ? { error: "Return exactly one action value from battle_actions. Research queries do not spend a turn." } : {}) };
}
