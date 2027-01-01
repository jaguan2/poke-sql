import { test, expect } from '@playwright/test';
import { createTrainerBattle, resolveBattleTurn, isTrainerBattle } from '../../src/features/battle/model';
import { JOHTO_MAIN_TASKS } from '../../src/features/safari/adventure';
import { activityXp, type AdventureTask } from '../../src/shared/pokemon/activity';
import { regionalCap } from '../../src/shared/pokemon/battle-regions';
import { johtoLeaders } from '../../src/shared/pokemon/johto-battles';
import { JOHTO_STORY } from '../../src/features/safari/johto-story';
import { isStoryStage } from '../../src/shared/pokemon/trainer-rosters';
import { trainerVictoryXp } from '../../src/shared/pokemon/trainer-victory';
import { chooseTurn } from '../fixtures/kanto-turn';

test('the SQL studies cover exactly the distinct species in each boss battle', () => {
  for (const stage of Object.keys(johtoLeaders) as (keyof typeof johtoLeaders)[]) {
    const [, , ...team] = johtoLeaders[stage];
    const {sql,prompt,dialogue} = JOHTO_STORY[stage];
    const list = sql.match(/IN [(]([0-9,]+)[)]/)![1];
    expect(new Set(list.split(',').map(Number)), stage).toEqual(new Set(team));
    expect(prompt).toContain(list);
    expect(dialogue).toContain(list);
  }
});

test('Johto story XP supports each Elm starter with early Kanto partners', () => {
  const scores = new Map<string,number[]>();
  for (const starter of [152,155,158]) for (let run=0;run<10;run++) {
    const completed: AdventureTask[] = [];
    let xp=0;
    for (const task of JOHTO_MAIN_TASKS) {
      if (isStoryStage(task)) {
        const level=5+Math.floor(xp/100);
        const evolution=Number(level >= (starter===155?14:starter===158?18:16))
          + Number(level >= (starter===155?36:starter===158?30:32));
        const party=[starter+evolution,level>=36?18:level>=18?17:16,level>=10?12:10,95,35,121]
          .map((pokemonId,i)=>({id:String(i),pokemonId,level,shiny:false,ivs:Array(6).fill(run*3) as [number,number,number,number,number,number]}));
        let b=createTrainerBattle(task,starter,party,task+'-'+starter+'-'+run,
          undefined,{region:'johto',levelCap:regionalCap('johto',completed)});
        expect(isTrainerBattle(b)).toBe(true);
        while (b.phase==='active' && b.turn<120) b=resolveBattleTurn(b,chooseTurn(b).action);
        const row=scores.get(task) ?? [];
        row.push(b.phase==='won'?b.party.filter(p=>p.hp).length:0);
        scores.set(task,row);
        xp+=trainerVictoryXp(task);
      }
      xp+=activityXp(task);
      completed.push(task);
    }
  }
  expect(scores.size).toBe(18);
  for (const [task,row] of scores) {
    console.log(task,row.filter(Boolean).length,'wins, mean survivors',row.reduce((a,b)=>a+b)/row.length);
    for(let i=0;i<30;i+=10) expect.soft(row.slice(i,i+10).filter(Boolean).length,task+' starter '+i/10).toBeGreaterThanOrEqual(7);
  }
});
