import type { PlayStyle } from "./types";
import { sessionZone } from "./zones";
import { EncounterResearch, type ResearchEditorProps } from "./EncounterResearch";
import { targetEncounters, encounterRequirement, type MapTarget } from "./encounter-catalog";
import { QueryAction } from "../../shared/ui/QueryAction";
import { createBag, shinyOdds, SHINY_ODDS } from "./bag-model";
import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { SAFARI_ZONES, WEATHER, encounterSpecies, featuredZone, hasIce, weatherFor, waterSpecies, zoneById } from "./zones";
import type { Direction, ZoneId } from "./zones";
import type { SafariFleeLimit, SafariPhase, SafariSession } from "./types";
import { safariAssignment } from "./assignments";
import { isFieldAssignment } from "./field-assignments";
import type { TrainerId } from "../../shared/trainer/profile";
import { SafariMap } from "./SafariMap";
import worldManifest from "./world-assets.json" with { type: "json" };
import { SmoothOverworld } from "./world/SmoothOverworld";
import { SafariSounds } from "./SafariSounds";
import { SafariFieldGuide, WaterFieldGuide } from "./SafariFieldGuide";
import { SafariBattleScene } from "./SafariBattleScene";
import { SafariPokedexEntry } from "./SafariPokedexEntry";
import { SafariEvents } from "./SafariEvents";
import { SafariFledSummary } from "./SafariFledSummary";
import { visibleSafariPokemonId } from "./model";
import { RegionMap, RegionTown } from "./RegionMap";
import { regionFor, regionalRoute } from "./regions";
import type { RegionId } from "./regions";
import type { QueryResult } from "../../shared/sql/types";
import { QueryResults } from "../../shared/ui/QueryResults";
import "./SafariZone.css";
import { useFlyTravel } from "./use-fly-travel";
import { FlightScene } from "./FlightScene";
import { obstacleZone } from "./obstacles";
import type { ObstacleCommand } from "./obstacle-model";
import { AdventurePanel, AdventureObjective, AdventureSqlHelp } from "./AdventurePanel";
import { silverStops } from "./johto-encounters";
import { pendingSilver, adventureChapter, activitySpecies, adventureAccess, adventureTaskFor, inAdventure, isAdventureAssignment, taskDetails } from "./adventure";
import { adventureRoute, targetRoute } from "./adventure-route";
import type { AdventureTask } from "../../shared/pokemon/activity";
import { TutorialSqlGuide, TutorialWorld } from "./SafariTutorial";
import { HallOfFame } from "./HallOfFame";
import type { HallOfFameMember } from "../../shared/pokemon/activity";
import { tutorialActive } from "./tutorial";

