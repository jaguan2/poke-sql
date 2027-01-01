import { test, expect } from '@playwright/test';
import initSqlJs from 'sql.js';
import { readFileSync } from 'node:fs';
import { JOHTO_LOCATIONS, regionPortals, regionTravel, DIRECTION_STEP } from '../../src/features/safari/regions';
import { isStoryStage } from '../../src/shared/pokemon/trainer-rosters';
import { isSilverStage } from '../../src/shared/pokemon/johto-battles';
import { silverStops } from '../../src/features/safari/johto-encounters';
import { regionalBattles } from '../../src/features/safari/regional-battles';
import { adventureAccess, adventureAssignment, canStartTask, fieldUnlocked, JOHTO_MAIN_TASKS, nextAdventureTask, taskLocations, taskPokemon } from '../../src/features/safari/adventure';
import { adventureRoute } from '../../src/features/safari/adventure-route';
import { checkSafariQuery } from '../../src/features/safari/assignments';
import { createSafariSession, changeSafariRegion, isSafariSession, recordSafariReply, restoreSafariSession, startAdventureTask, traverseClassic, walkSafari } from '../../src/features/safari/model';
import { isWater, surfSurface } from '../../src/features/safari/classic-surf';
import { JOHTO_STORY } from '../../src/features/safari/johto-story';
import { isWalkable, movePosition, zoneById, type ZoneId } from '../../src/features/safari/zones';
import { obstacleAt, type FieldObstacleState } from '../../src/features/safari/obstacles';
import { applyObstacleCommand } from '../../src/features/safari/obstacle-model';
import obstacles from '../../src/features/safari/field-obstacles.json' with { type: 'json' };
import { type AdventureTask, JOHTO_TASKS, JOHTO_GYM_TASKS, JOHTO_OPTIONAL_TASKS, adventureRewardId } from '../../src/shared/pokemon/activity';
import type { SafariSession } from '../../src/features/safari/types';
import { regionJourney } from '../fixtures/safari';
import { fieldPath } from '../fixtures/field-path';
import { useBagItem } from '../../src/features/safari/bag-model';
const opening: AdventureTask[] = ['oak','viridian','forest','pewter','moon','cerulean'];
const initial = (): SafariSession => ({...createSafariSession('new-bark-town'), adventure:{version:1,active:true,starterId:1,completed:[...opening]},bag:{repelSteps:250,charmEnabled:false}});
const placedStrength = (s: SafariSession) => (obstacles.maps as Record<string,{obstacles:{kind:string}[]}>)[s.zoneId]?.obstacles.some(o=>o.kind==='strength');

test('all 146 Johto locations have connected native land and Surf geometry', () => {
  const cleared: FieldObstacleState = {version:1,maps:Object.fromEntries(Object.entries(obstacles.maps).map(([id,m])=>[id,{revision:m.revision,removed:m.obstacles.map(o=>o.id),boulders:{}}]))};
  const journey=regionJourney('new-bark-town',zoneById('new-bark-town').start,'johto-hall-of-fame',cleared,{surf:true});
  expect(JOHTO_LOCATIONS).toHaveLength(146);
  expect(journey.locations).toEqual(JOHTO_LOCATIONS.map(z=>z.id).sort());
  for(const z of JOHTO_LOCATIONS){
    expect(isSafariSession(createSafariSession(z.id)),z.id).toBe(true);
    for(const exit of regionPortals(z.id)) expect(isWalkable(zoneById(exit.to),exit.arrival)||isWater(zoneById(exit.to),exit.arrival),`${z.id} → ${exit.to}`).toBe(true);
  }
});

