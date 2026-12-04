import { fieldPath } from "../fixtures/field-path";
import { movePosition } from "../../src/features/safari/zones";
import { surfSurface } from "../../src/features/safari/classic-surf";
import { test, expect } from '@playwright/test';
import initSqlJs from 'sql.js';
import { readFileSync } from 'node:fs';
import { HOENN_LOCATIONS, regionPortals, regionTravel, DIRECTION_STEP } from '../../src/features/safari/regions';
import { adventureAccess, adventureAssignment, canStartTask, fieldUnlocked, HOENN_MAIN_TASKS, nextAdventureTask, taskLocations, taskPokemon } from '../../src/features/safari/adventure';
import { adventureRoute } from '../../src/features/safari/adventure-route';
import { checkSafariQuery } from '../../src/features/safari/assignments';
import { createSafariSession, changeSafariZone, isSafariSession, recordSafariReply, restoreSafariSession, setAdventureMode, setExplorationMode, startAdventureTask, traverseClassic, walkSafari } from '../../src/features/safari/model';
import { isWater } from '../../src/features/safari/classic-surf';
import { HOENN_STORY, isHoennTask } from '../../src/features/safari/hoenn-story';
import { isWalkable, zoneById, type ZoneId } from '../../src/features/safari/zones';
import { obstacleAt, type FieldObstacleState } from '../../src/features/safari/obstacles';
import { applyObstacleCommand } from '../../src/features/safari/obstacle-model';
const placedStrength = (s: SafariSession) => (obstacles.maps as Record<string, { obstacles: { kind: string }[] }>)[s.zoneId]?.obstacles.some(o => o.kind === 'strength');
import obstacles from '../../src/features/safari/field-obstacles.json' with { type: 'json' };
import { type AdventureTask, HOENN_TASKS, HOENN_GYM_TASKS, HOENN_OPTIONAL_TASKS, adventureRewardId, isActivityReward } from '../../src/shared/pokemon/activity';
import type { SafariSession } from '../../src/features/safari/types';
import { regionJourney } from '../fixtures/safari';
import { useBagItem } from '../../src/features/safari/bag-model';

function clearedTrees(): FieldObstacleState {
  return { version: 1, maps: Object.fromEntries(Object.entries(obstacles.maps).map(([id, map]) => [id, { revision: map.revision, removed: map.obstacles.map(o => o.id), boulders: {} }])) };
}

test('all 209 Hoenn locations have safe spawns, valid native arrivals and connected land/Surf geography', () => {
  test.setTimeout(60000);
  expect(HOENN_LOCATIONS).toHaveLength(209);
  const journey = regionJourney('littleroot-town', zoneById('littleroot-town').start, 'ever-grande-city-hall-of-fame', clearedTrees(), { surf: true });
  expect(journey.locations).toEqual(HOENN_LOCATIONS.map(z => z.id).sort());
  for (const zone of HOENN_LOCATIONS) {
    expect(isSafariSession(createSafariSession(zone.id)), zone.id).toBe(true);
    for (const portal of regionPortals(zone.id)) {
      expect(isWalkable(zoneById(portal.to), portal.arrival) || isWater(zoneById(portal.to), portal.arrival)).toBe(true);
      expect(journey.seen.has(`${portal.to}:${portal.arrival.x},${portal.arrival.y}`), `${zone.id} → ${portal.to}`).toBe(true);
    }
  }
});

test('every authored Hoenn task grades and restores, while generic lookups and early story access fail', async () => {
  const SQL = await initSqlJs(), db = new SQL.Database(readFileSync('public/pokemon.sqlite'));
  const completed: AdventureTask[] = ['oak', 'viridian', 'forest', 'pewter', 'moon', 'cerulean'];
  try {
    for (const [task, story] of Object.entries(HOENN_STORY)) {
      const kind = task as keyof typeof HOENN_STORY, zone = zoneById(story.location as ZoneId);
      const session: SafariSession = { ...createSafariSession(zone.id), adventure: { version: 1, active: true, starterId: 1, hoennStarterId: 252, completed: [...completed] } };
      if (story.optional) session.adventure!.completed = ['oak', 'viridian', 'forest', 'pewter', 'moon', 'cerulean', ...HOENN_MAIN_TASKS];
      if (kind !== 'hoenn-birch') expect(canStartTask({ ...session, adventure: { ...session.adventure!, completed: [] } }, kind)).toBe(false);
      expect(canStartTask(session, kind), task).toBe(true);
      const encounter = { ...startAdventureTask(session, kind, kind === 'hoenn-birch' ? 252 : undefined), draft: '-- unfinished challenge' };
      expect(restoreSafariSession(JSON.parse(JSON.stringify(encounter)))).toEqual(encounter);
      const reply = checkSafariQuery(db, story.sql, story.pokemon.id, `adventure-${kind}`);
      expect(reply.passed, task).toBe(true);
      expect(checkSafariQuery(db, `SELECT * FROM pokedex WHERE id=${story.pokemon.id}`, story.pokemon.id, `adventure-${kind}`).passed).toBe(false);
      expect(recordSafariReply(encounter, encounter.encounter!.id, reply, '2026-12-04T12:00:00.000Z').adventure?.completed).toContain(kind);
      if (!story.optional) completed.push(kind);
    }
    expect(HOENN_GYM_TASKS).toHaveLength(8);
    expect(HOENN_MAIN_TASKS).toHaveLength(32);
    expect(HOENN_OPTIONAL_TASKS).toHaveLength(9);
    expect(HOENN_TASKS).toHaveLength(41);
  } finally { db.close(); }
});

