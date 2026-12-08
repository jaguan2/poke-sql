import catalog from "./field-obstacles.json" with { type: "json" };
import type { Position, SafariZoneDefinition } from "./zones";

export type ObstacleKind = "cut" | "smash" | "strength";
export interface FieldObstacle extends Position { id: string; kind: ObstacleKind; classic: boolean; smooth: boolean; elevation: number }
interface ObstacleMap { width: number; height: number; revision: string; obstacles: readonly FieldObstacle[]; reserved: readonly Position[] }
export interface ObstacleEdit { revision: string; removed: string[]; boulders: Record<string, Position> }
export interface FieldObstacleState { version: 1; maps: Record<string, ObstacleEdit> }
export interface PlacedObstacle extends FieldObstacle { removed: boolean }
export type ObstacleMode = "classic" | "smooth";
const maps: Readonly<Record<string, ObstacleMap>> = catalog.maps as Record<string, ObstacleMap>;
export const obstacleMap = (id: string): ObstacleMap | undefined => Object.prototype.hasOwnProperty.call(maps, id) ? maps[id] : undefined;
export const samePoint = (a: Position, b: Position) => a.x === b.x && a.y === b.y;
export const obstacleName: Record<ObstacleKind, string> = { cut: "Cut", smash: "Rock Smash", strength: "Strength" };
const placements = new Map<string, { state: FieldObstacleState | undefined; mode: ObstacleMode; value: readonly PlacedObstacle[] }>();

/** One cached placement list per catalog area, shared by rendering and collision. */
export function placedObstacles(id: string, state?: FieldObstacleState, mode: ObstacleMode = "classic"): readonly PlacedObstacle[] {
  const map = obstacleMap(id);
  if (!map) return [];
  const cached = placements.get(id);
  if (cached && cached.state === state && cached.mode === mode) return cached.value;
  const saved = state?.maps[id], edit = saved?.revision === map.revision ? saved : undefined;
  const value = map.obstacles.filter(o => o[mode]).map(o => ({ ...o, ...(edit?.boulders[o.id] ?? {}), removed: edit?.removed.includes(o.id) ?? false }));
  placements.set(id, { state, mode, value }); return value;
}
export const obstacleAt = (id: string, point: Position, state?: FieldObstacleState, mode: ObstacleMode = "classic") =>
  placedObstacles(id, state, mode).find(o => !o.removed && samePoint(o, point));

const maskedZones = new WeakMap<SafariZoneDefinition, { state?: FieldObstacleState; value: SafariZoneDefinition }>();
export function obstacleZone(zone: SafariZoneDefinition, state?: FieldObstacleState): SafariZoneDefinition {
  const objects = placedObstacles(zone.id, state);
  if (!objects.some(o => !o.removed)) return zone;
  const cached = maskedZones.get(zone);
  if (cached && cached.state === state) return cached.value;
  const rows = zone.map.map(row => [...row]);
  for (const o of objects) if (!o.removed) rows[o.y][o.x] = "#";
  const value = { ...zone, map: rows.map(row => row.join("")) };
  maskedZones.set(zone, { state, value }); return value;
}

const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
/** Invalid additive edits reset independently; never discard a catch or SQL draft. */
export function sanitizeObstacles(value: unknown, floor: (id: string, p: Position) => boolean): FieldObstacleState | undefined {
  if (!record(value) || value.version !== 1 || !record(value.maps)) return undefined;
  const valid: Record<string, ObstacleEdit> = {};
  for (const [id, raw] of Object.entries(value.maps)) {
    const map = obstacleMap(id);
    if (!map || !record(raw) || raw.revision !== map.revision || !Array.isArray(raw.removed) || !record(raw.boulders)
      || raw.removed.length > map.obstacles.length || new Set(raw.removed).size !== raw.removed.length
      || raw.removed.some(key => !map.obstacles.some(o => o.id === key && o.kind !== "strength"))) continue;
    const boulders: Record<string, Position> = {};
    let invalid = false;
    for (const [key, p] of Object.entries(raw.boulders)) {
      if (!map.obstacles.some(o => o.id === key && o.kind === "strength") || !record(p) || !Number.isSafeInteger(p.x) || !Number.isSafeInteger(p.y)) { invalid = true; break; }
      const point = { x: Number(p.x), y: Number(p.y) };
      if (!floor(id, point) || map.reserved.some(r => samePoint(r, point))) { invalid = true; break; }
      boulders[key] = point;
    }
    const removed = raw.removed as string[];
    const occupied = map.obstacles.filter(o => !removed.includes(o.id)).map(o => boulders[o.id] ?? o).map(p => `${p.x},${p.y}`);
    if (invalid || new Set(occupied).size !== occupied.length) continue;
    valid[id] = { revision: map.revision, removed: raw.removed as string[], boulders };
  }
  return { version: 1, maps: valid };
}
export function validObstacleState(value: unknown, floor: (id: string, p: Position) => boolean): value is FieldObstacleState {
  const parsed = sanitizeObstacles(value, floor);
  return !!parsed && record(value) && record(value.maps) && Object.keys(parsed.maps).length === Object.keys(value.maps).length;
}