test('three Elm partners restore unfinished SQL and keep existing rewards separate', async()=>{
  const SQL=await initSqlJs(),db=new SQL.Database(readFileSync('public/pokemon.sqlite'));
  try { for(const [id,name] of [[152,'Chikorita'],[155,'Cyndaquil'],[158,'Totodile']] as const){
    const s={...initial(),...createSafariSession(taskLocations['johto-elm'])};
    const active={...startAdventureTask(s,'johto-elm',id),draft:'-- unfinished Johto partner'};
    expect(restoreSafariSession(JSON.parse(JSON.stringify(active)))).toEqual(active);
    const query=adventureAssignment('adventure-johto-elm',{id,name}).sql;
    const reply=checkSafariQuery(db,query,id,'adventure-johto-elm'); expect(reply.passed).toBe(true);
    const caught=recordSafariReply(active,active.encounter!.id,reply,'2026-12-04T12:00:00.000Z');
    expect(caught.adventure).toMatchObject({starterId:1,johtoStarterId:id});
    expect(restoreSafariSession(JSON.parse(JSON.stringify(caught)))).toEqual(caught);
  }
  expect(startAdventureTask({...initial(),...createSafariSession(taskLocations['johto-elm'])},'johto-elm',1).encounter).toBeNull();
  expect(adventureRewardId('johto-champion')).toBe('safari:johto-v1:champion');
  expect(adventureRewardId('champion')).toBe('safari:kanto-v1:champion');
  expect(adventureRewardId('hoenn-champion')).toBe('safari:hoenn-v1:champion');
  }finally{db.close();}
});

test('all Johto studies require progress, grade the full SQL assignment and restore catches',async()=>{
 const SQL=await initSqlJs(),db=new SQL.Database(readFileSync('public/pokemon.sqlite'));
 const completed=[...opening];
 try{for(const task of JOHTO_TASKS){
   const story=JOHTO_STORY[task];
   const s:SafariSession={...initial(),...createSafariSession(taskLocations[task]),adventure:{version:1,active:true,starterId:1,johtoStarterId:152,battlesWon:isStoryStage(task)?[task]:[],completed:story.optional?[...opening,...JOHTO_MAIN_TASKS]:[...completed]}};
   expect(canStartTask(s,task),task).toBe(true);
   if(task!=='johto-elm') expect(canStartTask({...s,adventure:{...s.adventure!,completed:opening}},task),task).toBe(false);
   const active=startAdventureTask(s,task,task==='johto-elm'?152:undefined);
   expect(restoreSafariSession(JSON.parse(JSON.stringify(active)))).toEqual(active);
   expect(active.encounter?.shiny).toBe(task==='johto-rage');
   const reply=checkSafariQuery(db,story.sql,story.pokemon.id,`adventure-${task}`); expect(reply.passed,task).toBe(true);
   expect(checkSafariQuery(db,`SELECT * FROM pokedex WHERE id=${story.pokemon.id}`,story.pokemon.id,`adventure-${task}`).passed,task).toBe(false);
   const caught=recordSafariReply(active,active.encounter!.id,reply,'2026-12-04T12:00:00.000Z');
   expect(caught.adventure?.completed).toContain(task);expect(restoreSafariSession(JSON.parse(JSON.stringify(caught)))).toEqual(caught);
   if(!story.optional)completed.push(task);
 }
 expect(JOHTO_GYM_TASKS).toHaveLength(8);expect(JOHTO_MAIN_TASKS).toHaveLength(30);expect(JOHTO_OPTIONAL_TASKS).toHaveLength(8);
 expect(changeSafariRegion({...initial(),zoneId:'cerulean-city',regionPositions:{johto:{zoneId:'blackthorn-city',position:zoneById('blackthorn-city').start,direction:'up'}}},'johto').zoneId).toBe('new-bark-town');
 }finally{db.close();}
});

