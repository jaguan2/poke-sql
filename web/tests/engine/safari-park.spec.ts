import { test, expect } from '@playwright/test';
import initSqlJs from 'sql.js';
import { readFileSync } from 'node:fs';
import catalog from '../../src/features/safari/safari-visitors.json' with { type: 'json' };
import { createParkSession, renewParkSession, refreshParkDay } from '../../src/features/safari/park-model';
import { isParkExpedition, nextParkExpedition } from '../../src/features/safari/safari-rotation';
import { sessionZone, encounterTable } from '../../src/features/safari/zones';
import { changeSafariRegion, changeSafariZone, restoreSafariSession, setAdventureMode, walkSafari } from '../../src/features/safari/model';
import { safariAssignment, checkSafariQuery } from '../../src/features/safari/assignments';
import { addParkSightings } from '../../src/features/safari/park-sightings';
import { runStatements } from '../../src/shared/sql/engine';
import { routePath } from '../fixtures/safari';
import { rustlingPatch } from '../../src/features/safari/zones';

test('the visitor catalog covers every ordinary species, excludes Legendary/Mythical species, and all catch queries grade', async () => {
  test.setTimeout(60000);
  const SQL = await initSqlJs(), db = new SQL.Database(readFileSync('public/pokemon.sqlite'));
  try {
    expect(catalog.map(p => p.id)).toEqual(db.exec('SELECT id FROM pokemon WHERE is_legendary=0 AND is_mythical=0 ORDER BY id')[0].values.map(r => r[0]));
    expect(catalog).toHaveLength(931);
    expect(catalog.map(p => [p.id, Number(p.missing)])).toEqual(db.exec('SELECT p.id, NOT EXISTS(SELECT 1 FROM encounters e WHERE e.pokemon_id=p.id) FROM pokemon p WHERE p.is_legendary=0 AND p.is_mythical=0 ORDER BY p.id')[0].values);
    for (const p of catalog) expect(checkSafariQuery(db, safariAssignment('field-notes', p).sql, p.id, 'field-notes').passed, p.name).toBe(true);
  } finally { db.close(); }
});

test('finite habitat decks cover all 931 ordinary species without calendar waits or reload rerolls', () => {
  let expedition = nextParkExpedition(undefined, 17);
  const seen = new Set<number>();
  for (let i = 0; i < 160; i++) {
    expect(isParkExpedition(expedition)).toBe(true); expect(expedition.habitats).toHaveLength(6);
    for (const habitat of expedition.habitats) for (const id of [...habitat.residents, ...habitat.visitors]) seen.add(id);
    expedition = nextParkExpedition(expedition);
  }
  expect([...seen].sort((a,b) => a-b)).toEqual(catalog.map(p => p.id));
  expect(nextParkExpedition(undefined, 17)).toEqual(nextParkExpedition(undefined, 17));
});

test('daily renewal shuffles the six-area layout once, preserves active encounters, and adopts undated saves', () => {
  const original = createParkSession(17, '2026-12-04');
  const next = refreshParkDay(original, '2026-12-05');
  expect(next.park?.round).toBe(1); expect(next.park?.day).toBe('2026-12-05');
  expect(next.park?.habitats.map(h => h.id)).not.toEqual(original.park?.habitats.map(h => h.id));
  expect(refreshParkDay(next, '2026-12-05')).toBe(next);
  expect(refreshParkDay(next, '2026-12-04')).toBe(next);
  const active = { ...original, draft: '-- keep my hunt', encounter: { id: 'daily-hunt', pokemonId: sessionZone(original).species[0].id, assignmentId: 'field-notes' as const, outcome: 'active' as const, attempts: 0, fleeAfter: null } };
  expect(refreshParkDay(active, '2026-12-05')).toBe(active);
  expect(restoreSafariSession(JSON.parse(JSON.stringify(active)))).toEqual(active);
  expect(refreshParkDay({ ...active, encounter: null }, '2026-12-05').park?.round).toBe(1);
  const legacy = createParkSession(17), dated = refreshParkDay(legacy, '2026-12-05');
  expect(dated.park?.habitats).toEqual(legacy.park?.habitats); expect(dated.park?.round).toBe(0);
});

test('real walking rolls from the saved pool; active drafts restore and prevent habitat or expedition changes', () => {
  let session = createParkSession(17);
  const zone = sessionZone(session), wanted = zone.species.find(p => p.id > 493 && p.weight > 0)!;
  expect(wanted).toBeDefined();
  const table = encounterTable(zone), index = table.rows.findIndex(r => r.pokemon.id === wanted.id);
  const pick = (table.rows.slice(0,index).reduce((sum,r) => sum+r.weight,0) + table.rows[index].weight/2) / table.totalWeight;
  for (const direction of routePath(zone.id, session.position, rustlingPatch(zone, 0, session.position)!)) {
    session = walkSafari(session, direction, 0, pick, 'park-walk', { fleeAfter: null });
    if (session.encounter) break;
  }
  expect(session.encounter?.pokemonId).toBe(wanted.id);
  session = { ...session, draft: '-- an unfinished Safari catch' };
  expect(restoreSafariSession(JSON.parse(JSON.stringify(session)))).toEqual(session);
  expect(renewParkSession(session)).toBe(session);
  expect(changeSafariZone(session, 'meadow')).toBe(session);
  expect(changeSafariRegion(session, 'hoenn')).toBe(session);
  expect(setAdventureMode(session, true)).toBe(session);
  const next = renewParkSession({ ...session, encounter: null });
  expect(next.park?.round).toBe(1); expect(next.park?.seed).toBe(17);
  expect(changeSafariZone(next, 'pallet-town')).toBe(next);
});

test('the read-only sightings board exactly matches this expedition including active special visitors', async () => {
  const SQL = await initSqlJs(), db = new SQL.Database(readFileSync('public/pokemon.sqlite'));
  const expedition = createParkSession(17).park!;
  try {
    addParkSightings(db, expedition, '2026-12-04'); db.run('PRAGMA query_only=ON');
    const expected = expedition.habitats.flatMap(h => encounterTable(sessionZone({ zoneId: h.id, park: expedition }), 'clear', undefined, '2026-12-04').rows.map(r => [h.id, r.pokemon.id, r.chance]));
    const actual = db.exec('SELECT location_id,pokemon_id,base_chance FROM safari_sightings')[0].values;
    expect(actual).toEqual(expected);
    expect(db.exec('SELECT COUNT(*) FROM safari_sightings WHERE generation_id>=5')[0].values[0][0]).toBeGreaterThan(0);
    expect(() => runStatements(db, 'DELETE FROM safari_sightings;', true)).toThrow();
    expect(isParkExpedition({ ...expedition, habitats: [] })).toBe(false);
  } finally { db.close(); }
});
