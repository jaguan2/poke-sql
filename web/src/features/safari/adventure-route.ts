import { silverStops } from "./johto-encounters";
import { pendingSilver, adventureAccess, fieldUnlocked, hasMilestone, inAdventure, nextAdventureTask, taskLocations, adventureChapter, openingBattleStage } from "./adventure";
import { regionFor, regionPortals, regionTravel } from "./regions";
import { obstacleName, obstacleZone, placedObstacles, type FieldObstacleState } from "./obstacles";
import { surfSurface } from "./classic-surf";
import { isWalkable, movePosition, zoneById, type Position, type ZoneId } from "./zones";
import type { SafariSession } from "./types";

export interface AdventureRoute { next: ZoneId; x: number; y: number; instruction: string }
const key = (id: ZoneId, at: Position) => `${id}:${at.x},${at.y}`;
const cached: { chapter: string; fields?: FieldObstacleState; routes: Map<string, AdventureRoute | null> }[] = [];

/** One reverse reachability index per quest/obstacle state, rather than a whole
 * region search on every step. Directed ledges and native warps stay directed. */
function routeIndex(session: SafariSession, destination: ZoneId) {
  const chapter = `${regionFor(session.zoneId)?.id}:${!!session.adventure?.active}:${destination}:${session.adventure?.completed.join(",")}:${session.adventure?.openingStory}:${session.adventure?.rivalWon}`;
  const previous = cached.find(entry => entry.chapter === chapter && entry.fields === session.fieldObstacles);
  if (previous) return previous.routes;
  const tools = new Map<string,string>();
  const zones = new Map((regionFor(session.zoneId)?.locations ?? []).filter(z => adventureAccess(session, z.id)).map(z => {
    let masked = obstacleZone(z, session.fieldObstacles);
    // Plan through obstacles the player can clear. Actual collisions and
    // field actions are still enforced by the movement model.
    const clearable = placedObstacles(z.id, session.fieldObstacles).filter(o => !o.removed && fieldUnlocked(session, o.kind));
    if (clearable.length) {
      const rows = masked.map.map(row => [...row]);
      for (const object of clearable) {
        rows[object.y][object.x] = z.map[object.y][object.x];
        tools.set(key(z.id, object), obstacleName[object.kind]);
      }
      masked = { ...masked, map: rows.map(row => row.join("")) };
    }
    return [z.id, fieldUnlocked(session, "surf") ? surfSurface(masked) : masked] as const;
  }));
  const arrivals = new Map<string, { id: ZoneId; x: number; y: number; to: ZoneId; label?: string }[]>();
  for (const id of zones.keys()) for (const portal of regionPortals(id)) {
    if (!zones.has(portal.to)) continue;
    const token = key(portal.to, portal.arrival), entries = arrivals.get(token) ?? [];
    entries.push({ id, x: portal.x, y: portal.y, to: portal.to, label: portal.label }); arrivals.set(token, entries);
  }
  const routes = new Map<string, AdventureRoute | null>();
  const queue: { id: ZoneId; at: Position }[] = [];
  const add = (id: ZoneId, at: Position, route: AdventureRoute | null) => {
    const zone = zones.get(id), token = key(id, at);
    if (!zone || routes.has(token) || !isWalkable(zone, at)) return;
    const tool = tools.get(token);
    if (route && tool && !route.instruction.includes(`Use ${tool}`))
      route = { ...route, instruction: `${route.instruction} Use ${tool} on the way.` };
    routes.set(token, route); queue.push({ id, at });
  };
  const goal = zones.get(destination);
  if (goal) for (let y = 0; y < goal.map.length; y++) for (let x = 0; x < goal.map[0].length; x++) add(destination, { x, y }, null);
  const directions = [["up", 0, -1], ["down", 0, 1], ["left", -1, 0], ["right", 1, 0]] as const;
  for (let i = 0; i < queue.length; i++) {
    const point = queue[i], zone = zones.get(point.id)!, route = routes.get(key(point.id, point.at))!;
    for (const [direction, dx, dy] of directions) for (const distance of [1, 2]) {
      const from = { x: point.at.x - dx * distance, y: point.at.y - dy * distance };
      if (!isWalkable(zone, from) || regionTravel(point.id, from, direction)) continue;
      const next = movePosition(zone, from, direction);
      if (next.x === point.at.x && next.y === point.at.y) add(point.id, from, route);
    }
    for (const portal of arrivals.get(key(point.id, point.at)) ?? []) {
      const source = zones.get(portal.id)!;
      const side = portal.y < 0 ? "north" : portal.y >= source.map.length ? "south" : portal.x < 0 ? "west" : portal.x >= source.map[0].length ? "east" : "entrance / ladder";
      const hint = { next: point.id, x: portal.x, y: portal.y, instruction: `Next exit: ${zoneById(point.id).name} · ${portal.label ?? side}.` };
      for (const [direction, dx, dy] of directions) {
        const from = { x: portal.x - dx, y: portal.y - dy };
        const actual = regionTravel(portal.id, from, direction);
        if (actual?.to === point.id && actual.arrival.x === point.at.x && actual.arrival.y === point.at.y) add(portal.id, from, hint);
      }
    }
  }
  cached.unshift({ chapter, fields: session.fieldObstacles, routes });
  cached.length = Math.min(cached.length, 2);
  return routes;
}

export function adventureRoute(session: SafariSession): AdventureRoute | undefined {
  const chapter = adventureChapter(session);
  if (!inAdventure(session) || session.encounter || !chapter) return;
  const task = nextAdventureTask(session);
  const battle = openingBattleStage(session);
  const silver = pendingSilver(session);
  const destination = silver ? silverStops[silver][0] : battle === "rival" ? "route-1" : battle === "brock" ? "pewter-gym" : task ? taskLocations[task] : hasMilestone(session, chapter.champion) && !session.visited?.includes(chapter.hall as ZoneId) ? chapter.hall as ZoneId : undefined;
  if (!destination || destination === session.zoneId) return;
  return routeIndex(session, destination).get(key(session.zoneId, session.position)) ?? undefined;
}

export function targetRoute(session: SafariSession): AdventureRoute | undefined {
  const destination = session.target?.zoneId;
  if (!destination || destination === session.zoneId || session.encounter || !adventureAccess(session, destination)) return;
  return routeIndex(session, destination).get(key(session.zoneId, session.position)) ?? undefined;
}
