import { surfSurface } from "../../src/features/safari/classic-surf";
import { createSafariSession } from '../../src/features/safari/model';
import { regionTravel } from '../../src/features/safari/regions';
import { isWalkable, movePosition, zoneById, type Direction, type Position, type ZoneId } from '../../src/features/safari/zones';
import { expect, type Page } from '@playwright/test';
import { obstacleZone, type FieldObstacleState } from '../../src/features/safari/obstacles';

/** Landing must finish before walking or selecting another destination. */
export async function waitForFlight(page: Page) {
  await expect(page.getByRole('dialog', { name: 'Eon Flute flight', exact: true })).toHaveCount(0, { timeout: 15000 });
}

/** Follow the game's Catch command before editing or submitting encounter SQL. */
export async function openSafariQuery(page: Page) {
  if (await page.locator('.safari-assignment').isVisible()) return;
  const commands = page.getByRole('group', { name: 'Encounter commands', exact: true });
  await commands.waitFor();
  if (await page.locator('.safari-assignment').isVisible()) return;
  const catchChoice = commands.getByRole('button', { name: 'Catch Pokémon', exact: true });
  if (await catchChoice.isVisible()) await catchChoice.click();
  await page.locator('.safari-assignment').waitFor();
}

export function nearSafariGrass(zoneId: ZoneId = 'forest') {
  const zone = zoneById(zoneId);
  return { ...createSafariSession(zoneId), position: { x: zone.rustle.x + 1, y: zone.rustle.y } };
}

export function regionJourney(id: ZoneId, position: Position, destination: ZoneId, fields?: FieldObstacleState,
  options: { surf?: boolean; access?: (id: ZoneId) => boolean; stopAtDestination?: boolean } = {}) {
  const token = (map: ZoneId, at: Position) => `${map}:${at.x},${at.y}`;
  const origin = token(id, position);
  const queue: { id: ZoneId; position: Position; key: string }[] = [{ id, position, key: origin }];
  const seen = new Set([origin]), parents = new Map<string, { from: string; direction: Direction }>();
  const zones = new Map<ZoneId, ReturnType<typeof obstacleZone>>();
  const zone = (map: ZoneId) => {
    if (!zones.has(map)) { const value = obstacleZone(zoneById(map), fields); zones.set(map, options.surf ? surfSurface(value) : value); }
    return zones.get(map)!;
  };
  let target: string | undefined;
  for (let i = 0; i < queue.length; i++) {
    const point = queue[i];
    if (point.id === destination && !target) { target = point.key; if (options.stopAtDestination) break; }
    for (const direction of ['up', 'down', 'left', 'right'] as const) {
      const portal = regionTravel(point.id, point.position, direction), nextId = portal?.to ?? point.id;
      if (options.access && !options.access(nextId)) continue;
      const at = portal?.arrival ?? movePosition(zone(nextId), point.position, direction);
      const next = token(nextId, at);
      if (!seen.has(next) && isWalkable(zone(nextId), at)) {
        seen.add(next); parents.set(next, { from: point.key, direction }); queue.push({ id: nextId, position: at, key: next });
      }
    }
  }
  let path: Direction[] | undefined;
  if (target) { path = []; for (let point = target; point !== origin;) { const parent = parents.get(point)!; path.push(parent.direction); point = parent.from; } path.reverse(); }
  return { seen, locations: [...new Set(queue.map(p => p.id))].sort(), path };
}

export function routePath(zoneId: ZoneId, from: Position, to: Position): Direction[] {
  const zone = obstacleZone(zoneById(zoneId));
  const seen = new Set([`${from.x},${from.y}`]);
  const queue = [{ position: from, path: [] as Direction[] }];
  for (const entry of queue) {
    if (entry.position.x === to.x && entry.position.y === to.y) return entry.path;
    for (const direction of ['up', 'left', 'down', 'right'] as const) {
      if (regionTravel(zoneId, entry.position, direction)) continue;
      const position = movePosition(zone, entry.position, direction);
      const key = `${position.x},${position.y}`;
      if (isWalkable(zone, position) && !seen.has(key)) {
        seen.add(key); queue.push({ position, path: [...entry.path, direction] });
      }
    }
  }
  throw new Error(`No walking route from ${JSON.stringify(from)} to ${JSON.stringify(to)} in ${zoneId}`);
}
