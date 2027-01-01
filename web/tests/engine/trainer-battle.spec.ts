import { trainersIn, fieldMessage } from '../../src/features/safari/field-interactions';
import routes from '../../src/features/safari/kanto-routes.json' with { type: 'json' };
import { trainerRegion, localTeams, storyTeams, isStoryStage } from '../../src/shared/pokemon/trainer-rosters';
import { MAIN_ADVENTURE_TASKS, pendingStoryBattle, adventureWildLevel } from '../../src/features/safari/adventure';
import { test, expect } from '@playwright/test';
import initSqlJs from 'sql.js';
import { readFileSync } from 'node:fs';
import { opponentPlan, availableMoves, battleActions, createTrainerBattle, damage, effectiveness, isTrainerBattle, maxHp, resolveBattleTurn, actionSql, type TrainerBattle } from '../../src/features/battle/model';
import { queryBattleAction } from '../../src/features/battle/sql';
import { applyCollectionCommand, createCollection, deposit } from '../../src/features/pc/model';
import { isCollection } from '../../src/features/pc/validation';
import { isTrainerVictory, trainerVictoryId, trainerVictoryXp } from '../../src/shared/pokemon/trainer-victory';
import { currentLevel } from '../../src/features/pc/progression';
import { createAdventureSession, createSafariSession, recordSafariReply, startAdventureTask, walkSafari, canTravelTo } from '../../src/features/safari/model';
import { adventureAccess, adventureAssignment, canStartOpeningBattle, canStartTask, taskLocations, taskPokemon } from '../../src/features/safari/adventure';
import { adventureRoute } from '../../src/features/safari/adventure-route';
import { skipTutorial } from '../../src/features/safari/tutorial';
import { regionJourney } from '../fixtures/safari';
import { checkSafariQuery } from '../../src/features/safari/assignments';
import { zoneById, type ZoneId } from '../../src/features/safari/zones';
import type { SafariSession } from '../../src/features/safari/types';
import type { CaptureReceipt } from '../../src/features/pc/types';
const at = '2026-12-06T12:00:00.000Z';
function finish(initial: TrainerBattle) {
  let b = initial;
  for (let i = 0; i < 100 && b.phase === 'active'; i++) {
    const actions = battleActions(b), player = b.party[b.active];
    const guard = opponentPlan(b).heavy ? actions.find(a => a.kind === 'guard') : undefined;
    const action = player.hp === 0 ? actions.find(a => a.kind === 'switch') : guard ??
      (player.hp <= maxHp(player) / 2 && b.potions > 0 ? actions.find(a => a.kind === 'potion') :
        actions.filter(a => a.kind === 'move').sort((a, c) => c.expectedDamage! - a.expectedDamage!)[0]);
    expect(action, JSON.stringify(b)).toBeDefined();
    b = resolveBattleTurn(b, action!.action);
    expect(isTrainerBattle(b)).toBe(true);
  }
  return b;
}
test('each Oak partner can finish the rival and Brock samples with legal moves and Potions', () => {
  for (const id of [1, 4, 7]) {
    const rival = finish(createTrainerBattle('rival', id, [{ id: 'owned', pokemonId: id, level: 5, shiny: false }], `rival-${id}`));
    expect(rival.phase, JSON.stringify(rival)).toBe('won');
    const brock = finish(createTrainerBattle('brock', id, [{ id: 'owned', pokemonId: id, level: 10, shiny: false }], `brock-${id}`));
    expect(brock.phase, JSON.stringify(brock)).toBe('won');
    expect(brock.opponents.map(p => p.pokemonId)).toEqual([74, 95]);
  }
  expect(availableMoves(1, 5)).not.toContain(22);
  expect(availableMoves(1, 10)).toContain(22);
  expect(availableMoves(11, 7)).toContain(33); // An evolved Caterpie keeps its Tackle.
});
test('bundled matchup units preserve fourfold weaknesses, resistance and STAB damage',()=>{
  const b=createTrainerBattle('brock',1,[{id:'grass',pokemonId:1,level:10,shiny:false}],'matchups');
  const vine={name:'Vine Whip',type:'grass',power:45,category:'physical'};
  const tackle={name:'Tackle',type:'normal',power:40,category:'physical'};
  expect(effectiveness(vine,b.opponents[0])).toBe(4);
  expect(effectiveness(vine,b.opponents[1])).toBe(4);
  expect(effectiveness(tackle,b.opponents[0])).toBe(0.5);
  expect(damage(b.party[0],b.opponents[0],vine)).toBeGreaterThanOrEqual(maxHp(b.opponents[0]));
  const rival=createTrainerBattle('rival',1,[{id:'grass',pokemonId:1,level:5,shiny:false}],'neutral');
  expect(effectiveness(tackle,rival.opponents[0])).toBe(1);
  expect(damage(rival.party[0],rival.opponents[0],tackle)).toBeGreaterThan(1);
});

