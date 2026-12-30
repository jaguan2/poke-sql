import { test, expect } from '@playwright/test';
import { collectionAdventureProgress, safariCaptureReceipt } from '../../src/app/safari-rewards';
import { applyCollectionCommand, createCollection, deposit } from '../../src/features/pc/model';
import { isCaptureReceipt } from '../../src/features/pc/validation';
import { currentLevel } from '../../src/features/pc/progression';
import { adventureRewardId, type AdventureTask } from '../../src/shared/pokemon/activity';
import type { AssignmentId, SafariCaptureContext } from '../../src/features/safari/types';

const at = '2026-12-14T12:00:00.000Z';
const pokemon = { id: 1, name: 'Bulbasaur', type1: 'grass', type2: 'poison', generationId: 1, heightM: .7, weightKg: 6.9 };
const context: SafariCaptureContext = { id: 'encounter-a', level: 5, shiny: true, zoneId: 'route-1', attempts: 2 };
const taskReceipt = (task: AdventureTask, species = pokemon) => safariCaptureReceipt(species, { ...context,
  id: adventureRewardId(task).slice('safari:'.length), assignmentId: `adventure-${task}` as AssignmentId }, 'poke-ball', 'SELECT 1', at, null);

test('ordinary catches preserve durable details without awarding Adventure training', () => {
  const receipt = safariCaptureReceipt(pokemon, { ...context, source: 'honey-tree', assisted: true, assignmentId: 'field-notes' }, 'great-ball', 'SELECT * FROM pokedex WHERE id=1', at, null);
  expect(receipt).toEqual({ id: 'safari:encounter-a', pokemon, source: 'safari', sources: ['safari'], level: 5, shiny: true,
    ball: 'great-ball', caughtAt: at, firstRecordedAt: at, assisted: true, location: 'Route 1 · Honey Tree', attempts: 3, sql: 'SELECT * FROM pokedex WHERE id=1' });
  expect(isCaptureReceipt(receipt)).toBe(true);
  expect(deposit(createCollection(), [receipt]).captures[0].training).toBeUndefined();
  expect(deposit(createCollection(), [taskReceipt('oak')]).partyIds).toEqual(['safari:kanto-v1:oak']);
});

test('chapter reconciliation distinguishes receipts, trainer victories and chosen regional starters', () => {
  let collection = deposit(createCollection(), [taskReceipt('oak'), taskReceipt('hoenn-birch', { ...pokemon, id: 252, name: 'Treecko' }),
    taskReceipt('johto-elm', { ...pokemon, id: 152, name: 'Chikorita' }), taskReceipt('forest'),
    { ...taskReceipt('moon'), activity: undefined }]);
  collection = applyCollectionCommand(collection, { type: 'trainer-victory', victory: {
    id: 'kanto-opening-v1:rival', battleId: 'rival-win', stage: 'rival', partyIds: ['safari:kanto-v1:oak'], wonAt: at } });
  expect(collectionAdventureProgress(collection)).toEqual({ completed: ['oak', 'forest', 'hoenn-birch', 'johto-elm'],
    starterId: 1, hoennStarterId: 252, johtoStarterId: 152, rivalWon: true, battlesWon: [] });
  const withGym = applyCollectionCommand(collection, { type: 'trainer-victory', victory: {
    id: 'kanto-opening-v1:brock', battleId: 'brock-win', stage: 'brock', partyIds: ['safari:kanto-v1:oak'], wonAt: at } });
  expect(collectionAdventureProgress(withGym).completed).toEqual(['oak', 'forest', 'pewter', 'hoenn-birch', 'johto-elm']);
  const legacy = deposit(createCollection(), [taskReceipt('pewter')]);
  expect(collectionAdventureProgress(legacy)).toEqual({ completed: ['pewter'], rivalWon: false, battlesWon: [] });
});

for (const task of ['champion', 'hoenn-champion', 'johto-champion'] as const) {
  test(`${task} freezes the trained party in its reward and retries without duplicate XP`, () => {
    let collection = deposit(createCollection(), [taskReceipt('oak')]);
    collection = { ...collection, captures: collection.captures.map(c => ({ ...c, training: {
      version: 1, xp: 250, pokemon: { ...pokemon, id: 2, name: 'Ivysaur' }, evolutions: [] } })) };
    const receipt = safariCaptureReceipt(pokemon, { ...context, id: adventureRewardId(task).slice('safari:'.length), assignmentId: `adventure-${task}` }, 'poke-ball', 'SELECT 1', at, collection);
    expect(receipt.activity).toEqual({ version: 1, kind: task, partyIds: ['safari:kanto-v1:oak'],
      hallOfFame: [{ captureId: 'safari:kanto-v1:oak', pokemon: { ...pokemon, id: 2, name: 'Ivysaur' }, level: 12, shiny: true }] });
    collection.partyIds.push('changed-after-receipt');
    expect(receipt.activity?.partyIds).toEqual(['safari:kanto-v1:oak']);
    collection.partyIds.pop();
    expect(isCaptureReceipt(receipt)).toBe(true);
    const committed = deposit(collection, [receipt]);
    expect(currentLevel(committed.captures[0])).toBe(12);
    expect(currentLevel(deposit(committed, [receipt]).captures[0])).toBe(12);
    expect(currentLevel(collection.captures[0])).toBe(7);
  });
}
