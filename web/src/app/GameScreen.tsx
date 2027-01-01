import type { useWorkspace } from "./use-workspace";
import { SqlEditor } from "./components/SqlEditor";
import { SafariZone } from "../features/safari/SafariZone";
import { GiftItems } from "../features/pc/GiftItems";
import { Bag } from "../features/safari/Bag";
import { SafariParkLodge } from "../features/safari/SafariParkLodge";
import { rematch } from "../shared/pokemon/johto-battles";
import { localTeamSummary } from "../shared/pokemon/trainer-rosters";
import { trainerName } from "../features/battle/model";
import { StoryBattlePrompt, TrainerBattleWindow, BattleSqlPanel } from "../features/battle/TrainerBattle";
import { BATTLE_SCHEMA } from "../features/battle/sql";
import { SIGHTINGS_SCHEMA } from "../features/safari/park-sightings";
import { SaveRecovery } from "../shared/ui/SaveRecovery";
import { adventureChapter } from "../features/safari/adventure";
import { adventureRewardId } from "../shared/pokemon/activity";

type Workspace = ReturnType<typeof useWorkspace>;
export default function GameScreen({ workspace, flightRequested, onFlightOpened, onFly }: { workspace: Workspace; flightRequested: boolean; onFlightOpened: () => void; onFly: () => void }) {
  const { game, safari, showBag, busy, pc, actions, parkUnlocked, researchSchema, setPlayStyle, runEncounterResearch,
    encounters, today, safariFleeAfter, ballTheme, trainer, seenIds, editorSchema, autocomplete } = workspace;
  if (!game || !safari) return <p role="status">Loading exploration…</p>;
  const { trainerBattle, battleStage } = game;
  const { local, trainers, wild } = trainerBattle;
  const canBattle = !safari.session.park && !trainerBattle.battle && !pc.busy && !!pc.collection && !busy;
  const areaMusic = safari.areaMusic;
  const chapter = adventureChapter(safari.session);
  if (showBag) return <Bag training={<GiftItems pc={pc} disabled={busy || !!trainerBattle.battle || safari.phase !== "roaming" || !!safari.recovery} />} session={safari.session} canUse={!safari.recovery && safari.phase === "roaming" && !safari.slideMs && !busy} saveError={safari.saveError} onUse={safari.actions.useItem} onClose={actions.openSafari}
    onFly={onFly} />;
  return safari.recovery ? <SaveRecovery name={safari.session.park ? "Safari Zone" : "Adventure"} problem={safari.recovery} onStartNew={safari.actions.recover} />
        : safari.session.park && !parkUnlocked ? <section className="safari-park-locked" aria-label="Game window"><h2>Safari Zone</h2><p>The ranger is preparing your expedition. Choose your first partner with Professor Oak to enter.</p><button className="btn" onClick={() => actions.navigate("safari")}>Visit Professor Oak</button></section>
        : <SafariZone
          onOpeningSample={safari.actions.startOpeningSample}
          onFight={canBattle && wild ? () => trainerBattle.actions.start(wild) : undefined}
          battleError={canBattle && !battleStage ? trainerBattle.error : undefined}
          challenge={canBattle && trainers.length ? {start:trainerBattle.actions.start, beaten:trainerBattle.beaten} : undefined}
          localChallenge={canBattle && trainers.length > 0 && <div className="local-trainer">
            {local ? <button className="btn" onClick={() => trainerBattle.actions.start(local)}>Battle {trainerName(local)} · {localTeamSummary(local)}</button> : <strong>All local trainers defeated</strong>}
            <small>{trainers.filter(stage => trainerBattle.beaten.has(stage)).length}/{trainers.length} trainers · 40 XP each</small>
          </div>}
          storyPrompt={!safari.session.park && !trainerBattle.battle && battleStage && <StoryBattlePrompt key={battleStage} stage={battleStage} done={battleStage === rematch ? trainerBattle.beaten.has(rematch) : battleStage === "brock" && safari.session.adventure?.completed.includes("pewter") === true} busy={busy || pc.busy || !pc.collection} error={trainerBattle.error} onStart={() => trainerBattle.actions.start(battleStage)} onPc={() => actions.navigate("pc")} />}
          battleWindow={!safari.session.park && trainerBattle.battle && <TrainerBattleWindow battle={trainerBattle.battle} onPlayStyle={setPlayStyle} style={safari.session.playStyle ?? "hybrid"} busy={busy || trainerBattle.busy} saved={trainerBattle.saved} error={trainerBattle.battle.phase === "won" ? trainerBattle.error : ""} saveError={trainerBattle.saveError} onAction={id => trainerBattle.actions.action(id,safari.session.playStyle !== "sql")} onClose={trainerBattle.actions.close} onRetry={() => void trainerBattle.actions.retry()} />}
          battleSql={!safari.session.park && trainerBattle.battle && <BattleSqlPanel lastAssistedSql={trainerBattle.battle.lastAssistedSql} active={trainerBattle.battle.phase === "active"} assisted={safari.session.playStyle !== "sql"} battle={trainerBattle.battle} busy={busy || trainerBattle.busy} error={trainerBattle.battle.phase === "active" ? trainerBattle.error : ""} notice={trainerBattle.notice} results={trainerBattle.results} onEdit={trainerBattle.actions.edit} onSubmit={trainerBattle.actions.submit} onStop={() => actions.stop()}
            editor={controls => <SqlEditor draftKey={`battle:${trainerBattle.battle!.id}`} value={trainerBattle.battle!.draft} schema={[...researchSchema,...BATTLE_SCHEMA]} onChange={trainerBattle.actions.edit} onRun={trainerBattle.actions.submit} busy={busy || trainerBattle.busy} autocomplete={autocomplete} actions={controls}/>} />}
          onSkipIntroduction={safari.actions.skipIntroduction} key={safari.session.park ? "park" : "adventure"} parkControls={safari.session.park && <SafariParkLodge registeredIds={encounters.map(entry => entry.pokemon.id)} date={today} session={safari.session} disabled={busy || safari.phase !== "roaming" || pc.busy || pc.pendingCount > 0} onNext={safari.actions.newExpedition} onHabitat={safari.actions.changeZone} />} session={safari.session} phase={safari.phase} slideMs={safari.slideMs} today={today} busy={busy} saveError={safari.saveError} fleeAfter={safari.session.park ? null : safariFleeAfter} ballTheme={ballTheme} trainer={trainer} musicLink={areaMusic && <a href="#game-music">♫ Music</a>} onRegion={safari.actions.changeRegion} flightRequested={flightRequested} onFlightOpened={onFlightOpened}
          hallOfFame={chapter ? pc.collection?.captures.find(c => c.id === adventureRewardId(chapter.champion))?.activity?.hallOfFame : undefined} adventureReady={!!pc.collection && !pc.busy && !pc.pendingCount} onAdventure={safari.actions.setAdventure} onTask={safari.actions.startTask}
          seenIds={seenIds} onPin={safari.actions.setTarget} onPlayStyle={setPlayStyle} onAssisted={safari.actions.assistedCatch}
          onResearchQuery={sql => runEncounterResearch(sql, safari.session.park)} researchEditor={({ value, onChange, onRun, controls }) => <SqlEditor draftKey={safari.session.park ? "park-research" : "encounter-research"} value={value} schema={safari.session.park ? [...researchSchema, SIGHTINGS_SCHEMA] : researchSchema} onChange={onChange} onRun={onRun} busy={busy} autocomplete={autocomplete} actions={controls} />}
          onTutorial={safari.actions.tutorial} onExample={safari.actions.editDraft}
          registeredIds={encounters.map(entry => entry.pokemon.id)} results={safari.results} message={safari.message} error={safari.error} onMove={safari.actions.move} onZone={safari.actions.changeZone} onHoneyTree={safari.actions.checkHoneyTree}
          onSurf={safari.actions.surf} onDoor={safari.actions.door} onSmooth={safari.actions.setSmooth} onExplorationSave={safari.actions.saveExploration} onWild={safari.actions.interact} onObstacle={safari.actions.obstacle}
          onBag={() => actions.navigate("bag")} onPreview={safari.actions.preview} onSubmit={safari.actions.submit} onStop={() => actions.stop()} onLeave={safari.actions.leave} onPokedex={actions.openPokedex} onPc={() => actions.navigate("pc")}
          editor={controls => <SqlEditor draftKey={`safari:${safari.session.encounter?.id ?? "map"}`} value={safari.session.draft} schema={editorSchema}
            onChange={safari.actions.editDraft} onRun={safari.actions.submit} busy={busy} autocomplete={autocomplete} autoFocus actions={controls} />} />;
}