test('research, invalid actions and destructive SQL do not spend a turn or alter practice data', async () => {
  const SQL = await initSqlJs();
  const bytes = readFileSync('public/pokemon.sqlite');
  const b = createTrainerBattle('rival', 1, [{ id: 'owned', pokemonId: 1, level: 5, shiny: false }], 'query-turn');
  const query = (sql: string) => { const db = new SQL.Database(bytes); try {
    return queryBattleAction(db, sql, b);
  }
  finally {
    db.close();
  } };
  expect(query('SELECT name,power FROM battle_moves;').battleAction).toBeUndefined();
  const names = query('SELECT name FROM battle_moves;');
  expect(names.results[0].values).toEqual([['Tackle'], ['Growl']]);
  expect(names.error).toBeUndefined();
  expect(query("SELECT 'water' AS type;").error).toBeUndefined();
  expect(query("SELECT 'unknown' AS action;").error).toContain('one action');
  expect(query('SELECT 3 AS action;').error).toContain('one action');
  expect(query('SELECT 1;').battleAction).toBeUndefined();
  expect(query("SELECT 'move:99999';").error).toContain('one action');
  expect(() => query('DELETE FROM pokemon;')).toThrow();
  const action = battleActions(b)[0].action;
  expect(query(actionSql(action)).battleAction).toBe(action);
  expect(query(`SELECT action AS choice FROM battle_actions WHERE action='${action}';`).battleAction).toBe(action);
  expect(() => query(`${actionSql(action)} SELECT 1;`)).toThrow();
  expect(b.turn).toBe(0);
  expect(b.party[0].hp).toBe(maxHp(b.party[0]));
  const practice = new SQL.Database(bytes);
  practice.run('DROP VIEW pokedex');
  expect(query(actionSql(action)).battleAction).toBe(action);
  practice.close();
});
test('switches, forced replacements, fainting, type effects and saved state stay deterministic', () => {
  const initial = createTrainerBattle('brock', 1, [{ id: 'one', pokemonId: 1, level: 10, shiny: false }, { id: 'two', pokemonId: 7, level: 10, shiny: false }], 'switch');
  expect(battleActions(initial).some(a => a.kind === 'potion')).toBe(false);
  const switched = resolveBattleTurn(initial, 'switch:two');
  expect(switched.active).toBe(1);
  expect(switched.party[1].hp).toBeLessThan(maxHp(switched.party[1]));
  const fainted = { ...initial, party: initial.party.map((p, i) => ({ ...p, hp: i === 0 ? 0 : p.hp })) };
  const replaced = resolveBattleTurn(fainted, 'switch:two');
  expect(replaced.party[1].hp).toBe(maxHp(replaced.party[1]));
  expect(() => resolveBattleTurn(initial, 'move:999')).toThrow();
  const overpowered = createTrainerBattle('brock', 1, [{ id: 'one', pokemonId: 1, level: 100, shiny: false }], 'faint');
  overpowered.opponents[0].hp = 1;
  const first = resolveBattleTurn(overpowered, battleActions(overpowered).sort((a, c) => (c.expectedDamage ?? 0) - (a.expectedDamage ?? 0))[0].action);
  expect(first.opponent).toBe(1);
  expect(first.opponents[0].hp).toBe(0);
  expect(first.party[0].hp).toBe(maxHp(first.party[0]));
  expect(damage(initial.party[0], initial.opponents[0], { name: 'Test', type: 'electric', power: 40, category: 'special' })).toBe(0);
  expect(isTrainerBattle(JSON.parse(JSON.stringify(first)))).toBe(true);
  expect(isTrainerBattle({ ...first, lastAssistedSql: 'SELECT action FROM battle_moves LIMIT 1;' })).toBe(true);
  expect(isTrainerBattle({ ...first, lastAssistedSql: 7 })).toBe(false);
  expect(isTrainerBattle({ ...first, lastAssistedSql: 'x'.repeat(100001) })).toBe(false);
  expect(isTrainerBattle({ ...first, opponents: [] })).toBe(false);
  expect(isTrainerBattle({ ...first, potions: 999 })).toBe(false);
});
test('trainer rewards are atomic, idempotent training and never create opponent ownership', async () => {
  const SQL = await initSqlJs(), db = new SQL.Database(readFileSync('public/pokemon.sqlite'));
  try {
    const profile = checkSafariQuery(db, adventureAssignment('adventure-oak', { id: 1, name: 'Bulbasaur' }).sql, 1, 'adventure-oak').safariPokemon!;
    const receipt: CaptureReceipt = { id: 'safari:kanto-v1:oak', pokemon: profile, source: 'safari', sources: ['safari'], level: 5, ball: 'poke-ball', caughtAt: at, firstRecordedAt: at, location: 'Pallet Town', attempts: 1, sql: 'SELECT id,name,type1 FROM pokedex WHERE id=1;', activity: { version: 1, kind: 'oak', partyIds: [] } };
    const owned = deposit(createCollection(), [receipt]);
    const victory = { id: trainerVictoryId('rival'), battleId: 'reward-battle', stage: 'rival' as const, partyIds: [receipt.id], wonAt: at };
    expect(isTrainerVictory(victory)).toBe(true);
    const won = applyCollectionCommand(owned, { type: 'trainer-victory', victory });
    expect(won.captures).toHaveLength(1);
    expect(won.partyIds).toEqual(owned.partyIds);
    expect(currentLevel(won.captures[0])).toBe(8);
    expect(isCollection(won)).toBe(true);
    expect(applyCollectionCommand(won, { type: 'trainer-victory', victory })).toBe(won);
    expect(() => applyCollectionCommand(won, { type: 'trainer-victory', victory: { ...victory, stage: 'brock', id: trainerVictoryId('brock'), partyIds: ['not-owned'] } })).toThrow();
    expect(trainerVictoryXp('brock')).toBe(200);
    let progress = won;
    for (const stage of ['brock', 'cerulean', 'wild:19', 'local:route-3:0'] as const) {
      const reward = { ...victory, stage, id: trainerVictoryId(stage), battleId: stage };
      progress = applyCollectionCommand(progress, { type: 'trainer-victory', victory: reward });
      expect(isCollection(progress)).toBe(true);
      expect(applyCollectionCommand(progress, { type: 'trainer-victory', victory: reward })).toBe(progress);
    }
  }
  finally {
    db.close();
  }
});
test('opening story routes require the rival, lead inside Brock’s gym and preserve legacy exploration', async () => {
  const SQL = await initSqlJs(), db = new SQL.Database(readFileSync('public/pokemon.sqlite'));
  let s = skipTutorial(createAdventureSession());
  s = { ...s, bag: { repelSteps: 250, charmEnabled: false } };
  const travel = (destination: ZoneId) => {
    const path = regionJourney(s.zoneId, s.position, destination, s.fieldObstacles, { access: id => adventureAccess(s, id), stopAtDestination: true }).path;
    expect(path, `${s.zoneId} → ${destination}`).toBeDefined();
    for (const [i, d] of path!.entries()) {
      if (s.bag!.repelSteps === 0)
        s = { ...s, bag: { ...s.bag!, repelSteps: 250 } };
      s = walkSafari(s, d, 1, 0, `story-walk-${i}`);
      expect(s.encounter).toBeNull();
    }
    expect(s.zoneId).toBe(destination);
  };
  try {
    s = startAdventureTask(s, 'oak', 1);
    s = recordSafariReply(s, s.encounter!.id, checkSafariQuery(db, adventureAssignment('adventure-oak', { id: 1, name: 'Bulbasaur' }).sql, 1, 'adventure-oak'), at);
    s = { ...s, encounter: null, draft: '' };
    expect(canTravelTo(s, 'viridian-city')).toBe(false);
    expect(adventureAccess(s, 'viridian-city')).toBe(false);
    expect(canStartTask({ ...s, zoneId: 'viridian-city' }, 'viridian')).toBe(false);
    expect(adventureRoute(s)?.next).toBe('route-1');
    travel('route-1');
    expect(canStartOpeningBattle(s, 'rival')).toBe(true);
    s = { ...s, adventure: { ...s.adventure!, rivalWon: true } };
    for (const task of ['viridian', 'forest'] as const) {
      travel(taskLocations[task]);
      s = startAdventureTask(s, task);
      const p = taskPokemon[task];
      s = recordSafariReply(s, s.encounter!.id, checkSafariQuery(db, adventureAssignment(`adventure-${task}`, p).sql, p.id, `adventure-${task}`), at);
      s = { ...s, encounter: null, draft: '' };
    }
    expect(adventureAccess(s, 'pewter-gym')).toBe(true);
    expect(canStartTask({ ...s, zoneId: 'pewter-city' }, 'pewter')).toBe(false);
    travel('pewter-gym');
    expect(canStartOpeningBattle(s, 'brock')).toBe(true);
    s = { ...s, adventure: { ...s.adventure!, completed: [...s.adventure!.completed, 'pewter'] } };
    expect(adventureAccess(s, 'route-3')).toBe(true);
    expect(s.lastCatch?.pokemon.id).toBe(10);
    expect(canTravelTo(createSafariSession(), 'pewter-gym')).toBe(true);
  }
  finally {
    db.close();
  }
});

