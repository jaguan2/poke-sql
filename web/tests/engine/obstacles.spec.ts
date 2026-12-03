import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { createSafariSession, walkSafari, restoreSafariSession, changeSafariZone } from '../../src/features/safari/model';
import { applyObstacleCommand } from '../../src/features/safari/obstacle-model';
import { obstacleAt, obstacleMap, obstacleZone, sanitizeObstacles } from '../../src/features/safari/obstacles';
import { obstacleFloor } from '../../src/features/safari/obstacle-model';
import { zoneById } from '../../src/features/safari/zones';
import { obstacleTerrain, parseTerrain } from '../../src/features/safari/world/terrain';
import { canStand } from '../../src/features/safari/world/physics';

test('Cut blocks Classic walking, clears once without costs, and survives reload and travel', () => {
  const session = { ...createSafariSession('viridian-city'), position: { x: 11, y: 25 }, direction: 'up' as const, bag: { repelSteps: 90, charmEnabled: false } };
  const object = obstacleAt(session.zoneId, { x: 11, y: 24 })!;
  expect(object.kind).toBe('cut');
  const blocked = walkSafari(session, 'up', 1, 0, 'blocked'); expect(blocked.position).toEqual(session.position); expect(blocked.steps).toBe(0);
  const command = { type: 'clear' as const, mapId: session.zoneId, id: object.id, at: object, direction: session.direction };
  const cleared = applyObstacleCommand(session, command).session;
  expect(cleared.bag).toEqual(session.bag); expect(cleared.catches).toBe(0); expect(cleared.steps).toBe(0);
  expect(applyObstacleCommand(cleared, command).session).toBe(cleared);
  expect(walkSafari(cleared, 'up', 1, 0, 'open').position).toEqual({ x: 11, y: 24 });
  expect(obstacleAt(session.zoneId, object, restoreSafariSession(cleared)!.fieldObstacles)).toBeUndefined();
  const back = changeSafariZone(changeSafariZone(cleared, 'pallet-town'), 'viridian-city');
  expect(back.fieldObstacles).toEqual(cleared.fieldObstacles);
  expect(zoneById(session.zoneId).map[24][11]).toBe('.');
});

test('Smooth feet collision uses the same cleared Cut state as Classic without changing the cached map', () => {
  const data = JSON.parse(readFileSync('public/safari/worlds/kanto/viridian-city.world.json', 'utf8'));
  const terrain = parseTerrain(data, 'viridian-city', data.width, data.height), point = { x: 11, y: 24 };
  const masked = obstacleTerrain(terrain);
  expect(canStand(new Map([[masked.id, masked]]), masked.id, point, 'walking', 3)).toBe(false);
  const session = { ...createSafariSession('viridian-city'), position: { x: 11, y: 25 }, direction: 'up' as const };
  const object = obstacleAt(session.zoneId, point)!;
  const cleared = applyObstacleCommand(session, { type: 'clear', mapId: session.zoneId, id: object.id, at: point, direction: 'up' }).session;
  const open = obstacleTerrain(terrain, cleared.fieldObstacles);
  expect(canStand(new Map([[open.id, open]]), open.id, point, 'walking', 3)).toBe(true);
  expect(terrain.blockers).toBeUndefined(); expect(obstacleZone(zoneById(session.zoneId), cleared.fieldObstacles).map[24][11]).toBe('.');
});

