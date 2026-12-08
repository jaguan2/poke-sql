import { test, expect } from '@playwright/test';
import initSqlJs from 'sql.js';
import { readFileSync } from 'node:fs';
import { ENCOUNTER_LOCATIONS, researchTargets, researchSql, encounterRequirement } from '../../src/features/safari/encounter-catalog';
import { createSafariSession, restoreSafariSession, startAdventureTask } from '../../src/features/safari/model';
import { targetRoute } from '../../src/features/safari/adventure-route';
import { ADVENTURE_TASKS } from '../../src/shared/pokemon/activity';
import { starterChoices, taskLocations, taskPokemon } from '../../src/features/safari/adventure';
import { safariAssignment, checkSafariQuery } from '../../src/features/safari/assignments';

test('the SQL encounter view matches every runtime pool, method, chance and authored reward', async () => {
  const SQL = await initSqlJs(), db = new SQL.Database(readFileSync('public/pokemon.sqlite'));
  try {
    const result = db.exec('SELECT * FROM encounter_locations')[0];
    const rows = result.values.map(row => Object.fromEntries(result.columns.map((c, i) => [c, row[i]])));
    const normalize = (rows: unknown[]) => rows.map(row => JSON.stringify(Object.fromEntries(Object.entries(row as object).sort(([a], [b]) => a.localeCompare(b))))).sort();
    expect(normalize(rows)).toEqual(normalize([...ENCOUNTER_LOCATIONS]));
    for (const task of ADVENTURE_TASKS) {
      const found = ENCOUNTER_LOCATIONS.filter(e => e.task_id === task);
      expect(found.map(e => e.pokemon_id).sort((a,b) => a-b)).toEqual((starterChoices(task).length ? starterChoices(task).map(p => p.id) : [taskPokemon[task as Exclude<typeof task, 'oak'>].id]).sort((a,b) => a-b));
      expect(found.every(e => e.location_id === taskLocations[task] && e.base_chance === null)).toBe(true);
      for (const e of found) expect(checkSafariQuery(db, safariAssignment(`adventure-${task}`, { id: e.pokemon_id, name: '' }).sql, e.pokemon_id, `adventure-${task}`).passed).toBe(true);
    }
    expect(db.exec(researchSql('Pikachu'))[0].values.length).toBeGreaterThan(0);
    expect(db.exec('PRAGMA foreign_key_check')).toEqual([]);
  } finally { db.close(); }
});

test('map targets restore without executing drafts, discard invalid additive fields and respect story gates', () => {
  const target = { zoneId: 'viridian-forest' as const, pokemonId: 25 };
  const session = { ...createSafariSession('pallet-town'), playStyle: 'assisted' as const, target, draft: 'SELECT -- unfinished' };
  expect(restoreSafariSession(session)).toEqual(session);
  expect(targetRoute(session)?.next).toBe('route-1');
  const damaged = restoreSafariSession({ ...session, target: { zoneId: 'pallet-town', pokemonId: 1025 }, playStyle: 'unknown' });
  expect(damaged?.target).toBeUndefined(); expect(damaged?.playStyle).toBeUndefined(); expect(damaged?.draft).toBe(session.draft);
  expect(restoreSafariSession({ ...session, playStyle: ['assisted'] })?.playStyle).toBeUndefined();
  const locked = { ...session, adventure: { version: 1 as const, active: true, completed: [] } };
  expect(targetRoute(locked)).toBeUndefined();
  expect(encounterRequirement(locked, ENCOUNTER_LOCATIONS.find(e => e.location_id === 'route-128')!)).toMatch(/Locked|Requires/);
  expect(startAdventureTask(locked, 'hoenn-birch', 252).encounter).toBeNull();
});

test('query pins require canonical IDs, deduplicate methods, and reject invented locations or species', () => {
  expect(researchTargets([{ columns: ['LOCATION_ID', 'pokemon_id'], values: [['viridian-forest', 25], ['viridian-forest', 25], ['pallet-town', 1025], ['route-1', '25']], truncated: false }])).toEqual([{ zoneId: 'viridian-forest', pokemonId: 25 }]);
  expect(researchTargets([{ columns: ['location', 'pokemon_name'], values: [['Route 1', 'Pikachu']], truncated: false }])).toEqual([]);
});
