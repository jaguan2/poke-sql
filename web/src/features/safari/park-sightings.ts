import type { Database } from "sql.js";
import type { TableInfo } from "../../shared/sql/types";
import { isParkExpedition, parkGeneration, type ParkExpedition } from "./safari-rotation";
import { encounterTable, sessionZone } from "./zones";

export const SIGHTINGS_SQL = "SELECT habitat, pokemon_name, generation_id, rarity, base_chance, location_id, pokemon_id\nFROM safari_sightings\nORDER BY habitat, pokemon_name;";
const fields = { habitat: "TEXT", pokemon_name: "TEXT", generation_id: "INTEGER", rarity: "TEXT", base_chance: "REAL", location_id: "TEXT", pokemon_id: "INTEGER" };
export const SIGHTINGS_SCHEMA: TableInfo = { name: "safari_sightings", kind: "view", columns: Object.entries(fields).map(([name,type]) => ({ name, type, pk: false })) };

/** Only the supplied, validated expedition is materialized. The caller then
 * enables query_only; nothing is exported into the practice snapshot. */
export function addParkSightings(db: Database, expedition: ParkExpedition, date: string) {
  if (!isParkExpedition(expedition)) throw new Error("This Safari expedition could not be read.");
  db.run(`CREATE TEMP TABLE park_sightings (${Object.entries(fields).map(([name,type]) => `${name} ${type}`).join(",")});
    CREATE TEMP VIEW safari_sightings AS SELECT * FROM park_sightings;`);
  const insert = db.prepare("INSERT INTO park_sightings VALUES (?,?,?,?,?,?,?)");
  try {
    for (const habitat of expedition.habitats) {
      const zone = sessionZone({ zoneId: habitat.id, park: expedition });
      for (const { pokemon, chance } of encounterTable(zone, "clear", undefined, date).rows) {
        const generation = parkGeneration(pokemon.id) ?? Number(db.exec("SELECT generation_id FROM pokemon WHERE id=?", [pokemon.id])[0]?.values[0]?.[0]);
        insert.run([zone.name, pokemon.name, generation, pokemon.rarity, chance, zone.id, pokemon.id]);
      }
    }
  } finally { insert.free(); }
}
