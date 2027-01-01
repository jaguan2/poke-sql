import { chooseTurn } from '../fixtures/kanto-turn';
import { isStoryStage, storyTeams } from '../../src/shared/pokemon/trainer-rosters';
import { isSilverStage } from '../../src/shared/pokemon/johto-battles';
import { silverStops } from '../../src/features/safari/johto-encounters';
import type { TrainerBattle } from '../../src/features/battle/model';
import { downloadOfflinePacks } from '../fixtures/offline-packs';
import {test,expect,type Page} from '@playwright/test';
import johtoTracks from '../../src/features/music/johto-tracks.json' with {type:'json'};
import initSqlJs from 'sql.js';
import {readFileSync} from 'node:fs';
import {JOHTO_MAIN_TASKS,MAIN_ADVENTURE_TASKS,adventureAssignment,taskDetails,taskLocations,taskPokemon} from '../../src/features/safari/adventure';
import {JOHTO_STORY} from '../../src/features/safari/johto-story';
import {createSafariSession} from '../../src/features/safari/model';
import {checkSafariQuery} from '../../src/features/safari/assignments';
import {zoneById,type ZoneId} from '../../src/features/safari/zones';
import type {SafariSession} from '../../src/features/safari/types';
import {adventureRewardId,activityXp,type AdventureTask} from '../../src/shared/pokemon/activity';
import {applyCollectionCommand,createCollection,deposit} from '../../src/features/pc/model';
import {addTrainingXp,currentLevel} from '../../src/features/pc/progression';
import {collectionSnapshot} from '../fixtures/pc';
import {openSafariQuery,regionJourney} from '../fixtures/safari';
const opening=MAIN_ADVENTURE_TASKS.slice(0,6);
const saved=(page:Page):Promise<SafariSession>=>page.evaluate(()=>JSON.parse(localStorage.getItem('pokesql:safari')!));

test('Johto area recordings all play and seek offline',async({page,context})=>{
 test.setTimeout(90000);
 await page.goto('/');await expect(page.getByText('SQL available offline',{exact:true})).toBeVisible({timeout:30000});
 await downloadOfflinePacks(page, ['johto', 'music']); await context.setOffline(true);await page.reload();
 const audio=page.getByLabel('Music playback');
 for(const track of johtoTracks){
  await page.getByLabel('Music track').selectOption(track.id);
  await audio.click({position:{x:20,y:18}});
  await expect.poll(()=>audio.evaluate((a:HTMLAudioElement)=>!a.paused&&a.currentTime>0)).toBe(true);
  const target=await audio.evaluate((a:HTMLAudioElement)=>Math.min(10,a.duration/2));expect(target,track.title).toBeGreaterThan(0);
  await audio.evaluate((a:HTMLAudioElement,t)=>{a.currentTime=t;},target);
  await expect.poll(()=>audio.evaluate((a:HTMLAudioElement)=>a.currentTime)).toBeGreaterThan(target+.15);
  expect(await audio.evaluate((a:HTMLAudioElement)=>a.error)).toBeNull();await audio.evaluate((a:HTMLAudioElement)=>a.pause());
 }
});
async function seed(page: Page, tasks: AdventureTask[] = MAIN_ADVENTURE_TASKS, fillParty = false) {
  const SQL = await initSqlJs(), db = new SQL.Database(readFileSync('public/pokemon.sqlite'));
  let collection = { ...createCollection(), migrated: true };
  try {
    for (const task of tasks) {
      const pokemon = task === 'oak' ? { id: 1, name: 'Bulbasaur' } : taskPokemon[task];
      const sql = adventureAssignment(`adventure-${task}`, pokemon).sql;
      collection = deposit(collection, [{ id: adventureRewardId(task), pokemon: checkSafariQuery(db, sql, pokemon.id, `adventure-${task}`).safariPokemon,
        source: 'safari', sources: ['safari'], level: taskDetails[task].level, ball: 'poke-ball', attempts: 1, sql,
        location: zoneById(taskLocations[task]).name, caughtAt: '2026-12-04T12:00:00.000Z', firstRecordedAt: '2026-12-04T12:00:00.000Z',
        activity: { version: 1, kind: task, partyIds: [...collection.partyIds], ...(task === 'champion' ? { hallOfFame: collection.partyIds.map(captureId => { const c = collection.captures.find(c => c.id === captureId)!; return { captureId, pokemon: c.pokemon, level: currentLevel(addTrainingXp(c, activityXp(task))), shiny: false }; }) } : {}) } }]);
      if (fillParty && task !== 'oak' && collection.partyIds.length < 6) collection = applyCollectionCommand(collection, { type: 'party-add', id: adventureRewardId(task) });
    }
  } finally { db.close(); }
  await page.addInitScript(() => sessionStorage.setItem('pokesql:safari-controls-seen', 'yes'));
  await page.goto('/');
  await page.getByRole('button', { name: 'PC Boxes', exact: true }).click();
  await expect(page.locator('.pc-box').first()).toBeVisible();
  await page.evaluate(collection => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('pokesql-collection-v1', 1);
    request.onsuccess = () => {
      const db = request.result, tx = db.transaction(['captures', 'metadata'], 'readwrite');
      tx.objectStore('captures').clear();
      for (const capture of collection.captures) tx.objectStore('captures').put(capture);
      const { captures: _, ...metadata } = collection;
      tx.objectStore('metadata').put(metadata, 'state');
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onabort = tx.onerror = () => { db.close(); reject(tx.error); };
    };
    request.onerror = () => reject(request.error);
  }), collection);
  const session: SafariSession = { ...createSafariSession('cerulean-city'), catches: tasks.length,
    adventure: { version: 1, active: true, starterId: 1, ...(tasks.includes("hoenn-birch") ? { hoennStarterId: 252 } : {}), completed: [...tasks] } };
  await page.evaluate(session => localStorage.setItem('pokesql:safari', JSON.stringify(session)), session);
}

