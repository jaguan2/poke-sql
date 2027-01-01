import { AccountLink, ServerStatus } from "./HostedSave";
import { accountId } from "../shared/storage/account";
import { preloadEditor, SqlEditor, GameControllers, GameScreen, PersonalPokedex, PCBoxes, Profiles, Settings, PracticeCatalog, WorkspaceLibrary, MysteryNotebook, MysteryPanel } from "./deferred-screens";
import { DeferredScreen } from "./components/DeferredScreen";
import { NavigationIcon } from "./components/NavigationIcon";
import { QueryAction } from "../shared/ui/QueryAction";
import { confirmAction } from "../shared/ui/action-feedback";
import "./interaction-motion.css";
import "../shared/ui/GameWindows.css";
import { QueryResults } from "../shared/ui/QueryResults";
import { useServerGifts } from "../features/profiles/server-gifts";
import { GiftBox } from "../features/profiles/GiftBox";
import { useDeliveries } from "../features/profiles/deliveries";
import { activeGift } from "../shared/gift-catalog";
import { useGifts } from "../features/profiles/gifts";
import { Sidebar } from "./components/Sidebar";
import { useEffect, useRef, useState } from "react";
import { readLocal, writeLocal } from "../shared/storage/local";
import { QueryHelp } from "../features/practice/QueryHelp";
import { SoundContext, useSoundSettings, playEffect } from "../shared/sound";
import { MusicPlayer, useMusicPreferences } from "../features/music/MusicPlayer";
import { mysterySolved } from "../features/mystery/model";
import { useWorkspace } from "./use-workspace";
import { currentPokemon } from "../features/pc/progression";
import { FeaturedPokemon } from "../features/pc/FeaturedPokemon";
import "./App.css";
import "../features/profiles/themes.css";

