import { test, expect } from '@playwright/test';
import initSqlJs from 'sql.js';
import { readFileSync } from 'node:fs';
import { applyCollectionCommand, createCollection, deposit } from '../../src/features/pc/model';
import { availableEvolution, currentLevel, currentPokemon } from '../../src/features/pc/progression';
import { isCaptureReceipt, isCollection } from '../../src/features/pc/validation';
import { collectionDiscoveries } from '../../src/app/capture-rewards';
import { adventureRewardId } from '../../src/shared/pokemon/activity';
import { indexCollection, filterCollection } from '../../src/features/pc/collection-index';
import type { CaptureReceipt } from '../../src/features/pc/types';

const receipt = (id: string, pokemonId = 10): CaptureReceipt => ({ id, pokemon: { id: pokemonId, name: pokemonId === 10 ? 'Caterpie' : 'Bulbasaur', type1: pokemonId === 10 ? 'bug' : 'grass', type2: pokemonId === 10 ? null : 'poison', generationId: 1, heightM: .3, weightKg: 2.9 }, source: 'safari', sources: ['safari'], level: 5, ball: 'poke-ball', caughtAt: '2026-12-03T12:00:00.000Z', firstRecordedAt: '2026-12-03T12:00:00.000Z', location: 'Route 1', attempts: 1, sql: 'SELECT id, name, type1 FROM pokedex WHERE id=1' });

test('starter ownership, placement and party enrollment are one idempotent reward', () => {
  const starter = { ...receipt(adventureRewardId('oak'), 1), activity: { version: 1 as const, kind: 'oak' as const, partyIds: [] } };
  const once = deposit(createCollection(), [starter]);
  const twice = deposit(once, [{ ...starter, pokemon: { ...starter.pokemon, id: 4, name: 'Charmander' } }]);
  expect(twice.captures).toHaveLength(1);
  expect(twice.partyIds).toEqual([starter.id]);
  expect(twice.captures[0].pokemon.id).toBe(1);
  expect(currentLevel(twice.captures[0])).toBe(5);
  expect(isCollection(twice)).toBe(true);
});

test('receipt recipients survive party changes and retries cannot duplicate XP', () => {
  let collection = deposit(createCollection(), [receipt('companion'), receipt('reserve')]);
  collection = applyCollectionCommand(collection, { type: 'party-add', id: 'reserve' });
  const win = { ...receipt('safari:win'), activity: { version: 1 as const, kind: 'catch' as const, partyIds: ['companion'] } };
  collection = deposit(collection, [win]);
  expect(collection.captures.find(p => p.id === 'companion')!.training!.xp).toBe(40);
  expect(collection.captures.find(p => p.id === 'reserve')).not.toHaveProperty('training');
  const replay = deposit(collection, [win, win]);
  expect(replay.captures.find(p => p.id === 'companion')!.training!.xp).toBe(40);
  expect(replay.captures).toHaveLength(3);
  expect(replay.partyIds).toEqual(['reserve']);
  expect(() => deposit(collection, [{ ...receipt('missing'), activity: { version: 1, kind: 'catch', partyIds: ['gone'] } }])).toThrow('recipient');
  expect(collection.captures).toHaveLength(3);
});

test('Mt. Moon and Cascade rewards retain stable receipt IDs and award party XP only once', () => {
  const starter = { ...receipt(adventureRewardId('oak'), 1), activity: { version: 1 as const, kind: 'oak' as const, partyIds: [] } };
  let collection = deposit(createCollection(), [starter]);
  for (const kind of ['moon', 'cerulean'] as const) {
    const reward = { ...receipt(adventureRewardId(kind)), activity: { version: 1 as const, kind, partyIds: [starter.id] } };
    expect(isCaptureReceipt(reward)).toBe(true);
    collection = deposit(collection, [reward, reward]);
  }
  expect(collection.captures).toHaveLength(3);
  expect(collection.captures.find(c => c.id === starter.id)!.training!.xp).toBe(300);
  expect(isCollection(collection)).toBe(true);
});

