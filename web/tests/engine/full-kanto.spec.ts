import { test, expect } from '@playwright/test';
import initSqlJs from 'sql.js';
import { readFileSync } from 'node:fs';
import { KANTO_LOCATIONS, regionPortals, regionTravel, DIRECTION_STEP } from '../../src/features/safari/regions';
import { adventureAccess, adventureAssignment, canStartTask, fieldUnlocked, MAIN_ADVENTURE_TASKS, nextAdventureTask, taskLocations, taskPokemon } from '../../src/features/safari/adventure';
import { adventureRoute } from '../../src/features/safari/adventure-route';
import { checkSafariQuery } from '../../src/features/safari/assignments';
import { createSafariSession, enterSafariDoor, isSafariSession, recordSafariReply, restoreSafariSession, setAdventureMode, setExplorationMode, startAdventureTask, traverseClassic, walkSafari } from '../../src/features/safari/model';
import { isWater } from '../../src/features/safari/classic-surf';
import { KANTO_STORY, isStoryTask } from '../../src/features/safari/kanto-story';
import { isWalkable, zoneById, type ZoneId } from '../../src/features/safari/zones';
import { obstacleAt, type FieldObstacleState } from '../../src/features/safari/obstacles';
import { applyObstacleCommand } from '../../src/features/safari/obstacle-model';
import obstacles from '../../src/features/safari/field-obstacles.json' with { type: 'json' };
import { KANTO_TASKS, GYM_TASKS, OPTIONAL_ADVENTURE_TASKS, adventureRewardId, isActivityReward } from '../../src/shared/pokemon/activity';
import type { SafariSession } from '../../src/features/safari/types';
import { regionJourney } from '../fixtures/safari';
import { useBagItem } from '../../src/features/safari/bag-model';

function clearedTrees(): FieldObstacleState {
  return { version: 1, maps: Object.fromEntries(Object.entries(obstacles.maps).map(([id, map]) => [id, { revision: map.revision, removed: map.obstacles.filter(o => o.kind === 'cut').map(o => o.id), boulders: {} }])) };
}

test('all 155 Kanto locations have safe spawns, valid native arrivals and connected land/Surf geography', () => {
  test.setTimeout(60000);
  expect(KANTO_LOCATIONS).toHaveLength(155);
  const journey = regionJourney('pallet-town', zoneById('pallet-town').start, 'hall-of-fame', clearedTrees(), { surf: true });
  expect(journey.locations).toEqual(KANTO_LOCATIONS.map(z => z.id).sort());
  for (const zone of KANTO_LOCATIONS) {
    expect(isSafariSession(createSafariSession(zone.id)), zone.id).toBe(true);
    for (const portal of regionPortals(zone.id)) {
      expect(isWalkable(zoneById(portal.to), portal.arrival) || isWater(zoneById(portal.to), portal.arrival)).toBe(true);
      expect(journey.seen.has(`${portal.to}:${portal.arrival.x},${portal.arrival.y}`), `${zone.id} → ${portal.to}`).toBe(true);
    }
  }
});

test('every authored Kanto task grades and restores, while generic lookups and early story access fail', async () => {
  const SQL = await initSqlJs(), db = new SQL.Database(readFileSync('public/pokemon.sqlite'));
  const completed = MAIN_ADVENTURE_TASKS.slice(0, 6);
  try {
    for (const [task, story] of Object.entries(KANTO_STORY)) {
      const kind = task as keyof typeof KANTO_STORY, zone = zoneById(story.location as ZoneId);
      const session: SafariSession = { ...createSafariSession(zone.id), adventure: { version: 1, active: true, starterId: 1, completed: [...completed] } };
      if (story.optional) session.adventure!.completed = [...MAIN_ADVENTURE_TASKS];
      expect(canStartTask({ ...session, adventure: { ...session.adventure!, completed: [] } }, kind)).toBe(false);
      expect(canStartTask(session, kind), task).toBe(true);
      const encounter = { ...startAdventureTask(session, kind), draft: '-- unfinished challenge' };
      expect(restoreSafariSession(JSON.parse(JSON.stringify(encounter)))).toEqual(encounter);
      const reply = checkSafariQuery(db, story.sql, story.pokemon.id, `adventure-${kind}`);
      expect(reply.passed, task).toBe(true);
      expect(checkSafariQuery(db, `SELECT * FROM pokedex WHERE id=${story.pokemon.id}`, story.pokemon.id, `adventure-${kind}`).passed).toBe(false);
      expect(recordSafariReply(encounter, encounter.encounter!.id, reply, '2026-12-04T12:00:00.000Z').adventure?.completed).toContain(kind);
      if (!story.optional) completed.push(kind);
    }
    expect(GYM_TASKS).toHaveLength(8);
    expect(MAIN_ADVENTURE_TASKS).toHaveLength(26);
    expect(OPTIONAL_ADVENTURE_TASKS).toHaveLength(5);
    expect(KANTO_TASKS).toHaveLength(31);
  } finally { db.close(); }
});

