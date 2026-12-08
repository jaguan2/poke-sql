import { test, expect } from '@playwright/test';
import initSqlJs from 'sql.js';
import { readFileSync } from 'node:fs';
import { adventureAccess, adventureAssignment, adventureObjective, canStartTask, fieldUnlocked, nextAdventureTask, taskLocations, taskPokemon } from '../../src/features/safari/adventure';
import { adventureRoute } from '../../src/features/safari/adventure-route';
import { canTravelTo, changeSafariRegion, createSafariSession, recordSafariReply, restoreSafariSession, saveExploration, setAdventureMode, startAdventureTask, walkSafari } from '../../src/features/safari/model';
import { checkSafariQuery } from '../../src/features/safari/assignments';
import { regionPortals } from '../../src/features/safari/regions';
import { waterSpeciesFor, zoneById } from '../../src/features/safari/zones';
import { regionJourney } from '../fixtures/safari';
import type { SafariSession } from '../../src/features/safari/types';
import type { AdventureTask } from '../../src/shared/pokemon/activity';

test('all starter choices grade against original data, retain drafts, and require the actual requested result', async () => {
  const SQL = await initSqlJs(), db = new SQL.Database(readFileSync('public/pokemon.sqlite'));
  try {
    for (const id of [1, 4, 7]) {
      const start = setAdventureMode(createSafariSession(), true);
      let session = startAdventureTask(start, 'oak', id);
      expect(session.encounter).toMatchObject({ pokemonId: id, level: 5, fleeAfter: null });
      session = { ...session, draft: 'SELECT -- saved, never executed on restore' };
      expect(restoreSafariSession(JSON.parse(JSON.stringify(session)))).toEqual(session);
      expect(checkSafariQuery(db, `SELECT * FROM pokedex WHERE id=${id}`, id, 'adventure-oak').passed).toBe(false);
      const row = db.exec(`SELECT name FROM pokemon WHERE id=${id}`)[0].values[0][0];
      const result = checkSafariQuery(db, adventureAssignment('adventure-oak', { id, name: String(row) }).sql, id, 'adventure-oak');
      expect(result.passed).toBe(true);
      session = recordSafariReply(session, session.encounter!.id, result, '2026-12-03T12:00:00.000Z');
      expect(session.adventure).toMatchObject({ starterId: id, completed: ['oak'] });
      expect(restoreSafariSession(JSON.parse(JSON.stringify(session)))).toEqual(session);
      expect(recordSafariReply(session, session.encounter!.id, result, '2026-12-03T12:00:00.000Z')).toBe(session);
    }
  } finally { db.close(); }
});

test('the authored research sequence and Brock reject generic species lookups and unlock capabilities once', async () => {
  const SQL = await initSqlJs(), db = new SQL.Database(readFileSync('public/pokemon.sqlite'));
  let session: SafariSession = { ...setAdventureMode(createSafariSession(), true), adventure: { version: 1, active: true, starterId: 1, completed: ['oak'] } };
  try {
    for (const task of ['viridian', 'forest', 'pewter', 'clearing', 'moon', 'cerulean'] as const) {
      const zone = zoneById(taskLocations[task]);
      session = { ...session, zoneId: zone.id, position: zone.start, encounter: null };
      if (task === 'clearing') {
        expect(canStartTask(session, task)).toBe(false);
        const obstacles = JSON.parse(readFileSync('src/features/safari/field-obstacles.json', 'utf8')).maps['route-2'];
        session = { ...session, fieldObstacles: { version: 1, maps: { 'route-2': { revision: obstacles.revision, removed: ['event-0'], boulders: {} } } } };
      }
      expect(canStartTask(session, task)).toBe(true);
      session = startAdventureTask(session, task);
      const pokemon = taskPokemon[task], assignment = `adventure-${task}` as const;
      expect(checkSafariQuery(db, `SELECT * FROM pokedex WHERE id=${pokemon.id}`, pokemon.id, assignment).passed).toBe(false);
      const reply = checkSafariQuery(db, adventureAssignment(assignment, pokemon).sql, pokemon.id, assignment);
      expect(reply.passed).toBe(true);
      if (task === 'moon') {
        expect(reply.results[0].values).toContainEqual(['Clefable', null]);
        const dropsFinalEvolutions = adventureAssignment(assignment, pokemon).sql.replace('LEFT JOIN', 'JOIN');
        expect(checkSafariQuery(db, dropsFinalEvolutions, pokemon.id, assignment).passed).toBe(false);
      }
      if (task === 'cerulean') {
        expect(reply.results[0].values).toEqual([['psychic', 1], ['water', 2]]);
        const dropsSecondType = adventureAssignment(assignment, pokemon).sql.replace('GROUP BY', 'AND pt.slot = 1\nGROUP BY');
        expect(checkSafariQuery(db, dropsSecondType, pokemon.id, assignment).passed).toBe(false);
      }
      session = recordSafariReply(session, session.encounter!.id, reply, '2026-12-03T12:00:00.000Z');
      expect(session.adventure!.completed).toContain(task);
      expect(restoreSafariSession(JSON.parse(JSON.stringify(session)))).toEqual(session);
      expect(fieldUnlocked(session, 'cut')).toBe(task !== 'viridian');
    }
    expect(fieldUnlocked(session, 'surf')).toBe(true);
  } finally { db.close(); }
});

