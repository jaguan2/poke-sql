import { test, expect } from '@playwright/test';
import initSqlJs from 'sql.js';
import { readFileSync } from 'node:fs';
import { runIsolatedQuery } from '../../src/app/database/isolated-query';
import { createParkSession } from '../../src/features/safari/park-model';
import { createTrainerBattle } from '../../src/features/battle/model';

test('isolated queries reject writes, recover after errors and grade against original data', async () => {
  const SQL = await initSqlJs();
  const original = new Uint8Array(readFileSync('public/pokemon.sqlite'));
  const run = (sql: string) => runIsolatedQuery(SQL, original, { action: 'encounter-research', sql });
  await expect(run('DELETE FROM pokemon')).rejects.toThrow('one SELECT');
  await expect(run('SELECT * FROM missing_table')).rejects.toThrow('no such table');
  expect((await run('SELECT name FROM pokedex WHERE id=25')).results?.[0].values).toEqual([['Pikachu']]);
  const caught = await runIsolatedQuery(SQL, original, { action: 'safari-check', mode: 'catch', assignmentId: 'field-notes', pokemonId: 25, sql: "SELECT * FROM pokedex WHERE name='Pikachu'" });
  expect(caught.passed).toBe(true);
  expect(caught.safariPokemon?.name).toBe('Pikachu');
  const guess = await runIsolatedQuery(SQL, original, { action: 'mystery-query', targetId: 25, sql: 'SELECT * FROM pokedex WHERE id=25' });
  expect(guess.mysteryGuess?.matched).toBe(true);
  expect((await runIsolatedQuery(SQL, original, { action: 'safari-check', mode: 'preview', assignmentId: 'field-notes', pokemonId: 25, sql: 'SELECT name FROM pokedex WHERE id=133' })).results?.[0].values).toEqual([['Eevee']]);
  const answer = await runIsolatedQuery(SQL, original, { action: 'check', challengeId: 'first-partners', sql: 'SELECT name AS partner, type1 FROM pokedex WHERE id IN (1,4,7)' });
  expect(answer.passed).toBe(true);
  expect(answer.results?.[0].values).toEqual([['Bulbasaur', 'grass'], ['Charmander', 'fire'], ['Squirtle', 'water']]);
  const target = (await runIsolatedQuery(SQL, original, { action: 'mystery-start', previousId: 25 })).mysteryTargetId;
  expect(Number.isInteger(target) && target! >= 1 && target! <= 1025 && target !== 25).toBe(true);
});

test('temporary park and battle projections never leak into later research requests', async () => {
  const SQL = await initSqlJs();
  const original = new Uint8Array(readFileSync('public/pokemon.sqlite'));
  const expedition = createParkSession(123, '2026-12-14').park!;
  const sightings = await runIsolatedQuery(SQL, original, { action: 'encounter-research', expedition, date: '2026-12-14', sql: 'SELECT COUNT(DISTINCT location_id) FROM safari_sightings' });
  expect(sightings.results?.[0].values).toEqual([[6]]);
  const battle = createTrainerBattle('rival', 1, [{ id: 'partner', pokemonId: 1, level: 10, shiny: false }], 'test-battle');
  const command = await runIsolatedQuery(SQL, original, { action: 'battle-query', battle, sql: "SELECT action FROM battle_actions WHERE kind='move' ORDER BY expected_damage DESC LIMIT 1" });
  expect(command.battleAction).toMatch(/^move:\d+$/);
  const plain = await runIsolatedQuery(SQL, original, { action: 'encounter-research', sql: "SELECT name FROM sqlite_temp_master UNION ALL SELECT name FROM sqlite_master WHERE name='safari_sightings'" });
  expect(plain.results?.[0].values).toEqual([]);
  expect((await runIsolatedQuery(SQL, original, { action: 'encounter-research', sql: 'SELECT COUNT(*) FROM pokemon' })).results?.[0].values).toEqual([[1025]]);
});