test('earned levels allow optional evolution while retaining original capture, placement, nickname, party and highlights', () => {
  let collection = deposit(createCollection(), [{ ...receipt('partner'), importedTraits: { keep: true } } as CaptureReceipt]);
  collection = applyCollectionCommand(collection, { type: 'party-add', id: 'partner' });
  collection = applyCollectionCommand(collection, { type: 'featured', ids: ['partner'] });
  collection = applyCollectionCommand(collection, { type: 'nickname', id: 'partner', name: 'Leaf' });
  expect(() => applyCollectionCommand(collection, { type: 'evolve', id: 'partner', at: '2026-12-04T12:00:00.000Z' })).toThrow('not ready');
  const wins = Array.from({ length: 6 }, (_, index) => ({ ...receipt(`win-${index}`), activity: { version: 1 as const, kind: 'catch' as const, partyIds: ['partner'] } }));
  collection = deposit(collection, wins);
  expect(currentLevel(collection.captures[0])).toBe(7);
  expect(availableEvolution(collection.captures[0])?.pokemon.name).toBe('Metapod');
  const before = collection.captures[0];
  collection = applyCollectionCommand(collection, { type: 'evolve', id: 'partner', at: '2026-12-04T12:00:00.000Z' });
  const evolved = collection.captures[0];
  expect(currentPokemon(evolved).name).toBe('Metapod');
  expect(evolved.pokemon).toEqual(before.pokemon);
  expect(evolved).toMatchObject({ id: 'partner', level: 5, nickname: 'Leaf', boxId: before.boxId, slot: before.slot, importedTraits: { keep: true } });
  expect(collection.partyIds).toEqual(['partner']); expect(collection.featuredIds).toEqual(['partner']);
  expect(isCollection(JSON.parse(JSON.stringify(collection)))).toBe(true);
  expect(collectionDiscoveries(collection).map(entry => entry.pokemon.name)).toContain('Metapod');
  expect(collectionDiscoveries(collection).find(entry => entry.pokemon.id === 11)?.firstFoundAt).toBe('2026-12-04T12:00:00.000Z');
  expect(filterCollection(collection, indexCollection(collection), 'Metapod', 'all', 'level').map(p => p.id)).toEqual(['partner']);
  expect(() => applyCollectionCommand(collection, { type: 'evolve', id: 'partner', at: '2026-12-04T12:00:00.000Z' })).toThrow('not ready');
});

test('bundled evolution profiles match the Pokédex and exclude conditions masquerading as level-only rules', async () => {
  const data = JSON.parse(readFileSync('src/features/pc/level-evolutions.json', 'utf8'));
  const SQL = await initSqlJs(), db = new SQL.Database(readFileSync('public/pokemon.sqlite'));
  try {
    expect(data.sourceSha256).toMatch(/^[a-f0-9]{64}$/);
    const seen = new Set<number>();
    for (const rule of data.rules) {
      expect(seen.has(rule.from)).toBe(false); seen.add(rule.from);
      expect(db.exec('SELECT evolves_from_id, name FROM pokemon WHERE id=?', [rule.pokemon.id])[0].values[0]).toEqual([rule.from, rule.pokemon.name]);
    }
    expect(data.rules.find((r: { from: number }) => r.from === 1)).toMatchObject({ level: 16, pokemon: { id: 2 } });
    expect(data.rules.some((r: { from: number }) => r.from === 236 || r.from === 133)).toBe(false);
    expect(isCaptureReceipt({ ...receipt('invalid'), activity: { version: 1, kind: 'pewter', partyIds: [] } })).toBe(false);
  } finally { db.close(); }
});


test('a Champion retry preserves the original Hall party snapshot and applies its XP once', () => {
  const starter = { ...receipt(adventureRewardId('oak'), 1), activity: { version: 1 as const, kind: 'oak' as const, partyIds: [] } };
  const before = deposit(createCollection(), [starter]);
  const champion: CaptureReceipt = { ...receipt(adventureRewardId('champion')), activity: { version: 1, kind: 'champion', partyIds: [starter.id],
    hallOfFame: [{ captureId: starter.id, pokemon: starter.pokemon, level: 10, shiny: false }] } };
  const once = deposit(before, [champion]);
  const retry = deposit(once, [{ ...champion, activity: { ...champion.activity!, hallOfFame: [{ captureId: starter.id, pokemon: { ...starter.pokemon, id: 4, name: 'Charmander' }, level: 100, shiny: true }] } }]);
  expect(retry.captures.find(c => c.id === champion.id)?.activity?.hallOfFame).toEqual(champion.activity!.hallOfFame);
  expect(retry.captures.find(c => c.id === starter.id)?.training?.xp).toBe(500);
  expect(retry.captures).toHaveLength(2); expect(isCollection(retry)).toBe(true);
});