test('the actual main quest can be walked from Oak through the League and Hall of Fame with native Cut and Surf actions', async () => {
  test.setTimeout(90000);
  const SQL = await initSqlJs(), db = new SQL.Database(readFileSync('public/pokemon.sqlite'));
  let session = { ...setAdventureMode(createSafariSession(), true), bag: { repelSteps: 250, charmEnabled: false } };
  let sawSurf = false, cuts = 0;
  const travel = (destination: ZoneId) => {
    let planned: FieldObstacleState | undefined = session.fieldObstacles;
    if (fieldUnlocked(session, 'cut')) {
      const maps = { ...(planned?.maps ?? {}) };
      for (const [id, entry] of Object.entries(obstacles.maps)) {
        const trees = entry.obstacles.filter(o => o.kind === 'cut').map(o => o.id);
        if (trees.length) maps[id] = { revision: entry.revision, removed: [...new Set([...(maps[id]?.removed ?? []), ...trees])], boulders: maps[id]?.boulders ?? {} };
      }
      planned = { version: 1, maps };
    }
    const path = regionJourney(session.zoneId, session.position, destination, planned, { surf: fieldUnlocked(session, 'surf'), access: id => adventureAccess(session, id), stopAtDestination: true }).path;
    expect(path, `No route from ${session.zoneId} to ${destination}`).toBeDefined();
    let previousZone: ZoneId | undefined;
    for (const [i, direction] of path!.entries()) {
      if (session.zoneId !== previousZone) {
        previousZone = session.zoneId;
        expect.soft(adventureRoute(session), `Missing exit from ${session.zoneId} toward ${destination}`).toBeDefined();
      }
      if (session.bag.repelSteps === 0) session = { ...session, bag: useBagItem(session.bag, session.catches, 'max-repel') };
      session = { ...session, direction };
      const delta = DIRECTION_STEP[direction], tile = { x: session.position.x + delta.x, y: session.position.y + delta.y };
      const object = obstacleAt(session.zoneId, tile, session.fieldObstacles);
      if (object) {
        const reply = applyObstacleCommand(session, { type: object.kind === 'strength' ? 'push' : 'clear', mapId: session.zoneId, id: object.id, at: tile, direction });
        expect(reply.session, `${object.kind} at ${session.zoneId}:${tile.x},${tile.y}`).not.toBe(session);
        session = reply.session; if (object.kind === 'cut') cuts++;
      }
      const portal = regionTravel(session.zoneId, session.position, direction), target = portal?.arrival ?? tile;
      if (session.fieldMode !== 'surfing' && isWater(zoneById(portal?.to ?? session.zoneId), target)) {
        const previous = session.steps; session = traverseClassic(session, `surf-${i}`); expect(session.steps).toBe(previous + 1); sawSurf = true;
      } else session = walkSafari(session, direction, 1, 0, `walk-${i}`);
      expect(session.encounter).toBeNull();
      expect(isSafariSession(session)).toBe(true);
    }
    expect(session.zoneId).toBe(destination);
  };
  try {
    for (const task of MAIN_ADVENTURE_TASKS) {
      expect(nextAdventureTask(session)).toBe(task);
      travel(taskLocations[task]);
      expect(canStartTask(session, task), task).toBe(true);
      session = startAdventureTask(session, task, task === 'oak' ? 1 : undefined);
      const pokemon = task === 'oak' ? { id: 1, name: 'Bulbasaur' } : taskPokemon[task];
      const reply = checkSafariQuery(db, adventureAssignment(`adventure-${task}`, pokemon).sql, pokemon.id, `adventure-${task}`);
      session = recordSafariReply(session, session.encounter!.id, reply, '2026-12-04T12:00:00.000Z');
      expect(session.encounter?.outcome).toBe('caught');
      session = { ...session, encounter: null, draft: '', grassSteps: 0 };
    }
    expect(sawSurf).toBe(true); expect(cuts).toBeGreaterThan(0);
    expect(adventureRoute(session)?.next).toBe('hall-of-fame');
    travel('hall-of-fame');
    expect(nextAdventureTask(session)).toBeUndefined();
    expect(session.adventure?.completed).not.toContain('mewtwo');
    expect(restoreSafariSession(JSON.parse(JSON.stringify(session)))).toEqual(session);
  } finally { db.close(); }
});