test('Johto main quest walks Elm to Lance and the Hall of Fame with real Surf and native crossings',async()=>{
 test.setTimeout(180000);
 const SQL=await initSqlJs(),db=new SQL.Database(readFileSync('public/pokemon.sqlite'));
 let session=initial();
  let sawSurf = false, pushes = 0;
  const travel = (destination: ZoneId) => {
    let crossings = 0;
    while (session.zoneId !== destination) {
      if (++crossings > 500) throw new Error(`Too many crossings to ${destination}`);
      let planned: FieldObstacleState | undefined = session.fieldObstacles;
      if (fieldUnlocked(session, 'cut')) {
        const maps = { ...(planned?.maps ?? {}) };
        for (const [id, entry] of Object.entries(obstacles.maps)) {
          const trees = entry.obstacles.map(o => o.id);
          if (trees.length) maps[id] = { revision: entry.revision, removed: [...new Set([...(maps[id]?.removed ?? []), ...trees])], boulders: maps[id]?.boulders ?? {} };
        }
        planned = { version: 1, maps };
      }
      const path = regionJourney(session.zoneId, session.position, destination, planned, { surf: fieldUnlocked(session, 'surf'), access: id => adventureAccess(session, id), stopAtDestination: true }).path;
      expect(path, `No route from ${session.zoneId} to ${destination}`).toBeDefined();
      let at = session.position, limit = 0, exit;
      for (const direction of path!) {
        limit++; exit = regionTravel(session.zoneId, at, direction); if (exit) break;
        at = movePosition(surfSurface(zoneById(session.zoneId)), at, direction);
      }
      expect(exit).toBeDefined();
      const directions = placedStrength(session) ? fieldPath(session, exit!) : path!.slice(0, limit);
      for (const [i, direction] of directions.entries()) {

        if (session.bag!.repelSteps === 0) session = { ...session, bag: useBagItem(session.bag!, session.catches, 'max-repel') };
        session = { ...session, direction };
        const delta = DIRECTION_STEP[direction], tile = { x: session.position.x + delta.x, y: session.position.y + delta.y };
        const object = obstacleAt(session.zoneId, tile, session.fieldObstacles);
        if (object) {
          const reply = applyObstacleCommand(session, { type: object.kind === 'strength' ? 'push' : 'clear', mapId: session.zoneId, id: object.id, at: tile, direction });
          expect(reply.session, `${object.kind} at ${session.zoneId}:${tile.x},${tile.y}`).not.toBe(session);
          session = reply.session; if (object.kind === 'strength') pushes++;
        }
        const portal = regionTravel(session.zoneId, session.position, direction), target = portal?.arrival ?? tile;
        if (session.fieldMode !== 'surfing' && isWater(zoneById(portal?.to ?? session.zoneId), target)) {
          const previous = session.steps; session = traverseClassic(session, `surf-${i}`); expect(session.steps).toBe(previous + 1); sawSurf = true;
        } else session = walkSafari(session, direction, 1, 0, `walk-${i}`);
        expect(session.encounter).toBeNull();
        expect(isSafariSession(session),JSON.stringify(session)).toBe(true);
      }
    }
    expect(session.zoneId).toBe(destination);
  };

 try{for(const task of JOHTO_MAIN_TASKS){
   expect(nextAdventureTask(session)).toBe(task);
   if (isStoryStage(task)) {
     travel(isSilverStage(task) ? silverStops[task][0] : taskLocations[task]);
     expect(canStartTask(session,task)).toBe(false);
     expect(regionalBattles(session).story).toBe(task);
     session = {...session,adventure:{...session.adventure!,battlesWon:[...session.adventure!.battlesWon??[],task]}};
   }
   travel(taskLocations[task]);expect(canStartTask(session,task),task).toBe(true);
   session=startAdventureTask(session,task,task==='johto-elm'?152:undefined);
   const p=taskPokemon[task];const reply=checkSafariQuery(db,adventureAssignment(`adventure-${task}`,p).sql,p.id,`adventure-${task}`);
   session=recordSafariReply(session,session.encounter!.id,reply,'2026-12-04T12:00:00.000Z');expect(session.encounter?.outcome,task).toBe('caught');
   session={...session,encounter:null,draft:'',grassSteps:0};
 }
 expect(sawSurf).toBe(true);
 expect(adventureRoute(session)?.next).toBe('johto-hall-of-fame');travel('johto-hall-of-fame');
 expect(nextAdventureTask(session)).toBeUndefined();expect(restoreSafariSession(JSON.parse(JSON.stringify(session)))).toEqual(session);
 // Optional sites remain reachable after the League, without replaying any main reward.
 for(const task of JOHTO_OPTIONAL_TASKS) { travel(taskLocations[task]);expect(canStartTask(session,task),task).toBe(true); }
 }finally{db.close();}
});