async function at(page: Page, id: ZoneId, position = zoneById(id).start, direction: SafariSession['direction'] = 'up', smooth = false) {
  const zone = zoneById(id);
  await page.evaluate(({ zone, position, direction, smooth }) => {
    const session = JSON.parse(localStorage.getItem('pokesql:safari')!);
    localStorage.setItem('pokesql:safari', JSON.stringify({ ...session, zoneId: zone.id, layoutRevision: zone.layoutRevision ?? 0,
      position, direction, fieldMode: undefined, encounter: null, draft: '',
      exploration: smooth ? { enabled: true, mapId: zone.id, x: position.x, y: position.y, direction, mode: 'walking', autoSurf: false } : undefined,
      visited: [...new Set([...session.visited, zone.id])] }));
  }, { zone, position, direction, smooth });
  await page.reload(); await page.getByRole('button', { name: 'Explore', exact: true }).click();
}


test.describe('Johto adventure in the production browser',()=>{
 test.use({hasTouch:true});
 for(const viewport of [{width:1440,height:1000},{width:820,height:1180},{width:1180,height:820}]){
  test(`Elm, all badges, the League and Hall of Fame persist offline at ${viewport.width}px`,async({page,context},info)=>{
   test.setTimeout(360000);await page.setViewportSize(viewport);await page.emulateMedia({reducedMotion:'reduce'});
   await seed(page,opening,true);
   // Geometry is walked separately by the engine journey. Here every dialogue,
   // explicit catch query and durable PC receipt runs through the real renderer.
   for(const task of JOHTO_MAIN_TASKS){
    if (task === 'johto-mr-pokemon') {
      await at(page,'route-29');
      await page.getByRole('button',{name:/^Battle Youngster Finn/}).click();
      await page.getByRole('group',{name:'Battle moves'}).getByRole('button').first().click();
      await expect.poll(async()=>JSON.parse((await page.evaluate(()=>localStorage.getItem('pokesql:trainer-battle')))! ).turn).toBe(1);
      const leave = page.getByRole('button',{name:/^(Continue journey|Forfeit battle)$/});
      await leave.click();
    }
    if (task === 'johto-ilex' || task === 'johto-director' || task === 'johto-victory') {
      await page.getByRole('button',{name:'PC Boxes',exact:true}).click();
      for (const slot of [1,2,3]) {
        await page.getByRole('button',{name:new RegExp('^Slot '+slot+':')}).click();
        const evolve=page.getByRole('button',{name:/^Evolve into/});
        while(await evolve.isVisible()) {
          const name=await evolve.textContent();
          await evolve.click();
          await expect(page.getByRole('button',{name:name!,exact:true})).toHaveCount(0);
        }
      }
    }
    if (isStoryStage(task)) {
      await at(page,isSilverStage(task) ? silverStops[task][0] : taskLocations[task]);
      const button = (name:string) => page.getByRole('button',{name,exact:true});
      await button('Continue').click();
      await button('Battle '+storyTeams[task][0]).click();
      const read = ():Promise<TrainerBattle> => page.evaluate(()=>JSON.parse(localStorage.getItem('pokesql:trainer-battle')!));
      await expect(button('Guard')).toBeVisible();
      let battle = await read();
      expect(battle.stage).toBe(task);
      if (task==='johto-champion') await page.screenshot({path:info.outputPath('lance.png')});
      if (task==='johto-victory') await page.screenshot({path:info.outputPath('silver.png')});
      while (battle.phase==='active' && battle.turn<100) {
        const action = chooseTurn(battle);
        if(action.kind==='move') await page.getByRole('group',{name:'Battle moves'}).getByRole('button').filter({hasText:action.name}).first().click();
        else if(action.kind==='guard') await button('Guard').click();
        else if(action.kind==='potion') await page.getByRole('button',{name:/^Potion/}).click();
        else await page.getByRole('group',{name:'Battle party'}).getByRole('button').nth(battle.party.findIndex(p=>p.id===action.partyId)).click();
        await expect.poll(async()=> (await read()).turn).toBe(battle.turn+1);
        battle=await read();
      }
      expect(battle.phase,task).toBe('won');
      await button('Continue journey').click();
      expect((await collectionSnapshot(page)).trainerVictories?.filter(v=>v.stage===task)).toHaveLength(1);
    }
    const story=JOHTO_STORY[task];await at(page,story.location as ZoneId);
    const game=page.getByRole('region',{name:'Game window',exact:true});
    const dialogue=game.getByRole('region',{name:story.title,exact:true});await expect(dialogue).toBeVisible();
    if(task==='johto-elm'){
      await expect(dialogue.getByRole('button',{name:/^Choose /})).toHaveCount(3);
      expect((await collectionSnapshot(page)).captures).toHaveLength(opening.length);
      await dialogue.screenshot({path:info.outputPath('elm-starters.png')});
    }
    await dialogue.getByRole('button',{name:task==='johto-elm'?'Choose Totodile':isStoryStage(task)?'Start research':story.action,exact:task!=='johto-elm'}).tap();
    if (task === 'johto-rage' || task === 'johto-sudowoodo') {
      await page.getByRole('button',{name:'Fight',exact:true}).click();
      await expect(page.getByRole('region',{name:'Trainer battle'})).toBeVisible();
      const wild=await page.evaluate(()=>JSON.parse(localStorage.getItem('pokesql:trainer-battle')!).opponents[0]);
      expect(wild.shiny).toBe(task==='johto-rage');
      expect(wild.pokemonId).toBe(story.pokemon.id);
      if(task==='johto-rage') {
        await expect(page.locator('.trainer-combatant.is-opponent img')).toHaveCSS('filter', /hue-rotate/);
        await page.screenshot({path:info.outputPath('lake-of-rage.png')});
      }
      await page.getByRole('button',{name:'Forfeit battle'}).click();
    }
    await openSafariQuery(page);
    if(task==='johto-falkner'){
      await page.locator('.cm-content').fill('SELECT 1;');await page.getByRole('button',{name:'Catch Pokémon',exact:true}).click();
      await expect(page.getByText('Not quite.',{exact:false})).toBeVisible();
      expect((await collectionSnapshot(page)).captures).toHaveLength(opening.length+3);
    }
    await page.locator('.cm-content').fill(task==='johto-elm'?'SELECT id,name,type1 FROM pokedex WHERE id=158;':story.sql);
    if(task==='johto-elm'){
      await page.reload();await page.getByRole('button',{name:'Explore',exact:true}).click();await openSafariQuery(page);
      await expect(page.locator('.cm-content')).toContainText('id=158');
      expect((await collectionSnapshot(page)).captures).toHaveLength(opening.length);
    }
    await page.getByRole('button',{name:'Catch Pokémon',exact:true}).click();await page.getByRole('button',{name:'Keep exploring',exact:true}).click();
    await expect.poll(async()=>(await collectionSnapshot(page)).captures.filter(c=>c.id===adventureRewardId(task)).length).toBe(1);
    if(task==='johto-whitney'||task==='johto-radio') await game.screenshot({path:info.outputPath(`${task}-map.png`)});
   }
   const collection=await collectionSnapshot(page);expect(collection.captures).toHaveLength(opening.length+JOHTO_MAIN_TASKS.length);
   expect(collection.partyIds).toHaveLength(6);
   const champion=collection.captures.find(c=>c.id===adventureRewardId('johto-champion'))!;
   expect(champion.activity?.hallOfFame).toHaveLength(collection.partyIds.length);
   expect(collection.captures.find(c=>c.id===adventureRewardId('johto-elm'))?.pokemon.name).toBe('Totodile');
   expect(collection.captures.find(c=>c.id===adventureRewardId('johto-rage'))?.shiny).toBe(true);
   await expect(page.getByRole('complementary',{name:'Adventure objective'})).toContainText('Badges · 8/8');
   const s=await saved(page),path=regionJourney(s.zoneId,s.position,'johto-hall-of-fame',undefined,{stopAtDestination:true}).path!;
   await page.locator('.safari-map').focus();for(const direction of path)await page.keyboard.press(`Arrow${direction[0].toUpperCase()}${direction.slice(1)}`);
   const hall=page.getByRole('region',{name:'Game window',exact:true}).getByRole('region',{name:'Hall of Fame',exact:true});
   await expect(hall).toContainText('Johto Champion');await expect(hall).toContainText('Venusaur');await hall.screenshot({path:info.outputPath('johto-hall.png')});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
   await expect(page.getByText('SQL available offline',{exact:true})).toBeVisible({timeout:60000});await downloadOfflinePacks(page, ['johto', 'music']); await context.setOffline(true);await page.reload();
   await page.getByRole('button',{name:'Explore',exact:true}).click();await expect(hall).toBeVisible();expect((await collectionSnapshot(page)).captures).toHaveLength(collection.captures.length);
   expect((await collectionSnapshot(page)).captures.find(c=>c.id===champion.id)?.activity?.hallOfFame).toEqual(champion.activity?.hallOfFame);
   await at(page,'new-bark-town');
   await expect(page.getByRole('region',{name:'Silver story'})).toContainText('Elm invited me back');
   await page.getByRole('button',{name:'Continue',exact:true}).click();
   await page.getByRole('button',{name:'Battle Silver'}).click();
   await expect(page.getByRole('region',{name:'Trainer battle'})).toContainText('Opponent 1 / 6');
  });
 }
});