test('Kanto rivals, Gym and League stages gate research and restore every team', () => {
  const party = [9,6,3,65,130,149].map((pokemonId,i) => ({id:String(i), pokemonId, level:65, shiny:false}));
  const stages = MAIN_ADVENTURE_TASKS.filter(isStoryStage);
  expect(stages).toEqual(Object.keys(storyTeams).filter(key => trainerRegion(key) === "kanto"));
  for (const stage of stages) {
    const session = { ...createAdventureSession(), tutorial: undefined, zoneId:taskLocations[stage],
      adventure:{ ...createAdventureSession().adventure!, rivalWon:true, starterId:1,
        completed:MAIN_ADVENTURE_TASKS.slice(0,MAIN_ADVENTURE_TASKS.indexOf(stage)) } };
    expect(pendingStoryBattle(session)).toBe(stage);
    expect(canStartTask(session,stage)).toBe(false);
    const cleared = {...session, adventure:{...session.adventure, battlesWon:[stage]}};
    expect(pendingStoryBattle(cleared)).toBeUndefined();
    expect(canStartTask(cleared,stage)).toBe(true);
    if (stage === 'champion') expect(adventureWildLevel(session)).toBeGreaterThan(50);
    expect(finish(createTrainerBattle(stage,1,party,stage)).phase).toBe('won');
  }
  for (const stage of localTeams.keys()) if (trainerRegion(stage) === "kanto")
    expect(isTrainerBattle(createTrainerBattle(stage,1,party,stage))).toBe(true);
  for (const [starter, ace] of [[1,6],[4,9],[7,3]])
    expect(createTrainerBattle('champion',starter,party,'final').opponents[5].pokemonId).toBe(ace);
  const wild = createTrainerBattle('wild:19',1,party,'grass',{level:8,shiny:true});
  expect(wild.opponents[0]).toMatchObject({pokemonId:19,level:8,shiny:true});
  expect(isTrainerBattle({...wild,stage:'wild:20'})).toBe(false);
  expect(finish(wild).phase).toBe('won');
});

test('both movement modes identify every mapped Kanto trainer by stable slot', () => {
  let count = 0;
  for (const zoneId of Object.keys(routes)) {
    const zone = zoneById(zoneId as ZoneId);
    const session = { ...createAdventureSession(), zoneId:zone.id };
    trainersIn(zoneId).forEach(({x,y},i) => {
      count++;
      for (const smooth of [true,false]) {
        const stage = fieldMessage(zone,{x,y:y+1},'up',[],smooth,0,session)?.trainer;
        expect(stage).toBe('local:' + zoneId + ':' + i);
        expect(localTeams.has(stage!)).toBe(true);
      }
    });
  }
  expect(count).toBe(76);
});
