import { changeSafariRegion, changeSafariZone } from "./model";
import { isRegionLocation, regionalRoute, type RegionId } from "./regions";
import type { SafariSession } from "./types";
import type { Position, ZoneId } from "./zones";
import { fieldUnlocked } from "./adventure";

export type EonPokemon = "latios" | "latias";
export function isFlyDestination(id: ZoneId): boolean {
  return isRegionLocation(id) ? !["cave", "gate"].includes(regionalRoute(id)!.kind) : id !== "cave";
}
export interface FlightPlan {
  from: ZoneId; to: ZoneId; position: Position; mount: EonPokemon;
  region?: RegionId;
}
/** Preview the existing arrival rules without writing a save or moving the trainer. */
export function planFlight(session: SafariSession, target: { zone: ZoneId } | { region: RegionId }, mount: EonPokemon): FlightPlan | null {
  if (!fieldUnlocked(session, "fly")) return null;
  const destination = "zone" in target ? changeSafariZone(session, target.zone) : changeSafariRegion(session, target.region);
  if (destination === session || !isFlyDestination(destination.zoneId)) return null;
  return { from: session.zoneId, to: destination.zoneId, position: destination.position, mount,
    ...("region" in target ? { region: target.region } : {}) };
}
