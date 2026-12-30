import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import initSqlJs from 'sql.js';
import { battleActions, createTrainerBattle, isTrainerBattle, maxHp, opponentPlan, resolveBattleTurn, stat } from '../../src/features/battle/model';
import { queryBattleAction } from '../../src/features/battle/sql';
import { availableMoves, legalMoves, moves, species } from '../../src/shared/pokemon/moves';
import { applyCollectionCommand, createCollection, deposit } from '../../src/features/pc/model';

const start = (id: number, level: number, picks?: number[], seed='battle') =>
  createTrainerBattle('brock',1,[{id:'leader',pokemonId:id,level,shiny:false,moves:picks}],seed);

test('every supported species has an actionable level-up set or fallback', () => {
  expect(Object.keys(species)).toHaveLength(1025);
  for(const m of Object.values(moves)) {
    expect(m.accuracy).toBeGreaterThan(0);
    expect(m.accuracy).toBeLessThanOrEqual(100);
  }
  for (const p of Object.keys(species).map(Number)) {
    const state = start(p, 5);
    if (!isTrainerBattle(state) || !battleActions(state).some(a => a.kind==='move' && a.expectedDamage!>0))
      throw Error('No playable move for ' + p);
  }
  expect(availableMoves(387,9)).toContain(71);
  expect(legalMoves(1,5,[22])).toBe(false);
  expect(legalMoves(1,5,[45])).toBe(false);
  expect(legalMoves(1,10,[33,22])).toBe(true);
});

test('IV stats, AI intent, guarding, PP and reload are consistent with SQL', async () => {
  const battle = start(4,10,[52]);
  const p = battle.party[0];
  const trained = createTrainerBattle('brock',1,[{id:p.id,level:10,pokemonId:4,shiny:false,ivs:[31,31,31,31,31,31]}],'test');
  expect(maxHp(trained.party[0])).toBeGreaterThan(maxHp(p));
  for(const statName of ['attack','defense','special_attack','special_defense','speed'] as const)
    expect(stat(trained.party[0],statName)).toBeGreaterThan(stat(p,statName));
  battle.turn=2;
  const plan=opponentPlan(battle);
  expect(plan.heavy).toBe(true);
  const guarded=resolveBattleTurn(battle,'guard');
  expect(guarded.party[0].hp).toBe(p.hp);
  expect(battleActions(guarded).some(a=>a.kind==='guard')).toBe(false);
  expect(battleActions(guarded)[0].expectedDamage).toBeGreaterThan(battleActions(battle)[0].expectedDamage!);
  const SQL=await initSqlJs();
  const db=new SQL.Database(readFileSync('public/pokemon.sqlite'));
  try {
    expect(queryBattleAction(db,'SELECT planned_move,incoming_damage FROM battle_opponent',battle).results[0].values)
      .toEqual([[plan.move.name,plan.hit]]);
  } finally {db.close();}
  const hit=resolveBattleTurn(guarded,'move:52');
  expect(hit.party[0].focused).toBe(false);
  expect(hit.party[0].pp![52]).toBe(moves[52].pp-1);
  expect(guarded.party[0].pp![52]).toBe(moves[52].pp);
  expect(isTrainerBattle(JSON.parse(JSON.stringify(hit)))).toBe(true);
  hit.party[0].pp![52]=0;
  expect(battleActions(hit)[0].action).toBe('move:0');
  expect(()=>resolveBattleTurn(hit,'move:52')).toThrow();
  hit.party[0].pp![52]=-1;
  expect(isTrainerBattle(hit)).toBe(false);
});

test('status moves can miss without rerolling or refunding PP, and Potions cure status', () => {
  const outcomes = Array.from({length:50}, (_,i) => {
    const b=start(1,15,[33,77],'status-'+i);
    const turn=resolveBattleTurn(b,'move:77');
    expect(resolveBattleTurn(JSON.parse(JSON.stringify(b)),'move:77')).toEqual(turn);
    expect(turn.party[0].pp![77]).toBe(moves[77].pp-1);
    return turn;
  });
  expect(outcomes.some(t => t.log.some(line => line.includes('Missed')))).toBe(true);
  const poisoned=outcomes.find(t => t.opponents[0].status==='poison')!;
  expect(poisoned.opponents[0].hp).toBeLessThan(maxHp(poisoned.opponents[0]));
  const player=poisoned.party[0];
  player.status='burn';
  expect(stat(player,'attack')).toBeLessThan(stat({...player,status:undefined},'attack'));
  player.status='paralysis';
  expect(stat(player,'speed')).toBeLessThan(stat({...player,status:undefined},'speed'));
  expect(resolveBattleTurn(poisoned,'potion').party[0].status).toBeUndefined();
  const legacy=start(1,10);
  for (const p of [...legacy.party,...legacy.opponents]) {delete p.moves; delete p.pp;}
  expect(isTrainerBattle(legacy)).toBe(true);
  expect(isTrainerBattle(resolveBattleTurn(legacy,'move:45'))).toBe(true);
});

test('new level unlocks a move without overwriting a custom set', () => {
  const at = '2026-01-01T00:00:00.000Z';
  let pc=deposit(createCollection(),[{id:'starter',pokemon:{id:1,name:'Bulbasaur',type1:'grass',type2:'poison',generationId:1,heightM:0.7,weightKg:6.9},
    source:'random',sources:['random'],ball:'poke-ball',firstRecordedAt:at,caughtAt:at,location:null,level:9,sql:null,attempts:1}]);
  const equip=(ids:number[])=>applyCollectionCommand(pc,{type:'battle-moves',id:'starter',moves:ids});
  expect(()=>equip([22])).toThrow();
  pc= equip([33]);
  pc=applyCollectionCommand({...pc,giftItems:{rare:1,small:0}},{type:'use-candy',id:'starter',item:'rare'});
  expect(pc.captures[0].battleMoves).toEqual([33]);
  expect(equip([22,45]).captures[0].battleMoves).toEqual([22,45]);
});

test('reacting to telegraphed heavy hits can turn a loss into a win', () => {
  const initial = createTrainerBattle('brock',4,[{
    id:'me',pokemonId:4,level:10,shiny:false,ivs:[20,20,20,20,20,20],
  }],'brock-4');
  function play(guard: boolean) {
    let state = initial;
    while (state.phase === 'active' && state.turn < 25) {
      const actions = battleActions(state);
      const hit = actions.filter(a => a.kind === 'move').sort((a,b) => b.expectedDamage! - a.expectedDamage!)[0];
      const defend = guard && opponentPlan(state).heavy && actions.some(a => a.kind === 'guard');
      state = resolveBattleTurn(state, defend ? 'guard' : hit.action);
    }
    return state.phase;
  }
  expect(play(false)).toBe('lost');
  expect(play(true)).toBe('won');
});

test('a faster foe can be interrupted by priority, and fainted fighters spend no PP', () => {
  const b = start(19, 7, [33, 98]);
  b.opponent = 1;
  b.opponents[0].hp = 0;
  b.opponents[1].hp = b.party[0].hp = 1;
  expect(stat(b.opponents[1], 'speed')).toBeGreaterThan(stat(b.party[0], 'speed'));
  const slow = resolveBattleTurn(b, 'move:33');
  expect(slow.phase).toBe('lost');
  expect(slow.party[0].pp).toEqual(b.party[0].pp);
  const fast = resolveBattleTurn(b, 'move:98');
  expect(fast.phase).toBe('won');
  expect(fast.opponents[1].pp).toEqual(b.opponents[1].pp);
});