test('Surf saves survive Classic/Smooth switches, native doors cannot skip gates, and Hall snapshots validate', () => {
  const full = { ...createSafariSession('pallet-town'), adventure: { version: 1 as const, active: true, starterId: 1, completed: [...MAIN_ADVENTURE_TASKS] } };
  const shore = { ...full, position: { x: 8, y: 16 }, direction: 'down' as const };
  const water = traverseClassic(shore, 'mount');
  expect(water.fieldMode).toBe('surfing');
  expect(restoreSafariSession(JSON.parse(JSON.stringify(water)))).toEqual(water);
  const smooth = setExplorationMode(water, true), classic = setExplorationMode(smooth, false);
  expect(classic.position).toEqual(water.position); expect(classic.fieldMode).toBe('surfing');
  expect(enterSafariDoor(smooth, { x: 2, y: 2 }, smooth.exploration!, 0)).toBe(smooth);
  const reward = { version: 1, kind: 'champion', partyIds: [], hallOfFame: [] };
  expect(isActivityReward(reward)).toBe(true);
  expect(isActivityReward({ ...reward, hallOfFame: [null] })).toBe(false);
  expect(isActivityReward({ ...reward, kind: 'surge' })).toBe(false);
  expect(adventureRewardId('champion')).toBe('safari:kanto-v1:champion');
  expect(isStoryTask('champion')).toBe(true);
});


test('native Smooth doors enforce story gates and stale generations before entering Classic interiors', () => {
  const at = { x: 22, y: 33 }, warp = regionTravel('vermilion-city', at, 'down')!;
  expect(warp.to).toBe('ssanne-exterior');
  const make = (completed: typeof MAIN_ADVENTURE_TASKS) => setExplorationMode({ ...createSafariSession('vermilion-city'), position: at, direction: 'down',
    adventure: { version: 1, active: true, starterId: 1, completed } }, true);
  const locked = make(MAIN_ADVENTURE_TASKS.slice(0, 6));
  expect(enterSafariDoor(locked, warp, locked.exploration!, 0)).toBe(locked);
  const ticket = make(MAIN_ADVENTURE_TASKS.slice(0, 7));
  expect(enterSafariDoor(ticket, warp, { ...ticket.exploration!, generation: 99 }, 0)).toBe(ticket);
  const inside = enterSafariDoor(ticket, warp, ticket.exploration!, 0);
  expect(inside.zoneId).toBe(warp.to); expect(inside.position).toEqual(warp.arrival);
  expect(inside.exploration?.enabled).toBe(false);
  expect(setExplorationMode(inside, true)).toBe(inside);
  expect(inside.catches).toBe(0); expect(inside.adventure?.completed).toEqual(ticket.adventure?.completed);
  expect(isSafariSession(inside)).toBe(true);
});
