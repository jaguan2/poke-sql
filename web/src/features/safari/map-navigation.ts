import { DIRECTION_STEP, isRegionLocation, regionTravel } from "./regions";
import type { SafariZoneDefinition, Position, Direction } from "./zones";

export const tileAt = (zone: SafariZoneDefinition, position: Position): string | undefined => zone.map[position.y]?.[position.x];
const isIce = (tile: string | undefined) => tile === "i" || tile === "I";
export const isEncounterTile = (tile: string | undefined) => tile === "g" || tile === "I";
export const hasIce = (zone: SafariZoneDefinition) => zone.map.some(row => /[iI]/.test(row));
export function routeCamera(zone: SafariZoneDefinition, position: Position) {
  const width = Math.min(isRegionLocation(zone.id) ? 20 : 15, zone.map[0].length), height = Math.min(isRegionLocation(zone.id) ? 13 : 10, zone.map.length);
  return { width, height,
    x: Math.max(0, Math.min(position.x - Math.floor(width / 2), zone.map[0].length - width)),
    y: Math.max(0, Math.min(position.y - Math.floor(height / 2), zone.map.length - height)) };
}
interface PatchIndex {
  map: readonly string[]; tiles: Position[]; icy: boolean;
  reachable?: { from: Position; tiles: Position[] };
}
// One last-position result per immutable layout. Rendering and movement share
// it without retaining a growing history of player coordinates.
const patchIndexes = new WeakMap<SafariZoneDefinition, PatchIndex>();

/** A stable reachable hotspot, preserving row order and the saved catch offset. */
export function rustlingPatch(zone: SafariZoneDefinition, catches: number, position: Position = zone.start): Position | null {
  let index = patchIndexes.get(zone);
  if (!index || index.map !== zone.map) {
    index = { map: zone.map, icy: hasIce(zone), tiles: zone.map.flatMap((row, y) =>
      [...row].flatMap((tile, x) => isEncounterTile(tile) ? [{ x, y }] : [])) };
    patchIndexes.set(zone, index);
  }
  if (!index.tiles.length) return null;
  let grass = index.tiles;
  // Ledges and ice are directional. Recompute on position changes, rather than
  // treating the entire connected-looking area as mutually reachable.
  if (isRegionLocation(zone.id) || index.icy) {
    let cached = index.reachable;
    if (!cached || cached.from.x !== position.x || cached.from.y !== position.y) {
      const reachable = new Set([`${position.x},${position.y}`]), queue = [position];
      for (const point of queue) for (const direction of ["up", "down", "left", "right"] as const) {
        if (regionTravel(zone.id, point, direction)) continue;
        const next = movePosition(zone, point, direction), key = `${next.x},${next.y}`;
        if (!reachable.has(key)) { reachable.add(key); queue.push(next); }
      }
      cached = { from: { ...position }, tiles: index.tiles.filter(tile => reachable.has(`${tile.x},${tile.y}`)) };
      index.reachable = cached;
    }
    grass = cached.tiles;
  }
  if (!grass.length) return null;
  const start = Math.max(0, grass.findIndex(tile => tile.x === zone.rustle.x && tile.y === zone.rustle.y));
  return { ...grass[(start + (catches % grass.length) * 17) % grass.length] };
}
// Crystal's native ledge low bits (0-7) mark walkable floor: jump from the
// current cell. Advance ledges (><^v) instead jump across the next cell.
const FLOOR_LEDGES: Readonly<Record<string, readonly Direction[]>> = {
  "0": ["right"], "1": ["left"], "2": ["up"], "3": ["down"],
  "4": ["right", "down"], "5": ["left", "down"], "6": ["up", "right"], "7": ["up", "left"],
};
const WALKABLE_TILES = [".", "g", "i", "I", "S", "U", ...Object.keys(FLOOR_LEDGES)];
export const isWalkable = (zone: SafariZoneDefinition, position: Position): boolean => WALKABLE_TILES.includes(tileAt(zone, position) ?? "");
function stepPosition(zone: SafariZoneDefinition, position: Position, direction: Direction): Position {
  const delta = DIRECTION_STEP[direction];
  let next = { x: position.x + delta.x, y: position.y + delta.y };
  // U is walkable beside a wall on its north edge; crossing that edge is blocked.
  if (direction === "up" && tileAt(zone, position) === "U" || direction === "down" && tileAt(zone, next) === "U") return position;
  if (FLOOR_LEDGES[tileAt(zone, position) ?? ""]?.includes(direction)) next = { x: next.x + delta.x, y: next.y + delta.y };
  if (tileAt(zone, next) === { up: "^", down: "v", left: "<", right: ">" }[direction]) {
    next = { x: next.x + delta.x, y: next.y + delta.y };
  }
  return isWalkable(zone, next) ? next : position;
}

export function resolveMovement(zone: SafariZoneDefinition, from: Position, direction: Direction) {
  let position = stepPosition(zone, from, direction);
  let steps = position === from ? 0 : 1;
  while (steps > 0 && isIce(tileAt(zone, position)) && !regionTravel(zone.id, position, direction)) {
    const next = stepPosition(zone, position, direction);
    if (next === position) break;
    position = next;
    steps++;
  }
  return { position, steps };
}

export const movePosition = (zone: SafariZoneDefinition, from: Position, direction: Direction) =>
  resolveMovement(zone, from, direction).position;
