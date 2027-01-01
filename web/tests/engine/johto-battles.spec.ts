import { test,expect } from '@playwright/test';
import { JOHTO_LOCATIONS } from '../../src/features/safari/regions';
import { adventureWildLevel, adventureCatchAssignment, canStartTask, JOHTO_MAIN_TASKS, taskLocations } from '../../src/features/safari/adventure';
import { createSafariSession } from '../../src/features/safari/model';
import { regionalBattles } from '../../src/features/safari/regional-battles';
import { fieldMessage, trainersIn } from '../../src/features/safari/field-interactions';
import { johtoWildRange, silverStops } from '../../src/features/safari/johto-encounters';
import { isSilverStage, rematch } from '../../src/shared/pokemon/johto-battles';
import { localTeams, trainerRegion } from '../../src/shared/pokemon/trainer-rosters';
import { createTrainerBattle,isTrainerBattle,resolveBattleTurn } from '../../src/features/battle/model';
import { ENCOUNTER_LOCATIONS } from '../../src/features/safari/encounter-catalog';
import { chooseTurn } from '../fixtures/kanto-turn';
import type { SafariSession } from '../../src/features/safari/types';

const party = [3,18,12,36,121,26].map((pokemonId,i)=>({id:String(i),pokemonId,level:60,shiny:false}));
const session = ():SafariSession => ({...createSafariSession('new-bark-town'),adventure:{
  version:1,active:true,starterId:1,johtoStarterId:152,completed:['oak','cerulean','johto-elm']}});
test('all mapped Johto trainers offer an individual battle in both movement modes',()=>{
  let total=0;
  for(const zone of JOHTO_LOCATIONS){
    const s = {...session(),zoneId:zone.id};
    const {trainers} = regionalBattles(s);
    trainersIn(zone.id).forEach(({x,y},i)=>{
      total++;
      for(const smooth of [true,false]){
        const stage=fieldMessage(zone,{x,y:y+1},'up',[],smooth,0,s)?.trainer;
        expect(stage).toBeDefined();
        expect(stage).toBe(trainers[i]);
      }
    });
  }
  expect(total).toBe(89);
  for(const stage of localTeams.keys()) if(trainerRegion(stage)==='johto'){
    const b=createTrainerBattle(stage,152,party,stage,undefined,{region:'johto'});
    expect(isTrainerBattle(b),stage).toBe(true);
    expect(isTrainerBattle({...b,region:'kanto'})).toBe(false);
    expect(isTrainerBattle(resolveBattleTurn(b,chooseTurn(b).action))).toBe(true);
  }
});

test('all ordinary Johto habitats use stable local levels and preserve special research encounters',()=>{
  for(const zone of new Set(ENCOUNTER_LOCATIONS.filter(e=>e.region==='Johto' && e.base_chance!==null).map(e=>e.location_id))){
    const range=johtoWildRange(zone);
    expect(range,zone).toBeDefined();
    const s={...session(),zoneId:zone};
    const levels=Array.from({length:24},(_,i)=>adventureWildLevel(s,String(i)));
    expect(Math.min(...levels)).toBe(range![0]);
    expect(Math.max(...levels)).toBe(range![1]);
    s.adventure!.completed.push('johto-champion');
    expect(adventureWildLevel(s,'1')).toBe(levels[1]);
  }
  const s=session();
  expect(adventureCatchAssignment(s)).toBe('adventure-filter');
  s.adventure!.completed.push('johto-falkner');
  expect(adventureCatchAssignment(s)).toBe('adventure-types');
  s.adventure!.completed.push('johto-morty');
  expect(adventureCatchAssignment(s)).toBe('adventure-abilities');
  for(const [key,id] of [['johto-rage',130],['johto-sudowoodo',185]] as const){
    const battle=regionalBattles({...s,zoneId:taskLocations[key],encounter:{id:key,pokemonId:id,shiny:id===130,level:30,assignmentId:`adventure-${key}`,attempts:0,outcome:'active',fleeAfter:null}});
    expect(battle.wild).toBe('wild:'+id);
    expect(battle.opponent?.shiny).toBe(id===130);
  }
});

test('Silver changes partners, respects story gates and returns after the League',()=>{
  for(const [starter,ace] of [[152,155],[155,158],[158,152]]){
    const s=session();
    s.adventure!.johtoStarterId=starter;
    expect(regionalBattles(s).story).toBeUndefined();
    for(const [i,key] of JOHTO_MAIN_TASKS.filter(isSilverStage).entries()){
      s.adventure!.completed=['oak','cerulean',...JOHTO_MAIN_TASKS.slice(0,JOHTO_MAIN_TASKS.indexOf(key))];
      s.zoneId=silverStops[key][0];
      const {story,cap}=regionalBattles(s);
      expect(story).toBe(key);
      const team=party.map((p,n)=>({...p,level:[6,16,24,35,45][i],
        pokemonId:n===0?starter+[0,1,1,2,2][i]:p.pokemonId}));
      let b=createTrainerBattle(key,starter,team,key,undefined,{region:'johto',levelCap:cap});
      expect(isTrainerBattle(b)).toBe(true);
      expect(b.opponents.at(-1)!.pokemonId).toBe(ace+[0,1,1,2,2][i]);
      while(b.phase==='active' && b.turn<100) b=resolveBattleTurn(b,chooseTurn(b).action);
      expect(b.phase,starter+' vs '+key).toBe('won');
      s.zoneId=taskLocations[key];
      expect(canStartTask(s,key)).toBe(false);
      s.adventure!.battlesWon=[key];
      expect(canStartTask(s,key)).toBe(true);
      expect(regionalBattles(s).story).toBeUndefined();
    }
    s.adventure!.completed=['oak','cerulean',...JOHTO_MAIN_TASKS];
    s.zoneId='new-bark-town';
    expect(regionalBattles(s).story).toBe(rematch);
    const final=createTrainerBattle(rematch,starter,party,'rematch',undefined,{region:'johto'});
    expect(final.opponents.at(-1)!.pokemonId).toBe(ace+2);
  }
});