test('Rock Smash clears only the designated rock and rejects remote, wrong-facing and encounter actions', () => {
  const session = { ...createSafariSession('rusturf-tunnel'), position: { x: 23, y: 5 }, direction: 'right' as const };
  const rock = obstacleAt(session.zoneId, { x: 24, y: 5 })!; expect(rock.kind).toBe('smash');
  const command = { type: 'clear' as const, mapId: session.zoneId, id: rock.id, at: rock, direction: session.direction };
  expect(applyObstacleCommand({ ...session, position: { x: 10, y: 5 } }, command).session.fieldObstacles).toBeUndefined();
  expect(applyObstacleCommand({ ...session, direction: 'down' }, command).session.fieldObstacles).toBeUndefined();
  const busy = { ...session, encounter: { id: 'busy', pokemonId: 293, assignmentId: 'field-notes' as const, attempts: 0, outcome: 'active' as const, fleeAfter: null } };
  expect(applyObstacleCommand(busy, command).session).toBe(busy);
  const cleared = applyObstacleCommand(session, command).session;
  expect(obstacleAt(session.zoneId, rock, cleared.fieldObstacles)).toBeUndefined();
  expect(obstacleAt(session.zoneId, { x: 24, y: 4 }, cleared.fieldObstacles)?.kind).toBe('smash');
});

test('fractional Smooth approach positions can use the same facing action shown by the viewport', () => {
  const session = { ...createSafariSession('viridian-city'), position: { x: 11, y: 25 }, direction: 'up' as const,
    exploration: { enabled: true, mapId: 'viridian-city', x: 11.45, y: 25.45, direction: 'up' as const, mode: 'walking' as const, autoSurf: false } };
  const object = obstacleAt(session.zoneId, { x: 11, y: 24 })!;
  expect(applyObstacleCommand(session, { type: 'clear', mapId: session.zoneId, at: object, id: object.id, direction: 'up' }).session.fieldObstacles).toBeDefined();
});

test('Strength pushes one tile, rejects walls and stale commands, and resets without covering the player', () => {
  let session = { ...createSafariSession('slowpoke-well-b1f'), position: { x: 4, y: 2 }, direction: 'left' as const };
  const boulder = obstacleAt(session.zoneId, { x: 3, y: 2 })!; expect(boulder.kind).toBe('strength');
  const command = { type: 'push' as const, mapId: session.zoneId, id: boulder.id, at: boulder, direction: session.direction };
  const moved = applyObstacleCommand(session, command).session;
  expect(obstacleAt(session.zoneId, { x: 2, y: 2 }, moved.fieldObstacles)?.id).toBe(boulder.id);
  expect(applyObstacleCommand(moved, command).session).toBe(moved);
  const beside = { ...moved, position: { x: 3, y: 2 } };
  expect(applyObstacleCommand(beside, { ...command, at: { x: 2, y: 2 } }).session).toBe(beside);
  const reset = applyObstacleCommand(beside, { type: 'reset', mapId: session.zoneId }).session;
  expect(reset.position).toEqual(zoneById(session.zoneId).start); expect(reset.catches).toBe(0);
  expect(obstacleAt(session.zoneId, { x: 3, y: 2 }, reset.fieldObstacles)?.id).toBe(boulder.id);
});

test('corrupt and stale obstacle edits preserve the expedition and draft, and old players inside new objects relocate safely', () => {
  const original = { ...createSafariSession('viridian-city'), position: { x: 11, y: 24 }, draft: 'SELECT 42;', catches: 3 };
  const old = restoreSafariSession(original)!;
  expect(old.position).toEqual(zoneById(original.zoneId).start); expect(old.draft).toBe(original.draft); expect(old.catches).toBe(3);
  const broken = { ...original, fieldObstacles: { version: 1, maps: { 'viridian-city': { revision: 'obsolete', removed: ['wall'], boulders: {} } } } };
  const restored = restoreSafariSession(broken)!;
  expect(restored.draft).toBe(original.draft); expect(restored.fieldObstaclesBackup).toEqual(broken.fieldObstacles);
  expect(restored.fieldObstacles?.maps).toEqual({});
  const map = obstacleMap('slowpoke-well-b1f')!, boulder = map.obstacles.find(o => o.kind === 'strength')!;
  expect(sanitizeObstacles({ version: 1, maps: { 'slowpoke-well-b1f': { revision: map.revision, removed: [], boulders: { [boulder.id]: { x: -1, y: 2 } } } } }, obstacleFloor)?.maps).toEqual({});
});
