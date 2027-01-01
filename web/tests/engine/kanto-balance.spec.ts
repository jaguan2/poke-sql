import { test, expect } from '@playwright/test';
import { isTrainerBattle, createTrainerBattle, resolveBattleTurn, type BattlePartyMember } from '../../src/features/battle/model';
import { MAIN_ADVENTURE_TASKS, taskDetails, taskPokemon } from '../../src/features/safari/adventure';
import { isStoryStage } from '../../src/shared/pokemon/trainer-rosters';
import { activityXp } from '../../src/shared/pokemon/activity';
import { trainerVictoryXp } from '../../src/shared/pokemon/trainer-victory';
import { chooseTurn } from '../fixtures/kanto-turn';

test('a saved Surge team from before tuning can resume without mixing levels', () => {
  const b = createTrainerBattle('surge',1,[{id:'oak',pokemonId:2,level:18,shiny:false}],'saved');
  // Use a legacy snapshot with automatic moves and no PP fields.
  const prior = b.opponents.map(({moves,pp,...p}) => ({...p,level:p.level+1}));
  expect(isTrainerBattle({...b,opponents:prior})).toBe(true);
  expect(isTrainerBattle({...b,opponents:[prior[0],...b.opponents.slice(1)]})).toBe(false);
});

test('a party trained through story rewards can finish Kanto with each starter', () => {
  const results = new Map<string,number[]>();
  for (const starter of [1,4,7]) for (let run=0;run<10;run++) {
    const team: BattlePartyMember[] = [];
    const train = (xp:number) => {
      for (const p of team) {
        p.level += xp/100;
        if (p.id === 'oak') p.pokemonId = starter + Number(p.level >= 16) + Number(p.level >= (starter===1?32:36));
        if (p.id === 'viridian') p.pokemonId = 16 + Number(p.level >= 18) + Number(p.level >= 36);
        if (p.id === 'forest') p.pokemonId = 10 + Number(p.level >= 7) + Number(p.level >= 10);
      }
    };
    for (const task of MAIN_ADVENTURE_TASKS) {
      if (task==='viridian') train(trainerVictoryXp('rival'));
      if (task==='pewter') { train(trainerVictoryXp('brock')); continue; }
      if (isStoryStage(task)) {
        if (task !== 'cerulean') {
          let b = createTrainerBattle(task, starter, team, task+'-'+starter+'-'+run);
          while (b.phase==='active' && b.turn<120) b=resolveBattleTurn(b,chooseTurn(b).action);
          const scores = results.get(task) ?? [];
          scores.push(b.phase==='won' ? b.party.filter(p=>p.hp>0).length : 0);
          results.set(task,scores);
        }
        train(trainerVictoryXp(task));
      }
      train(activityXp(task));
      if (['oak','viridian','forest','moon','cerulean','surge'].includes(task)) {
        const iv = task==='oak'?20+run:run*3;
        team.push({id:task,pokemonId:task==='oak'?starter:taskPokemon[task].id,level:taskDetails[task].level,shiny:false,ivs:[iv,iv,iv,iv,iv,iv]});
      }
    }
  }
  expect(results.size).toBe(MAIN_ADVENTURE_TASKS.filter(isStoryStage).length-1);
  for(const [task,scores] of results) {
    console.log(task,scores.filter(Boolean).length,'wins, mean survivors',scores.reduce((a,b)=>a+b)/scores.length);
    for(const i of [0,10,20]) expect.soft(scores.slice(i,i+10).filter(Boolean).length,task+' starter '+i).toBeGreaterThanOrEqual(5);
  }
});