test('Brock opens the Mt. Moon chapter, while Misty unlocks Surf and other regions without requiring the optional clearing', () => {
  const brock: SafariSession = { ...createSafariSession('pewter-city'), adventure: { version: 1, active: true, starterId: 1, completed: ['oak', 'viridian', 'forest', 'pewter'] } };
  expect(nextAdventureTask(brock)).toBe('moon');
  expect(adventureObjective(brock)).toContain('Mt. Moon');
  expect(adventureAccess(brock, 'route-3')).toBe(true);
  expect(adventureAccess(brock, 'cerulean-city')).toBe(false);
  expect(fieldUnlocked(brock, 'fly')).toBe(true);
  expect(fieldUnlocked(brock, 'surf')).toBe(false);
  expect(changeSafariRegion(brock, 'hoenn')).toBe(brock);
  expect(canTravelTo(brock, 'forest')).toBe(false);
  const moon = { ...brock, adventure: { ...brock.adventure!, completed: [...brock.adventure!.completed, 'moon' as const] } };
  expect(adventureAccess(moon, 'cerulean-city')).toBe(true);
  expect(nextAdventureTask(moon)).toBe('cerulean');
  const misty = { ...moon, adventure: { ...moon.adventure!, completed: [...moon.adventure!.completed, 'cerulean' as const] } };
  expect(nextAdventureTask(misty)).toBe('bill');
  expect(fieldUnlocked(misty, 'surf')).toBe(true);
  expect(changeSafariRegion(misty, 'hoenn').zoneId).toBe('littleroot-town');
  expect(adventureObjective(misty)).toContain('Bill');
  expect(misty.adventure.completed).not.toContain('clearing');
});

test('quest directions respect disconnected Route 4 passages and the new chapter remains walkable through the cave', () => {
  let session: SafariSession = { ...createSafariSession('pewter-city'), adventure: { version: 1, active: true, starterId: 4, completed: ['oak', 'viridian', 'forest', 'pewter'] } };
  expect(adventureRoute(session)).toMatchObject({ next: 'route-3' });
  const first = regionJourney(session.zoneId, session.position, 'mt-moon-b2f').path!;
  for (const [i, direction] of first.entries()) {
    session = walkSafari(session, direction, 1, 0, `moon-${i}`);
    expect(adventureAccess(session, session.zoneId)).toBe(true);
    if (session.encounter) session = { ...session, encounter: null, grassSteps: 0 };
  }
  expect(canStartTask(session, 'moon')).toBe(true);
  session = { ...session, adventure: { ...session.adventure!, completed: [...session.adventure!.completed, 'moon'] } };
  const west = { ...session, zoneId: 'route-4', position: zoneById('route-4').start };
  // Cerulean borders this map, but its western spawn cannot reach that exit without the cave.
  expect(adventureRoute(west)).toMatchObject({ next: 'mt-moon-1f' });
  const second = regionJourney(session.zoneId, session.position, 'cerulean-city').path!;
  for (const [i, direction] of second.entries()) {
    session = walkSafari(session, direction, 1, 0, `cerulean-${i}`);
    if (session.encounter) session = { ...session, encounter: null, grassSteps: 0 };
  }
  expect(canStartTask(session, 'cerulean')).toBe(true);
  expect(adventureRoute(session)).toBeUndefined();
});