test('the actual main quest can be walked from Birch through the League and Hall of Fame with native field actions, Surf and a return flight', async () => {
  test.setTimeout(180000);
  const SQL = await initSqlJs(), db = new SQL.Database(readFileSync('public/pokemon.sqlite'));
  let session: SafariSession = { ...createSafariSession('littleroot-town'), adventure: { version: 1, active: true, starterId: 1, completed: ['oak', 'viridian', 'forest', 'pewter', 'moon', 'cerulean'] }, bag: { repelSteps: 250, charmEnabled: false } };
  let sawSurf = false, cuts = 0, pushes = 0;
  const travel = (destination: ZoneId) => {
    let crossings = 0;
    while (session.zoneId !== destination) {
    if (++crossings > 500) throw new Error(`Too many crossings to ${destination}`);
    let planned: FieldObstacleState | undefined = session.fieldObstacles;
    if (fieldUnlocked(session, 'cut')) {
      const maps = { ...(planned?.maps ?? {}) };
      for (const [id, entry] of Object.entries(obstacles.maps)) {
        const trees = entry.obstacles.map(o => o.id);
        if (trees.length) maps[id] = { revision: entry.revision, removed: [...new Set([...(maps[id]?.removed ?? []), ...trees])], boulders: maps[id]?.boulders ?? {} };
      }
      planned = { version: 1, maps };
    }
    const path = regionJourney(session.zoneId, session.position, destination, planned, { surf: fieldUnlocked(session, 'surf'), access: id => adventureAccess(session, id), stopAtDestination: true }).path;
    expect(path, `No route from ${session.zoneId} to ${destination}`).toBeDefined();
    let at = session.position, limit = 0, exit;
    for (const direction of path!) {
      limit++; exit = regionTravel(session.zoneId, at, direction); if (exit) break;
      at = movePosition(surfSurface(zoneById(session.zoneId)), at, direction);
    }
    expect(exit).toBeDefined();
    const directions = placedStrength(session) ? fieldPath(session, exit!) : path!.slice(0, limit);
    for (const [i, direction] of directions.entries()) {

      if (session.bag!.repelSteps === 0) session = { ...session, bag: useBagItem(session.bag!, session.catches, 'max-repel') };
      session = { ...session, direction };
      const delta = DIRECTION_STEP[direction], tile = { x: session.position.x + delta.x, y: session.position.y + delta.y };
      const object = obstacleAt(session.zoneId, tile, session.fieldObstacles);
      if (object) {
        const reply = applyObstacleCommand(session, { type: object.kind === 'strength' ? 'push' : 'clear', mapId: session.zoneId, id: object.id, at: tile, direction });
        expect(reply.session, `${object.kind} at ${session.zoneId}:${tile.x},${tile.y}`).not.toBe(session);
        session = reply.session; if (object.kind === 'cut') cuts++; if (object.kind === 'strength') pushes++;
      }
      const portal = regionTravel(session.zoneId, session.position, direction), target = portal?.arrival ?? tile;
      if (session.fieldMode !== 'surfing' && isWater(zoneById(portal?.to ?? session.zoneId), target)) {
        const previous = session.steps; session = traverseClassic(session, `surf-${i}`); expect(session.steps).toBe(previous + 1); sawSurf = true;
      } else session = walkSafari(session, direction, 1, 0, `walk-${i}`);
      expect(session.encounter).toBeNull();
      expect(isSafariSession(session)).toBe(true);
    }
    }
    expect(session.zoneId).toBe(destination);
  };
  try {
    for (const task of HOENN_MAIN_TASKS) {
      expect(nextAdventureTask(session)).toBe(task);
      if (task === 'hoenn-juan') {
        const steps = session.steps, catches = session.catches;
        session = changeSafariZone(session, 'sootopolis-city');
        expect(session.zoneId).toBe('sootopolis-city'); expect(session.steps).toBe(steps); expect(session.catches).toBe(catches);
      }
      travel(taskLocations[task]);
      expect(canStartTask(session, task), task).toBe(true);
      session = startAdventureTask(session, task, task === 'hoenn-birch' ? 252 : undefined);
      const pokemon = task === 'hoenn-birch' ? { id: 252, name: 'Treecko' } : taskPokemon[task];
      const reply = checkSafariQuery(db, adventureAssignment(`adventure-${task}`, pokemon).sql, pokemon.id, `adventure-${task}`);
      session = recordSafariReply(session, session.encounter!.id, reply, '2026-12-04T12:00:00.000Z');
      expect(session.encounter?.outcome).toBe('caught');
      session = { ...session, encounter: null, draft: '', grassSteps: 0 };
    }
    expect(sawSurf).toBe(true); expect(pushes).toBeGreaterThan(0);
    expect(adventureRoute(session)?.next).toBe('ever-grande-city-hall-of-fame');
    travel('ever-grande-city-hall-of-fame');
    expect(nextAdventureTask(session)).toBeUndefined();
    expect(session.adventure?.completed).not.toContain('hoenn-rayquaza');
    expect(restoreSafariSession(JSON.parse(JSON.stringify(session)))).toEqual(session);
  } finally { db.close(); }
});