export default function App() {
  const workspace = useWorkspace();
  const {
    game, gameProps, needsGame, ready, loadError, selection, isMystery, challenge, practice, pc, showPc, showBag,
    query, draftKey, drafts, editorSchema, showWorkspace, activeNavigation, catalogKind, catalogFilters, libraryView, completedCount, challengeCount, showPokedex, showSafari, showProfiles, showSettings, pokedexView, safari, encounters, seenIds, seenSaveError, achievementCatalog, encounterSaveError, encountersRecovered,
    datasetUpdateAvailable, busy, notice, storageError, offlineStatus, ballTheme, trainer, trainerName, trainerIdentity, profileProgress, autocomplete, safariFleeAfter, skipIntroductions, skipCaptures, musicEnabled,
    profileSaveError, mysteryRound, mysteryMode, dailyMysteryRound, today, dailyProgress, completed, history,
    saved, runState, actions,
  } = workspace;
  useEffect(preloadEditor, []);
  const profileButton = useRef<HTMLButtonElement>(null);
  const settingsButton = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (showProfiles || showSettings) return;
    if (!showSafari) returnFocus.current?.focus();
    returnFocus.current = null;
  }, [showProfiles, showSettings, showSafari]);
  const [menuOpen, setMenuOpen] = useState(() => readLocal("menu-open", true, (value): value is boolean => typeof value === "boolean"));
  const [flightRequested, setFlightRequested] = useState(false);

  const box = useGifts(today);
  const feed = useDeliveries(activeNavigation === "gifts");
  const claims = pc.collection?.giftClaims ?? [];
  const serverGifts = useServerGifts(activeNavigation === "gifts", claims);
  const deliveries = feed.gifts.filter(g => activeGift(g, today) && !claims.some(c => c.id === g.id));
  const music = useMusicPreferences();
  const sounds = useSoundSettings();
  useEffect(() => {
    if (showBag) return playEffect("bag", sounds.output);
  }, [showBag, sounds.output]);
  if (loadError) return <div className="load-screen"><h1>Could not load PokéSQL</h1><p>{loadError}</p><button className="btn" onClick={() => location.reload()}>Try again</button></div>;
  if (!ready) return <div className="load-screen"><img src={`${import.meta.env.BASE_URL}sprites/items/poke-ball.png`} alt="" width={64} height={64} className="spin" /><p>Loading your Pokédex…</p></div>;
  const areaMusic = showSafari ? safari?.areaMusic : undefined;

  return <SoundContext.Provider value={sounds}><div className="app" onClick={confirmAction}>
    {serverGifts.notifications.length > 0 && <aside className="gift-arrival" aria-label="Mystery Gift notification">
      <div role="status"><strong>New Mystery Gift</strong>
        <div>{serverGifts.notifications.length === 1 ? serverGifts.notifications[0].title
          : serverGifts.notifications.length + " gifts are waiting"}</div>
      </div>
      <button className="btn btn-primary" disabled={busy} onClick={() => actions.navigate("gifts")}>Open Gift Box</button>
      <button className="btn btn-secondary" aria-label="Dismiss gift notification" onClick={serverGifts.dismiss}>×</button>
    </aside>}
    <header className="header">
      <div className="brand">
        <button className="btn btn-secondary menu-button" aria-label={menuOpen ? "Hide menu" : "Show menu"} title={menuOpen ? "Hide menu" : "Show menu"}
          aria-expanded={menuOpen} aria-controls="workspace-menu" onClick={() => { const next = !menuOpen; setMenuOpen(next); writeLocal("menu-open", next); }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
            <rect x="3" y="4" width="18" height="16" rx="3" /><path d="M9 4v16" />
            <g className="motion-icon" data-active={menuOpen}><path d="m16 9-3 3 3 3" /></g>
            <g className="motion-icon" data-active={!menuOpen}><path d="m13 9 3 3-3 3" /></g>
          </svg>
        </button>
        <div className="dex-lights" aria-hidden="true"><span className="dex-lens" /><span className="dex-light" /><span className="dex-light" /></div>
        <h1>Poké<span className="brand-accent">SQL</span></h1>
      </div>
      <div className="header-personalization">
        {accountId && <AccountLink busy={busy || pc.busy || !!pc.pendingCount} />}
        <button className="btn btn-secondary header-icon profiles-button" ref={profileButton} aria-label="Profiles" title="Trainer ID" aria-pressed={showProfiles} disabled={busy} onClick={actions.openProfiles}>
          <NavigationIcon name="trainer" />
        </button>
        <button className="btn btn-secondary header-icon" ref={settingsButton} aria-label="Settings" title="Settings" aria-pressed={showSettings} disabled={busy} onClick={actions.openSettings}>
          <NavigationIcon name="gear" />
        </button>
      </div>
      <div className="header-actions">
        {!showWorkspace ? <>
          <button className="btn btn-secondary" disabled={busy} onClick={actions.returnToWorkspace}>Back to workspace</button>
          {busy ? <button className="btn btn-primary" onClick={() => actions.stop()}>■ Stop query</button> : <button className="btn btn-primary" onClick={actions.openDailyMystery}>Today's mystery</button>}
        </> : <>
        {!selection && <button className="btn btn-secondary" disabled={busy} onClick={actions.openCollection}>Collection SQL</button>}
        {selection?.kind === "collection" ? <button className="btn btn-secondary" disabled={busy} onClick={actions.leavePractice}>Back to free practice</button> :
        <button className="btn btn-secondary" disabled={busy} onClick={() => void actions.reset()} title="Restore the original database; keeps saved SQL and progress">Reset DB</button>}
        </>}
      </div>
    </header>
    <div className={`body${menuOpen ? "" : " menu-collapsed"}`}>
      <Sidebar giftCount={box.pending.length + deliveries.length + serverGifts.pending.length} collapsed={!menuOpen} active={activeNavigation} busy={busy} pokedexCount={encounters.length} pcCount={pc.collection?.captures.length ?? 0} completedCount={completedCount} challengeCount={challengeCount} onNavigate={actions.navigate} />
      <main className={`main${isMystery && showWorkspace ? " mystery-workspace" : ""}`}>
        {!showPc && pc.pendingCount > 0 && pc.error && <div className="notice dataset-update" role="status">{pc.pendingCount} caught Pokémon {pc.pendingCount === 1 ? "is" : "are"} waiting to be saved to PC Boxes. {pc.error} Keep this window open if device storage is blocked. <button className="btn" disabled={pc.busy} onClick={() => void pc.retry()}>Retry PC save</button></div>}
        {needsGame && <DeferredScreen><GameControllers {...gameProps} /></DeferredScreen>}
        <DeferredScreen key={activeNavigation}>
        {showProfiles && !game ? <p role="status">Loading trainer progress…</p> : showProfiles ? <Profiles titleReward={box.equipped?.title} name={trainerName} trainer={trainer} identity={trainerIdentity} progress={profileProgress} ballTheme={ballTheme} saveError={profileSaveError}
          featuredPokemon={<FeaturedPokemon collection={pc.collection} busy={pc.busy || pc.pendingCount > 0} error={pc.error} onCommand={pc.command} onRetry={pc.retry} onOpenPc={() => actions.navigate("pc")} />}
          onNameChange={actions.changeTrainerName} onTrainerChange={actions.changeTrainer}
          onDone={() => { returnFocus.current = profileButton.current; actions.closePersonalization(); }} />
        : showSettings ? <Settings musicVolume={music.preferences.volume} musicMuted={music.preferences.muted}
          onMusicVolumeChange={volume => music.updatePreferences({ volume, muted: false })} skipIntroductions={skipIntroductions} skipCaptures={skipCaptures} musicEnabled={musicEnabled}
          onSkipIntroductionsChange={actions.changeSkipIntroductions} onSkipCapturesChange={actions.changeSkipCaptures} onMusicEnabledChange={actions.changeMusicEnabled} ballTheme={ballTheme} autocomplete={autocomplete} safariFleeAfter={safariFleeAfter} saveError={profileSaveError}
          onThemeChange={actions.changeTheme} onAutocompleteChange={actions.changeAutocomplete} onSafariFleeAfterChange={actions.changeSafariFleeAfter}
          onDone={() => { returnFocus.current = settingsButton.current; actions.closePersonalization(); }} />
        : activeNavigation === "gifts" ? <GiftBox server={serverGifts} box={box} feed={{ ...feed, gifts: deliveries }} claims={claims}
            disabled={pc.busy || !pc.collection || !!pc.pendingCount} error={pc.error}
            claim={gift => void pc.command({ type: "claim-gift", gift, recipientId: accountId })}
            onBag={() => actions.navigate("bag")} onPc={() => actions.navigate("pc")} onProfile={actions.openProfiles} />
        : catalogKind ? <PracticeCatalog kind={catalogKind} filters={catalogFilters[catalogKind]} completed={completed} drafts={drafts} busy={busy} onFiltersChange={filters => actions.setCatalogFilters(catalogKind, filters)} onSelect={catalogKind === "samples" ? actions.selectSample : actions.selectChallenge} onFreePractice={() => actions.navigate("workspace")} />
        : libraryView ? <WorkspaceLibrary view={libraryView} schema={editorSchema} history={history} saved={saved} busy={busy} schemaTitle={selection?.kind === "collection" && editorSchema.some(t => t.name === "my_pokemon") ? "Collection schema" : isMystery ? "Mystery schema" : challenge ? "Challenge schema" : "Schema"}
          onPreviewSql={actions.previewSql} onGuideSql={actions.loadGuideSql} onLoadSql={actions.loadSql} onDeleteSaved={actions.deleteSaved} onClearHistory={actions.clearHistory} />
        : showPc ? <PCBoxes initialRegion={game?.trainerBattle.region} collection={pc.collection} error={pc.error} pendingCount={pc.pendingCount} busy={pc.busy} onCommand={pc.command} onRetry={pc.retry} onQuery={actions.openCollection} onSafari={actions.openSafari} onProfile={actions.openProfiles} />
        : (showSafari || showBag) ? <GameScreen workspace={workspace} flightRequested={flightRequested} onFlightOpened={() => setFlightRequested(false)} onFly={() => { setFlightRequested(true); actions.openSafari(); }} />
        : showPokedex ? <PersonalPokedex seenIds={seenIds} ownedIds={pc.collection?.captures.map(capture => currentPokemon(capture).id) ?? []} activeView={pokedexView} onViewChange={actions.setPokedexView} encounters={encounters} catalog={achievementCatalog} saveError={encounterSaveError || seenSaveError} recovered={encountersRecovered} onSafari={actions.openSafari} onDaily={actions.openDailyMystery} onRandom={actions.openRandomMystery} /> : <>
        {datasetUpdateAvailable && selection?.kind !== "collection" && !isMystery && !challenge && <div className="notice dataset-update" role="status">
          <strong>New Pokédex fields and forms are available.</strong> Your saved practice database is an older version. Reset DB loads the update and replaces practice database edits. Your SQL drafts, saved queries, and progress stay saved.
          <button className="btn" disabled={busy} onClick={() => void actions.reset()}>Reset DB and load update</button>
        </div>}
        {isMystery && <MysteryPanel skipCaptures={skipCaptures} trainer={trainer} ballTheme={ballTheme} round={mysteryRound} busy={busy} mode={mysteryMode} date={dailyMysteryRound?.date} today={today} dailyProgress={dailyProgress}
          onDaily={actions.openDailyMystery} onRandom={actions.openRandomMystery} onNew={() => void actions.newMystery()}
          onLeave={actions.leaveMystery} />}
        {practice && <section className="practice-panel" key={`${selection?.kind}:${practice.id}`} aria-label={challenge ? "Current challenge" : "Get started query"}>
          <div className="challenge-heading"><span className="eyebrow">{challenge?.topic ?? "Get started"}</span><div className="practice-navigation"><button className="sample-btn" disabled={busy} onClick={() => actions.navigate(challenge ? "challenges" : "get-started")}>All {challenge ? "challenges" : "questions"}</button><button className="sample-btn" disabled={busy} onClick={actions.leavePractice}>Back to free practice</button></div></div>
          <h2>{practice.title}</h2><p>{practice.prompt}</p>
          {challenge && <p className="challenge-progress">Training · {completedCount}/{challengeCount} complete</p>}
          <QueryHelp hint={practice.hint} hintSql={practice.hintSql} answer={practice.sql} alternatives={practice.alternatives} busy={busy} onUseAnswer={actions.loadAnswer} />
          <small>{challenge ? "Answers run against the original Pokédex. Your practice database stays separate." : "These examples use your practice database. Reset DB if you want to restore the original data."}</small>
        </section>}
        <div className="editor-label">{selection?.kind === "collection" ? "Collection SQL · my_pokemon · Read only" : isMystery ? "Your next guess" : practice ? "Your answer" : "Free practice"}</div>
        <SqlEditor draftKey={draftKey} value={query} schema={editorSchema} onChange={actions.editQuery}
          onRun={actions.run} busy={busy} autocomplete={autocomplete} actions={
            <QueryAction busy={busy} disabled={!query.trim() || (isMystery && (!mysteryRound || mysterySolved(mysteryRound)))} onRun={actions.run} onStop={() => actions.stop()} />
          } />
        <div className="results" aria-busy={busy}>
          <h2 className="results-heading">{isMystery ? "Mystery notebook" : "Query results"}</h2>
          {isMystery && mysteryRound && <MysteryNotebook round={mysteryRound} daily={mysteryMode === "daily"} onOpenPokedex={actions.openPokedex} onOpenPc={() => actions.navigate("pc")} />}
          {(storageError || encounterSaveError) && <p className="notice" role="status">This device could not save your SQL or progress. Keep a copy before closing.</p>}
          {notice && <p className="notice" role="status">{notice}</p>}
          {busy ? <p className="running-notice" role="status">Running SQL… You can stop it at any time. Queries time out after 8 seconds.</p> : <>
            {runState.status === "idle" && (isMystery ? <p className="mystery-idle">{runState.message}</p> : <div className="empty-state">
              <div className="starter-sprites" aria-hidden="true">{[1, 4, 7].map(id => <img key={id} src={`${import.meta.env.BASE_URL}sprites/${id}.png`} alt="" width={72} height={72} />)}</div>
              <p>{runState.message}</p>
            </div>)}
            {runState.status === "error" && <div className="error-panel" role="alert"><strong>SQL message:</strong> {runState.message}</div>}
            {runState.status === "ok" && <>
              {runState.passed !== undefined && <div className={runState.passed ? "reset-notice" : "notice"} role="status">{runState.passed ? "✓ Correct! Challenge completed." : "Not quite yet. Check the requested columns, filters, duplicates, and row order, then try again."}</div>}
              <div className="status-bar">{runState.results.length === 0 ? "Statement executed — no rows returned." : `${runState.results.reduce((n, r) => n + r.values.length, 0).toLocaleString()}${runState.results.some(r => r.truncated) ? "+" : ""} row(s) in ${runState.ms.toFixed(1)} ms`}</div>
              {isMystery && runState.mysteryGuess ? <details className="mystery-query-results"><summary>Latest query results</summary><QueryResults searchable results={runState.results} /></details> : <QueryResults searchable results={runState.results} />}
            </>}
          </>}
        </div>
        </>}
        </DeferredScreen>
        <MusicPlayer music={music} master={sounds.master} enabled={musicEnabled} areaRegion={showSafari ? safari?.regionName : undefined} areaMusic={areaMusic} />
        <footer className="workspace-status">{accountId ? <><span>SQLite · hosted account</span><ServerStatus /></> :
          <><span>SQLite · stored on this device</span><span role="status">{offlineStatus}</span></>}</footer>
      </main>
    </div>
  </div></SoundContext.Provider>;
}
