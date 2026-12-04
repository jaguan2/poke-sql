import type { SafariSession } from "./types";
import { zoneById, type Direction, type Position, type ZoneId } from "./zones";
import { facingTile } from "./field-interactions";
import { DIRECTION_STEP } from "./regions";
import { fieldUnlocked } from "./adventure";
import { obstacleAt, obstacleMap, placedObstacles, samePoint, type ObstacleEdit } from "./obstacles";

export type ObstacleCommand = { type: "clear" | "push"; mapId: ZoneId; id: string; at: Position; direction: Direction }
  | { type: "reset"; mapId: ZoneId };
export const obstacleFloor = (id: string, p: Position) => ".g".includes(zoneById(id as ZoneId).map[p.y]?.[p.x] ?? "#");

export function obstaclePlayer(session: SafariSession) {
  const snapshot = session.exploration;
  return snapshot?.enabled && snapshot.mapId === session.zoneId
    ? { x: snapshot.x, y: snapshot.y, direction: snapshot.direction, surfing: snapshot.mode === "surfing", smooth: true }
    : { ...session.position, direction: session.direction, surfing: session.fieldMode === "surfing", smooth: false };
}
export function playerOverlapsObstacle(session: SafariSession): boolean {
  const p = obstaclePlayer(session), radius = p.smooth ? .71 : .5;
  return placedObstacles(session.zoneId, session.fieldObstacles, p.smooth ? "smooth" : "classic")
    .some(o => !o.removed && Math.abs(o.x - p.x) < radius && Math.abs(o.y - p.y) < radius);
}
export function relocateObstaclePlayer(session: SafariSession): SafariSession {
  if (!playerOverlapsObstacle(session)) return session;
  const position = zoneById(session.zoneId).start;
  return { ...session, position: { ...position }, ...(session.exploration ? { exploration: { ...session.exploration, x: position.x, y: position.y,
    mapId: session.zoneId, direction: session.direction, mode: "walking", generation: (session.exploration.generation ?? 0) + 1 } } : {}) };
}

/** Validate against the current save. Animation and stale UI commands never own edits. */
export function applyObstacleCommand(session: SafariSession, command: ObstacleCommand): { session: SafariSession; message: string } {
  const reject = (message = "Face the obstacle to use a field action.") => ({ session, message });
  if (session.encounter || command.mapId !== session.zoneId) return reject();
  const map = obstacleMap(session.zoneId);
  if (!map) return reject();
  const p = obstaclePlayer(session), mode = p.smooth ? "smooth" : "classic";
  const saved = session.fieldObstacles?.maps[session.zoneId];
  const edit: ObstacleEdit = saved?.revision === map.revision ? saved : { revision: map.revision, removed: [], boulders: {} };
  let next: ObstacleEdit, message: string;
  if (command.type === "reset") {
    if (!Object.keys(edit.boulders).length) return reject("Boulders are already in their starting places.");
    next = { ...edit, boulders: {} }; message = "Boulders returned to their starting places.";
  } else {
    const target = obstacleAt(session.zoneId, facingTile(p, p.direction), session.fieldObstacles, mode);
    if (p.surfing || !target || target.id !== command.id || !samePoint(target, command.at) || p.direction !== command.direction
      || Math.hypot(p.x - target.x, p.y - target.y) > 1.6) return reject();
    if (!fieldUnlocked(session, target.kind)) return reject(target.kind === "cut" ? "Complete the forest ranger survey to earn Cut." : "Earn the Cascade Badge in Cerulean City to unlock this field action.");
    if (command.type === "clear") {
      if (target.kind === "strength") return reject();
      next = { ...edit, removed: [...edit.removed, target.id] };
      message = target.kind === "cut" ? "The tree was cut down." : "The rock was smashed.";
    } else {
      if (target.kind !== "strength") return reject();
      const d = DIRECTION_STEP[p.direction], to = { x: target.x + d.x, y: target.y + d.y };
      if (!obstacleFloor(session.zoneId, to) || map.reserved.some(r => samePoint(r, to))
        || obstacleAt(session.zoneId, to, session.fieldObstacles, mode)) return reject("The boulder cannot move that way.");
      next = { ...edit, boulders: { ...edit.boulders, [target.id]: to } }; message = "The boulder moved.";
    }
  }
  const updated: SafariSession = { ...session, fieldObstacles: { version: 1, maps: { ...session.fieldObstacles?.maps, [session.zoneId]: next } } };
  return { session: command.type === "reset" ? relocateObstaclePlayer(updated) : updated, message };
}
