import { test, expect } from '@playwright/test';
import { battleRegions, regionalCap, regionalRules } from '../../src/shared/pokemon/battle-regions';
import { trainerVictoryId, isTrainerVictory } from '../../src/shared/pokemon/trainer-victory';
import { createTrainerBattle, isTrainerBattle, availableMoves, maxHp } from '../../src/features/battle/model';
import { createSafariSession } from '../../src/features/safari/model';
import { regionById } from '../../src/features/safari/regions';
import { regionalBattles } from '../../src/features/safari/regional-battles';
import { adventureWildLevel } from '../../src/features/safari/adventure';
import type { SafariSession } from '../../src/features/safari/types';

for (const region of battleRegions) test(region+' battle snapshots isolate temporary levels, moves and rewards', () => {
  const session: SafariSession = {...createSafariSession(regionById(region).start),
    adventure:{version:1,active:true,openingStory:1,rivalWon:true,starterId:4,johtoStarterId:155,hoennStarterId:255,completed:[]},
    encounter:{id:'test',assignmentId:'adventure-filter',attempts:0,outcome:'active',pokemonId:19,level:8,fleeAfter:null}};
  const {starterId,cap,wild,opponent} = regionalBattles(session);
  expect(starterId).toBe(regionalRules[region].starters[1]);
  expect(cap).toBe({kanto:13,johto:13,hoenn:15,sinnoh:11}[region]);
  expect(wild).toBe('wild:19');
  const party = [70,5].map(level=>({id:'owned'+level,level,pokemonId:3,shiny:true,moves:availableMoves(3,level)}));
  const b = createTrainerBattle(wild!,starterId,party,'battle',opponent,{region,levelCap:cap});
  expect(b.party.map(p=>p.level)).toEqual([cap,5]);
  expect(b.party[0].hp).toBe(maxHp(b.party[0]));
  expect(b.party[0].moves).toEqual(availableMoves(3,cap!));
  expect(party[0].level).toBe(70);
  expect(party[0].moves).toEqual(availableMoves(3,70));
  expect(isTrainerBattle(JSON.parse(JSON.stringify(b)))).toBe(true);
  expect(isTrainerBattle({...b,levelCap:6})).toBe(false);
  expect(regionalBattles(session,{levelSync:{[region]:false}}).cap).toBeUndefined();
  const id = trainerVictoryId(wild!,region);
  expect(isTrainerVictory({id,stage:wild,region,battleId:'battle',partyIds:['owned70'],wonAt:new Date().toISOString()})).toBe(true);
  expect(id===trainerVictoryId(wild!)).toBe(region==='kanto');
  if(region!=='kanto') expect(isTrainerBattle({...b,stage:'brock'})).toBe(false);
  const rules = regionalRules[region];
  for(const [i,badge] of rules.gyms.entries()){
    const prior = regionalCap(region,session.adventure!.completed)!;
    session.adventure!.completed.push(badge);
    expect(regionalCap(region,session.adventure!.completed)).toBeGreaterThan(prior);
    expect(regionalCap(region,session.adventure!.completed)).toBe(rules.caps[i+1]);
  }
  if(rules.champion) expect(regionalCap(region,[rules.champion])).toBe(100);
  if(region!=='kanto'){
    const level = adventureWildLevel(session);
    session.adventure!.completed.push('pewter');
    expect(adventureWildLevel(session)).toBe(level);
  }
  expect(regionalBattles({...session,encounter:{...session.encounter!,assignmentId:'adventure-johto-elm'}}).wild).toBeUndefined();
});