test('adventure gates cover walking exits, direct travel, region switching and Smooth snapshots; Free Roam remains available', () => {
  const initial = createSafariSession();
  const start = setAdventureMode(initial, true);
  const exit = regionPortals('pallet-town').find(p => p.to === 'route-1')!;
  const edge = { ...start, position: { x: exit.x, y: exit.y + 1 } };
  expect(walkSafari(edge, 'up', 1, 0, 'blocked').zoneId).toBe('pallet-town');
  expect(canTravelTo(start, 'cerulean-city')).toBe(false);
  expect(changeSafariRegion(start, 'hoenn')).toBe(start);
  expect(saveExploration(start, { enabled: true, mapId: 'route-103', x: 23, y: 9, mode: 'surfing', direction: 'up', autoSurf: true }, 1)).toBe(start);
  const partner = { ...start, adventure: { version: 1 as const, active: true, starterId: 7, completed: ['oak'] as AdventureTask[] } };
  expect(adventureAccess(partner, 'viridian-forest')).toBe(true);
  expect(adventureAccess(partner, 'pewter-city')).toBe(false);
  expect(fieldUnlocked(partner, 'cut')).toBe(false);
  const free = setAdventureMode(partner, false);
  expect(canTravelTo(free, 'cerulean-city')).toBe(true);
  expect(fieldUnlocked(free, 'surf')).toBe(true);
  expect(setAdventureMode(free, true).adventure!.starterId).toBe(7);
  expect(initial).not.toHaveProperty('adventure');
});

test('the opening journey remains walkable through native exits once its milestones are earned', () => {
  const journey = regionJourney('pallet-town', zoneById('pallet-town').start, 'pewter-city');
  expect(journey.path).toBeDefined();
  let session: SafariSession = { ...setAdventureMode(createSafariSession(), true), adventure: { version: 1, active: true, starterId: 4, completed: ['oak', 'viridian', 'forest'] } };
  for (const [index, direction] of journey.path!.entries()) {
    session = walkSafari(session, direction, 1, 0, `step-${index}`);
    if (session.encounter) session = { ...session, encounter: null, grassSteps: 0 };
  }
  expect(session.zoneId).toBe('pewter-city');
});

test('regional and coastal Surf pools differ, while old shared-pool encounters restore intact', () => {
  expect(waterSpeciesFor(zoneById('pallet-town')).map(p => p.id)).toContain(116);
  expect(waterSpeciesFor(zoneById('route-103')).map(p => p.id)).toContain(278);
  expect(waterSpeciesFor(zoneById('route-104')).map(p => p.id)).toContain(278);
  expect(waterSpeciesFor(zoneById('viridian-city')).map(p => p.id)).not.toContain(278);
  const old = { ...createSafariSession('pallet-town'), encounter: { id: 'old-water', pokemonId: 270, assignmentId: 'field-notes', attempts: 1, outcome: 'active', fleeAfter: null, source: 'overworld-water' }, draft: 'SELECT -- keep this' };
  expect(restoreSafariSession(old)).toEqual(old);
  const oldHoenn = { ...old, ...createSafariSession('route-103'), encounter: { ...old.encounter, pokemonId: 183 } };
  expect(restoreSafariSession(oldHoenn)).toEqual(oldHoenn);
  const damaged = { ...createSafariSession(), adventure: { version: 99, keep: true }, draft: '-- preserved' };
  expect(restoreSafariSession(damaged)).toMatchObject({ draft: '-- preserved', adventureBackup: damaged.adventure });
});
