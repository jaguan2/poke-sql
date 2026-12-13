import johto from "./johto-story.json" with { type: "json" };
import type { QueryResult } from "../../shared/sql/types";
import { REGIONS, regionPortals, regionalRoute } from "./regions";
import { waterSpeciesFor, zoneById, type ZoneId, type SafariSpecies } from "./zones";
import opening from "./opening-encounters.json" with { type: "json" };
import kanto from "./kanto-story.json" with { type: "json" };
import hoenn from "./hoenn-story.json" with { type: "json" };
import type { SafariSession } from "./types";
import { adventureAccess, canStartTask, fieldUnlocked, taskDetails } from "./adventure";
import type { AdventureTask } from "../../shared/pokemon/activity";

export interface EncounterLocation {
  region: string; location: string; location_id: ZoneId; pokemon_id: number; pokemon_name: string;
  method: string; base_chance: number | null; task_id: string | null;
}
export interface MapTarget { zoneId: ZoneId; pokemonId: number }
const catalog: EncounterLocation[] = [];
for (const region of REGIONS) for (const zone of region.locations) {
  const recipe = regionalRoute(zone.id)!;
  const native = recipe.native ?? "";
  const method = native.startsWith("Underwater") || native.includes("_Underwater") ? "Underwater" : recipe.kind === "cave" ? "Cave" : recipe.kind === "snow" ? "Snow" : recipe.kind === "sand" ? "Sand" : "Grass";
  const add = (method: string, pool: readonly SafariSpecies[]) => {
    const total = pool.reduce((sum, p) => sum + Math.max(0, p.weight), 0);
    for (const p of pool) if (p.weight > 0) catalog.push({ region: region.name, location: zone.name, location_id: zone.id, pokemon_id: p.id, pokemon_name: p.name, method, base_chance: p.weight / total, task_id: null });
  };
  add(method, zone.species);
  if (zone.map.some(row => row.includes("~"))) add("Surf", waterSpeciesFor(zone));
  if (zone.honeyTree) add("Honey Tree", zone.honeyTree.species);
}
for (const [task, story] of Object.entries({ ...kanto, ...hoenn, ...johto, ...opening })) {
  const zone = zoneById(story.location as ZoneId), region = REGIONS.find(r => r.locations.some(z => z.id === zone.id))!;
  const choices = "choices" in story ? story.choices : [[story.pokemon.id, story.pokemon.name]];
  for (const [id, name] of choices) catalog.push({ region: region.name, location: zone.name, location_id: zone.id, pokemon_id: Number(id), pokemon_name: String(name), method: "choices" in story ? "Gift" : "Research", base_chance: null, task_id: task });
}
export const ENCOUNTER_LOCATIONS: readonly EncounterLocation[] = catalog;
export const RESEARCH_SPECIES = [...new Map(catalog.map(e => [e.pokemon_id, { id: e.pokemon_id, name: e.pokemon_name }])).values()].sort((a, b) => a.name.localeCompare(b.name));
export const targetEncounters = (target: MapTarget) => catalog.filter(e => e.location_id === target.zoneId && e.pokemon_id === target.pokemonId);
export function isMapTarget(value: unknown): value is MapTarget {
  if (!value || typeof value !== "object") return false;
  const t = value as MapTarget;
  return typeof t.zoneId === "string" && Number.isInteger(t.pokemonId) && catalog.some(e => e.location_id === t.zoneId && e.pokemon_id === t.pokemonId);
}
export function encounterRequirement(session: SafariSession, entry: EncounterLocation): string {
  if (!adventureAccess(session, entry.location_id)) {
    const missing = regionalRoute(entry.location_id)?.requires?.filter(task => !session.adventure?.completed.includes(task as AdventureTask));
    return missing?.length ? `Requires ${missing.map(task => taskDetails[task as AdventureTask]?.label ?? task).join(" · ")}` : "Locked by story progress";
  }
  if (entry.task_id) {
    if (session.adventure?.completed.includes(entry.task_id as AdventureTask)) {
      const chosen = entry.task_id === "oak" ? session.adventure.starterId : entry.task_id === "hoenn-birch" ? session.adventure.hoennStarterId : entry.task_id === "johto-elm" ? session.adventure.johtoStarterId : undefined;
      return chosen ? chosen === entry.pokemon_id ? "Chosen partner" : "Another partner was chosen" : "Research completed";
    }
    return canStartTask({ ...session, zoneId: entry.location_id }, entry.task_id as AdventureTask) ? taskDetails[entry.task_id as AdventureTask].talk : "Follow the regional research quest";
  }
  return entry.method === "Surf" && !fieldUnlocked(session, "surf") ? "Requires Surf · Cascade Badge" : "Available to explore";
}
export const locationConnections = (id: ZoneId) => [...new Set(regionPortals(id).map(p => p.to))];
export const researchSql = (name: string) => `SELECT region, location, method, base_chance, location_id, pokemon_id\nFROM encounter_locations\nWHERE pokemon_name = '${name.replace(/'/g, "''")}'\nORDER BY region, location, method;`;

export function areaResearchSql(id: ZoneId, park = false) {
  const fields = park ? "habitat, rarity" : "location, method";
  const table = park ? "safari_sightings" : "encounter_locations";
  return `SELECT pokemon_name, ${fields},
       ROUND(base_chance * 100, 1) AS chance_pct,
       location_id, pokemon_id
FROM ${table}
WHERE location_id = '${id.replace(/'/g, "''")}'
ORDER BY base_chance DESC, pokemon_name;`;
}

export function researchTargets(results: readonly QueryResult[], validate: (value: unknown) => value is MapTarget = isMapTarget): MapTarget[] {
  const targets = new Map<string, MapTarget>();
  for (const result of results) {
    const columns = result.columns.map(c => c.toLowerCase());
    const location = columns.indexOf("location_id"), pokemon = columns.indexOf("pokemon_id");
    if (location < 0 || pokemon < 0) continue;
    for (const row of result.values) {
      const target = { zoneId: row[location], pokemonId: row[pokemon] };
      if (validate(target)) targets.set(`${target.zoneId}:${target.pokemonId}`, target);
    }
  }
  return [...targets.values()];
}