export function SafariZone({ session, phase, slideMs, today, busy, saveError, fleeAfter, results, error, message, editor, musicLink, onMove, onSurf, onDoor, onZone, onRegion, onHoneyTree, onPreview, onSubmit, onStop, onLeave, onBag, onPokedex, onPc, registeredIds, ballTheme, trainer, onSmooth, onExplorationSave, onWild, onObstacle, flightRequested, onFlightOpened, hallOfFame, adventureReady = true, onAdventure, onTask, onTutorial, onExample, seenIds, onPin, onPlayStyle, onAssisted, onResearchQuery, researchEditor, parkControls, onSkipIntroduction, battleWindow, battleSql, storyPrompt, challenge, localChallenge, onFight, battleError, onOpeningSample }: {
  session: SafariSession; phase: SafariPhase; slideMs: number; today: string; busy: boolean; saveError: boolean; fleeAfter: SafariFleeLimit; registeredIds: readonly number[]; ballTheme: string; trainer: TrainerId;
  results: QueryResult[]; error: string; message: string; editor: (controls: ReactNode) => ReactNode; musicLink?: ReactNode;
  onMove: (direction: Direction) => void; onZone: (id: ZoneId) => void; onPreview: () => void; onSubmit: () => void;
  onRegion: (id: RegionId) => void;
  onHoneyTree: () => void; onSkipIntroduction: () => void;
  onBag: () => void; onStop: () => void; onLeave: () => void; onPokedex: () => void; onPc: () => void;
  onSurf: () => void; onDoor: (at: { x: number; y: number }, snapshot: NonNullable<SafariSession["exploration"]>, steps: number) => void;
  onSmooth: (enabled: boolean) => void;
  onExplorationSave: (snapshot: NonNullable<SafariSession["exploration"]>, steps: number) => void;
  onWild: (pokemonId: number, id: string, aquatic: boolean, snapshot: NonNullable<SafariSession["exploration"]>, steps: number) => void;
  flightRequested?: boolean; onFlightOpened?: () => void;
  onObstacle: (command: ObstacleCommand, snapshot?: NonNullable<SafariSession["exploration"]>, steps?: number) => void;
  hallOfFame?: readonly HallOfFameMember[];
  adventureReady?: boolean; onAdventure: (active: boolean) => void; onTask: (task: AdventureTask, starterId?: number) => void;
  seenIds: readonly number[]; onPin: (target?: MapTarget) => void;
  onPlayStyle: (style: PlayStyle) => void; onAssisted: () => void;
  onResearchQuery: (sql: string) => Promise<{ results?: QueryResult[]; error?: string }>;
  parkControls?: ReactNode; battleWindow?: ReactNode; battleSql?: ReactNode; storyPrompt?: ReactNode; challenge?: import("./FieldDialogue").LocalChallenge; localChallenge?: ReactNode; onFight?: () => void; battleError?: string; onOpeningSample: () => void;
  researchEditor: (props: ResearchEditorProps) => ReactNode;
  onTutorial: (action: "start" | "skip") => void; onExample: (sql: string) => void;
}) {
  const assisted = session.playStyle === "assisted";
  const [researchRequest, setResearchRequest] = useState<{ sql: string }>();
  const target = session.target && (targetEncounters(session.target)[0] ?? (session.park ? { pokemon_name: sessionZone({ zoneId: session.target.zoneId, park: session.park }).species.find(p => p.id === session.target!.pokemonId)?.name ?? "Pokémon", location: zoneById(session.target.zoneId).name, location_id: session.target.zoneId, region: "Safari Zone", method: "Grass", base_chance: null, task_id: null, pokemon_id: session.target.pokemonId } : undefined));
  const bag = session.bag ?? createBag();
  const zone = sessionZone(session);
  const region = regionFor(session.zoneId);
  const chapter = adventureChapter(session);
  const safe = zone.species.length === 0;
  const featured = featuredZone(today);
  const weather = weatherFor(zone, today);
  const areas = useRef<HTMLDetailsElement>(null);
  const species = activitySpecies(session) ?? encounterSpecies(zone, session.encounter?.source).find(species => species.id === session.encounter?.pokemonId)
    ?? (session.encounter?.source === "overworld-water" ? waterSpecies.find(species => species.id === session.encounter?.pokemonId) : undefined);
  const assignment = species && session.encounter ? safariAssignment(session.encounter.assignmentId, species) : null;
  const route = useMemo(() => session.target ? targetRoute(session) : adventureRoute(session), [session.zoneId, session.position, session.fieldObstacles, session.adventure, session.encounter, session.target]);
  const rival = pendingSilver(session);
  const task = session.encounter ? adventureTaskFor(session.encounter.assignmentId) : undefined;
  const roaming = phase === "roaming";
  const actionsDisabled = !roaming || busy || slideMs > 0 || !!battleWindow;
  const flight = useFlyTravel({ session, disabled: actionsDisabled, trainer, onZone, onRegion, onSmooth });
  const exploring = roaming || phase === "rustling";
  const encounter = session.encounter;
  const [queryEncounterId, setQueryEncounterId] = useState<string>();
  const showQuery = !assisted && phase === "battle" && encounter?.id === queryEncounterId;
  const fieldwork = isFieldAssignment(encounter?.assignmentId) || !!encounter && isAdventureAssignment(encounter.assignmentId);
  const canSubmit = session.draft.trim().length > 0;
  const remaining = encounter?.fleeAfter == null ? null : encounter.fleeAfter - encounter.attempts;
  const scene = useRef<HTMLDivElement>(null);
  const expedition = useRef<HTMLElement>(null), previousPhase = useRef(phase);
  const caughtSummary = useRef<HTMLDivElement>(null);
  const queryPanel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (phase === "roaming" && previousPhase.current !== phase) expedition.current?.scrollIntoView({ block: "start" });
    previousPhase.current = phase;
  }, [phase]);
  useEffect(() => {
    if (showQuery) {
      queryPanel.current?.scrollIntoView({ block: "nearest" });
    } else if (phase === "battle") scene.current?.querySelector<HTMLButtonElement>('button[aria-label="Catch Pokémon"]')?.focus({ preventScroll: true });
  }, [showQuery, phase]);
  useEffect(() => {
    if (phase === "caught") {
      caughtSummary.current?.scrollIntoView({ block: "nearest" });
      caughtSummary.current?.focus({ preventScroll: true });
    } else scene.current?.scrollIntoView({ block: phase === "catching" ? "center" : "nearest" });
  }, [phase]);
  const gameplay = roaming && !flight.plan ? <>
    {chapter && session.zoneId === chapter.hall && session.adventure?.completed.includes(chapter.champion) && <HallOfFame region={chapter.name as "Kanto" | "Hoenn" | "Johto"} party={hallOfFame} />}
    <TutorialWorld session={session} disabled={actionsDisabled || !adventureReady} onAction={onTutorial} />
    {storyPrompt}
    <AdventurePanel key={`${session.zoneId}:${session.adventure?.active}:${session.adventure?.completed.join(",")}`} session={session} disabled={actionsDisabled || !adventureReady} onTask={onTask} />
  </> : null;
  const fieldGuide = (session.exploration?.enabled && session.exploration.mode === "surfing" || session.fieldMode === "surfing") ? <WaterFieldGuide registeredIds={registeredIds} zone={zone} />
        : safe ? <aside className="safari-field-guide"><h3>SQL field notes</h3><p>Choose an encounter in the game window to open its SQL task here.</p><p>Use Schema &amp; guide to look up tables and columns.</p></aside>
        : <SafariFieldGuide visible={session.exploration?.enabled} shinyOdds={shinyOdds(bag, session.catches)} zone={zone} registeredIds={registeredIds} weather={weather} previousId={session.exploration?.enabled ? undefined : session.lastCatch?.pokemon.id} date={today} />;
  const researchPanel = <EncounterResearch key={session.park ? "park" : "regional"} park={session.park} area={session.park || region ? zone.id : undefined} target={session.target} request={researchRequest} onRequestLoaded={() => setResearchRequest(undefined)} busy={busy} onQuery={onResearchQuery} onStop={onStop} onPin={onPin} editor={researchEditor} />;
  return <section ref={expedition} className={`safari-zone safari-${zone.id}${battleWindow ? " in-trainer-battle" : ""}`} style={{ "--safari-accent": zone.accent, "--safari-canopy": zone.canopy, "--safari-ground": zone.ground } as CSSProperties} aria-labelledby="safari-title">
    <AdventureObjective session={session} />
    <header className="safari-heading"><div><h2 id="safari-title">{session.park ? "Safari Zone" : region?.name ?? "Safari Zone"}</h2></div><div className="safari-pass"><span>Pokémon caught</span><strong>{session.catches.toString().padStart(2, "0")}</strong></div></header>
    {saveError && <p className="notice" role="status">Your expedition could not be saved. Keep this window open to retain the current encounter.</p>}
    <div className={battleWindow ? "safari-workspace safari-encounter has-sidebar" : exploring ? "safari-workspace safari-expedition" : `safari-workspace safari-encounter is-${phase}${showQuery || assisted || phase === "fled" ? " has-sidebar" : ""}`}>
      <section className="safari-game-window" aria-label="Game window">
        <div className="safari-field-heading"><strong>{zone.routeName}</strong>{musicLink}<span className="safari-live">{WEATHER[weather].icon} {WEATHER[weather].name}</span></div>
    {roaming && parkControls}
    {!battleWindow && <div className="safari-toolbar">
    <label>Play style <select aria-label="Play style" value={session.playStyle ?? "hybrid"} disabled={busy} onChange={e => onPlayStyle(e.target.value as PlayStyle)}><option value="hybrid">Hybrid</option><option value="sql">Write SQL</option><option value="assisted">Assisted</option></select></label>
    <div className="safari-sound-controls"><SafariSounds phase={phase} /></div>
    {!session.park && <RegionMap key={session.zoneId} session={session} disabled={actionsDisabled || !!flight.plan} onTravel={flight.travel} onRegion={flight.resume} flightRequested={flightRequested} onFlightOpened={onFlightOpened} registeredIds={registeredIds} seenIds={seenIds} onPin={onPin} onResearch={sql => setResearchRequest({ sql })} />}
    {flight.error && <p className="notice" role="alert">{flight.error}</p>}
    {flight.plan && <FlightScene plan={flight.plan} stage={flight.stage} reduced={flight.reduced} trainer={trainer} onCancel={flight.cancel} onSkip={flight.skip} />}
    {roaming && <div className="overworld-mode"><label>Movement <select aria-label="Exploration movement" value={session.exploration?.enabled ? "smooth" : "classic"}
      onChange={e => onSmooth(e.target.value === "smooth")}><option value="classic">Classic</option><option value="smooth" disabled={!Object.prototype.hasOwnProperty.call(worldManifest.maps, session.zoneId)}>Smooth overworld</option></select></label>
      {session.exploration?.enabled && <span>Choose a visible Pokémon. Correct SQL guarantees capture; retries are unlimited.</span>}</div>}
    {!session.park && <details className="safari-area-picker" ref={areas}><summary><strong>{region ? "Safari habitats" : `${zone.icon} ${zone.name}`}</strong><span>Choose from {SAFARI_ZONES.length} habitats</span></summary><nav className="safari-zones" aria-label="Safari areas">{SAFARI_ZONES.map(area => <button key={area.id} aria-pressed={area.id === session.zoneId} disabled={actionsDisabled || !adventureAccess(session, area.id)} onClick={() => { onZone(area.id); if (areas.current) { areas.current.open = false; areas.current.querySelector("summary")?.focus(); } }}><span>{area.icon}</span><strong>{area.name}</strong><small>{!adventureAccess(session, area.id) ? "Earn the Cascade Badge" : area.id === featured ? "★ Featured today" : "Open to explore"}</small></button>)}</nav></details>}
    {!region && <div className="safari-day-note">Today's featured area: <strong>{zoneById(featured).name}</strong><span>{today} · UTC</span></div>}
    {exploring && !safe && !session.exploration?.enabled && !session.adventure?.active && <p className="safari-rules">{session.park ? "Safari expedition · Unlimited attempts" : fleeAfter === null ? "Relaxed practice · Unlimited attempts" : `Pokémon flee after ${fleeAfter} incorrect answers`}{!session.park && ". Change this in Settings."}</p>}
    {exploring && <div className="safari-item-bar"><button className="btn" disabled={actionsDisabled} onClick={onBag}>Bag</button><span role="status">{bag.repelSteps > 0 ? `Repel · ${bag.repelSteps} steps left` : "Repel inactive"}{shinyOdds(bag, session.catches) < SHINY_ODDS ? " · Shiny Charm active" : ""}</span></div>}
    {roaming && !session.park && chapter && <button className="btn" disabled={actionsDisabled || !adventureReady} onClick={() => onAdventure(!inAdventure(session))}>{inAdventure(session) ? "Free Roam" : session.adventure ? "Continue adventure" : "Visit Professor Oak"}</button>}
    {roaming && !session.park && session.adventure?.openingStory !== 1 && <button className="btn" disabled={actionsDisabled || !adventureReady} onClick={onOpeningSample}>Play Kanto story</button>}
    </div>}
        {(phase === "rustling" || phase === "entering") && <button className="btn safari-skip-intro" disabled={busy} onClick={onSkipIntroduction}>Skip introduction</button>}
        {roaming && message && <p className="notice" role="status">{message}</p>}
        {exploring && !region && !session.park && <SafariEvents date={today} disabled={actionsDisabled} previousId={session.lastCatch?.pokemon.id} registeredIds={registeredIds} onZone={onZone} />}
        {battleError && <p className="error-panel" role="alert">{battleError}</p>}
        {battleWindow ? battleWindow : exploring ? <div className="safari-field">
      {target && <p className="safari-tracked-target" role="status">Tracking {target.pokemon_name} · {target.location}. {session.zoneId === target.location_id ? session.park ? "Search the grass and rustling patches here." : `Search here: ${targetEncounters(session.target!).map(e => e.method).join(", ")}.` : session.park ? "Use the Safari park map to visit this habitat." : region?.name !== target.region ? `Open Region map → ${target.region}. ${encounterRequirement(session, target)}` : encounterRequirement(session, target)} <button className="btn" disabled={busy} onClick={() => onPin()}>Clear target</button></p>}
      {route && <p className="adventure-route" role="status">{route.instruction}</p>}
      {session.exploration?.enabled ? <SmoothOverworld onDoor={onDoor} session={session} trainer={trainer} date={today} registeredIds={registeredIds} onSave={onExplorationSave} onInteract={onWild} onPokedex={onPokedex} onObstacle={onObstacle} airborne={flight.airborne} challenge={challenge} gameplay={gameplay} />
        : <SafariMap onSmooth={() => onSmooth(true)} onSurf={onSurf} questExit={route} trainer={trainer} zone={obstacleZone(zone, session.fieldObstacles)} session={session} active={roaming && !busy} slideMs={slideMs} rustling={phase === "rustling"} weather={weather} date={today} onMove={onMove} onHoneyTree={onHoneyTree} onObstacle={onObstacle} airborne={flight.airborne} challenge={challenge} gameplay={gameplay} />}
      {hasIce(zone) && <p className="safari-ice-help">On slick ice, you slide straight ahead until you reach firm ground or an obstacle.</p>}
      {!flight.plan && !actionsDisabled && localChallenge}
      <div className="safari-ranger-note"><span aria-hidden="true">{safe ? "↕" : "✦"}</span><p>{session.exploration?.enabled ? "Approach a visible Pokémon and choose Interact. Use Surf / Land at a shoreline; open Region map to travel elsewhere." : bag.repelSteps > 0 ? "Repel keeps walking encounters away. Open your Bag to check the remaining steps." : region ? safe ? "Walk through a marked exit to continue your journey. Open Region map to find your way." : regionalRoute(zone.id)?.kind === "cave" ? "Pokémon appear while walking through the cave. Follow marked exits to continue." : zone.encounterTerrain === "snow" ? "Search the snowdrifts for Pokémon. Follow marked exits to continue." : zone.encounterTerrain === "sand" ? "Search the rough sand for Pokémon. Follow marked exits to continue." : "Walk into tall grass to encounter Pokémon. Follow marked exits to reach the next town or route." : "Walk onto the sparkle for a guaranteed encounter. Talk to the ranger near the trailhead for a rare sighting. Open Route map to find both."}</p></div>
          {safe && <RegionTown zoneId={zone.id} smooth={session.exploration?.enabled || session.fieldMode === "surfing"} onPc={onPc} onPokedex={onPokedex} />}
        </div> : species && assignment && encounter ? <>
      {tutorialActive(session) && session.tutorial?.step === "sql" && phase === "battle" && !showQuery && !assisted && <p className="tutorial-game-tip">Choose Catch to open your first SQL task beside the game.</p>}
      <SafariBattleScene trainer={trainer} ref={scene} key={encounter.id} species={species} zone={zone} phase={phase} encounter={encounter} registered={registeredIds.includes(species.id)} ballTheme={ballTheme}
        assisted={assisted} commands={{ busy, onFight, queryOpen: showQuery, assisted, onCatch: assisted ? onAssisted : () => setQueryEncounterId(showQuery ? undefined : encounter.id), onLeave }} />
          {phase === "fled" && <div className="safari-catch-summary"><button className="btn btn-primary" onClick={onLeave}>Keep exploring</button></div>}
          {phase === "caught" && <div className="safari-catch-summary" ref={caughtSummary} tabIndex={-1} role="region" aria-label="Caught Pokémon details"><SafariPokedexEntry pokemon={session.lastCatch!.pokemon} shiny={encounter.shiny} /><p>{message || `${species.name} is registered in your collection.`} {session.lastCatch?.assisted ? "Assisted catch." : ""} Completed in {encounter.attempts} {encounter.attempts === 1 ? "query" : "queries"}.</p>{task && <p className="adventure-reward">{rival ? silverStops[rival][1] : taskDetails[task].reward}</p>}<div><button className="btn btn-primary" onClick={onLeave}>Keep exploring</button><button className="btn" onClick={onPokedex}>View Pokédex</button><button className="btn" onClick={onPc}>Open PC Boxes</button></div></div>}
        </> : null}
      </section>
      {battleSql || (exploring ? <div className="safari-research-sidebar">{session.park ? <>{researchPanel}<details><summary>Encounter chances</summary>{fieldGuide}</details></> : <>{fieldGuide}{researchPanel}</>}
        </div> : assisted && assignment && encounter ? <aside className="safari-assignment"><h3>Assisted play</h3><p>Use Catch in the game window. It runs this encounter’s SQL and saves the usual rewards.</p><details className="safari-assisted-sql"><summary>Show SQL</summary><pre><code>{assignment.sql}</code></pre></details><button className="btn" disabled={busy} onClick={() => onPlayStyle("sql")}>Write SQL instead</button>{busy && <button className="btn" onClick={onStop}>Stop catch query</button>}{error && <p className="error-panel" role="alert">{error}</p>}</aside>
        : phase === "fled" && species && assignment && encounter ? <SafariFledSummary name={visibleSafariPokemonId(encounter, phase) === undefined ? undefined : species.name} attempts={encounter.attempts} assignment={assignment} draft={session.draft} feedback={message} results={results} />
        : showQuery && assignment && encounter ? <div className="safari-assignment" ref={queryPanel}><div className="safari-assignment-heading"><div><span className="eyebrow">{assignment.topic}</span><h3>{assignment.title}</h3></div></div><p>{assignment.prompt}</p>
        {tutorialActive(session) && session.tutorial?.step === "sql" && species && <TutorialSqlGuide name={species.name} busy={busy} onUseExample={onExample} onSkip={() => onTutorial("skip")} />}
        {task && !(tutorialActive(session) && session.tutorial?.step === "sql") && <AdventureSqlHelp task={task} sql={assignment.sql} disabled={busy} onExample={onExample} />}
        <div className="safari-chances" data-urgent={remaining !== null && remaining <= 2} role="status">
          <strong>{remaining === null ? "Unlimited attempts" : `${remaining} ${remaining === 1 ? "chance" : "chances"} remaining`}</strong>
          {remaining !== null && <progress max={encounter.fleeAfter!} value={remaining} aria-label="Catch chances remaining" />}
          <span>{fieldwork ? remaining === null ? "Preview queries freely. Run query checks your answer; retries are unlimited." : "Run queries freely. Only an incorrect throw uses a chance." : remaining === null ? "Take your time. This Pokémon will stay while you practice." : `Flees after ${encounter.fleeAfter} incorrect answers. Hints, SQL errors and stopped queries keep your chances.`}</span>
        </div>
        <details><summary>Need a hint?</summary><p>{assignment.hint}</p></details>
        {editor(<div className="safari-query-actions">
          {fieldwork && <button className="btn" disabled={busy || !canSubmit} onClick={onPreview}>Preview SQL</button>}
          <span>{encounter.attempts} {fieldwork ? encounter.attempts === 1 ? "throw" : "throws" : encounter.attempts === 1 ? "checked query" : "checked queries"}</span>
          <QueryAction className="safari-catch-submit" busy={busy} disabled={!canSubmit} runAriaLabel="Catch Pokémon" stopLabel="Stop catch query" onRun={onSubmit} onStop={onStop} />
        </div>)}
        {error && <p className="error-panel" role="alert">{error}</p>}{message && <p className="notice" role="status">{message}</p>}
        {results.length > 0 && <div className="safari-query-results"><h4>{fieldwork ? "Query results" : "Last checked query results"}</h4><QueryResults results={results} /></div>}
        <small>Your assignment uses the original Pokédex. Wrong answers and returning to the trail never add discoveries.</small>
      </div> : null)}
    </div>
    <details className="safari-credits"><summary>Safari art &amp; controls</summary><p>Route sections and field effects come from Pokémon Emerald. Red and Leaf's trainer sprites, battle terrain, window frames and pixel lettering come from Pokémon FireRed/LeafGreen, archived by the <a href="https://github.com/pret/pokefirered" target="_blank" rel="noreferrer">pret project</a>. Pokémon sprites come from PokéAPI. Palettes, route sections and walking collisions are adapted for PokéSQL, with its own camera, weather and SQL encounters. All assets are bundled locally. WASD and arrow keys work while exploring; open menus and typing pause walking, and reduced-motion preferences skip the battle animations.</p></details>
  </section>;
}
