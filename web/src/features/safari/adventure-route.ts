import { adventureAccess, inAdventure, nextAdventureTask, taskLocations } from "./adventure";
import { regionTravel } from "./regions";
import { obstacleZone } from "./obstacles";
import { isWalkable, movePosition, zoneById, type Position, type ZoneId } from "./zones";
import type { SafariSession } from "./types";

export interface AdventureRoute { next: ZoneId; x: number; y: number; instruction: string }

/** Follow reachable tiles, not just map connections: Route 4 and cave floors
 * have separate passages. A map-only shortest path can point into a wall. */
export function adventureRoute(session: SafariSession): AdventureRoute | undefined {
  const task = nextAdventureTask(session);
  if (!inAdventure(session) || session.encounter || !task || taskLocations[task] === session.zoneId) return;
  const destination = taskLocations[task];
  const zones = new Map<ZoneId, ReturnType<typeof obstacleZone>>();
  const zone = (id: ZoneId) => {
    if (!zones.has(id)) zones.set(id, obstacleZone(zoneById(id), session.fieldObstacles));
    return zones.get(id)!;
  };
  const key = (id: ZoneId, at: Position) => `${id}:${at.x},${at.y}`;
  const seen = new Set([key(session.zoneId, session.position)]);
  const queue: { id: ZoneId; at: Position; first?: AdventureRoute }[] = [{ id: session.zoneId, at: session.position }];
  for (let i = 0; i < queue.length; i++) {
    const point = queue[i];
    if (point.id === destination) return point.first;
    for (const direction of ["up", "down", "left", "right"] as const) {
      const portal = regionTravel(point.id, point.at, direction);
      const id = portal?.to ?? point.id;
      if (!adventureAccess(session, id)) continue;
      const at = portal?.arrival ?? movePosition(zone(id), point.at, direction);
      const token = key(id, at);
      if (seen.has(token) || !isWalkable(zone(id), at)) continue;
      seen.add(token);
      let first = point.first;
      if (!first && portal) {
        const source = zone(point.id), side = portal.y < 0 ? "north" : portal.y >= source.map.length ? "south"
          : portal.x < 0 ? "west" : portal.x >= source.map[0].length ? "east" : "entrance / ladder";
        first = { next: id, x: portal.x, y: portal.y, instruction: `Next exit: ${zoneById(id).name} · ${side}.` };
      }
      queue.push({ id, at, first });
    }
  }
}
