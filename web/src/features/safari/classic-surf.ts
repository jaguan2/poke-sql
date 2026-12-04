import type { SafariZoneDefinition, Position } from "./zones";
import type { SafariSession } from "./types";

export const isWater = (zone: SafariZoneDefinition, at: Position) => zone.map[at.y]?.[at.x] === "~";
const surfaces = new WeakMap<SafariZoneDefinition, SafariZoneDefinition>();
/** The ordinary movement resolver still owns ledges, collisions and ice. */
export function surfSurface(zone: SafariZoneDefinition): SafariZoneDefinition {
  let result = surfaces.get(zone);
  if (!result) { result = { ...zone, map: zone.map.map(row => row.replace(/~/g, ".")) }; surfaces.set(zone, result); }
  return result;
}
export const classicSurface = (session: SafariSession, zone: SafariZoneDefinition) => session.fieldMode === "surfing" ? surfSurface(zone) : zone;
