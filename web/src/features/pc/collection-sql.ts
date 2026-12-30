import type { Database } from "sql.js";
import type { TableInfo } from "../../shared/sql/types";
import { appraisal } from "../../shared/pokemon/ivs";
import { individualValues } from "./individual-values";
import { currentLevel, currentPokemon } from "./progression";
import type { Collection } from "./types";

const fields = {
  capture_id: "TEXT", pokemon_id: "INTEGER", name: "TEXT", nickname: "TEXT", level: "INTEGER",
  shiny: "INTEGER", favorite: "INTEGER", box: "INTEGER", slot: "INTEGER", party_slot: "INTEGER",
  source: "TEXT", caught_at: "TEXT", hp_iv: "INTEGER", attack_iv: "INTEGER", defense_iv: "INTEGER",
  special_attack_iv: "INTEGER", special_defense_iv: "INTEGER", speed_iv: "INTEGER",
  iv_total: "INTEGER", iv_percentage: "REAL", stars: "INTEGER", perfect: "INTEGER",
};
export const collectionTable: TableInfo = {
  name: "my_pokemon", kind: "table",
  columns: Object.entries(fields).map(([name, type]) => ({ name, type, pk: name === "capture_id" })),
};
export const collectionExample = `SELECT name, level, shiny, stars, iv_percentage, box, slot
FROM my_pokemon
ORDER BY iv_total DESC, name;`;

// Project only player-facing values. SQL drafts, receipts and backups stay out of the worker.
export function collectionRows(collection: Collection) {
  return collection.captures.map(c => {
    const species = currentPokemon(c);
    const ivs = individualValues(c);
    const rating = appraisal(ivs);
    return [c.id, species.id, species.name, c.nickname || null, currentLevel(c),
      Number(!!c.shiny), Number(c.favorite), c.boxId, c.slot + 1, collection.partyIds.indexOf(c.id) + 1 || null,
      c.source, c.caughtAt, ...ivs, rating.total, rating.percentage, rating.stars, Number(rating.perfect)];
  });
}

export function addCollectionTable(db: Database, rows: ReturnType<typeof collectionRows>) {
  const columns = collectionTable.columns;
  db.run("CREATE TEMP TABLE my_pokemon (" + columns.map(c => c.name + " " + c.type + (c.pk ? " PRIMARY KEY" : "")).join(",") + ")");
  const insert = db.prepare("INSERT INTO my_pokemon VALUES (" + columns.map(() => "?").join(",") + ")");
  try { for (const row of rows) insert.run(row); }
  finally { insert.free(); }
}
