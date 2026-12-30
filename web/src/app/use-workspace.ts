import type { PlayStyle } from "../features/safari/types";
import { accountId } from "../shared/storage/account";
import { createGameChannel, type GameQueryRunner } from "./game-channel";
import type { GameControllerProps } from "./GameControllers";
import { errorMessage } from "../shared/error-message";
import { MAX_SQL_LENGTH } from "../shared/sql/types";
import type { ParkExpedition } from "../features/safari/safari-rotation";
import { useTrainerPreferences } from "./use-trainer-preferences";
import { dailyProgressForDates } from "../features/mystery/progress";
import { useSeenPokemon } from "../features/pokedex/use-seen-pokemon";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { encounterLevel, legacyEncounterLevel } from "../shared/pokemon/encounter-level";
import { collectionRows, collectionTable, collectionExample } from "../features/pc/collection-sql";
import { queryCollection, researchEncounters, cancelQuery, checkChallenge, initDb, queryMystery, resetDb, runQuery, startMystery } from "./database/client";
import type { TableInfo } from "../shared/sql/types";
import type { AchievementCatalog } from "../features/pokedex/types";
import { MYSTERY_INITIAL_QUERY, mysterySolved, recordMysteryGuess } from "../features/mystery/model";
import type { MysteryRound } from "../features/mystery/model";
import { createDailyMysteryRound, isDailyMysteryRound, utcDateKey } from "../features/mystery/daily";
import type { DailyMysteryRound } from "../features/mystery/daily";
import { useUtcDay } from "../features/mystery/use-utc-day";
import { useEncounters } from "../features/pokedex/use-encounters";
import { CHALLENGES } from "../features/practice/challenges";
import { SAMPLE_QUERIES } from "../features/practice/samples";
import { isStringArray, readLocal, writeLocal } from "../shared/storage/local";
import { prepareOffline } from "../shared/offline";
import { POKEDEX_SPECIES_COUNT } from "../features/pokedex/encounters";
import { trainerAgeDays } from "../shared/trainer/identity";
import type { PokedexView } from "../features/pokedex/PersonalPokedex";
import type { SavedQuery, RunState, PracticeSelection, QueryContext } from "./workspace-types";
import type { NavigationId, WorkspaceView } from "./navigation";
import type { CatalogFilters, CatalogKind } from "../features/practice/types";
import { useCollection } from "../features/pc/use-collection";
import { collectionDiscoveries, completedDailyDates, dailyRewardId, randomRewardId, readLegacyCollection, restoreRandomRound, restoreSolvedRound } from "./capture-rewards";
import { adventureRewardId } from "../shared/pokemon/activity";

const HISTORY_LIMIT = 30;
const INITIAL_QUERY = "SELECT * FROM pokedex LIMIT 15;";
const isDrafts = (v: unknown): v is Record<string, string> => !!v && typeof v === "object" && !Array.isArray(v) && Object.values(v).every(x => typeof x === "string");
const isSaved = (v: unknown): v is SavedQuery[] => Array.isArray(v) && v.every(item => item && typeof item.id === "string" && typeof item.name === "string" && typeof item.sql === "string");
/** Owns workspace transitions, async query contexts, and persistence. */
export function useWorkspace() {
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState(() => readLocal("drafts", { sandbox: INITIAL_QUERY }, isDrafts));
  const [selection, setSelection] = useState<PracticeSelection>(null);
  const [randomMysteryRound, setRandomMysteryRound] = useState<MysteryRound | null>(restoreRandomRound);
  const [dailyMysteryRound, setDailyMysteryRound] = useState<DailyMysteryRound | null>(() => readLocal("daily-mystery-round", null, isDailyMysteryRound));
  const [view, setView] = useState<WorkspaceView>(() => accountId
    ? readLocal("resume-view", "workspace", (v): v is WorkspaceView => v === "safari" || v === "park" || v === "pc" || v === "workspace")
    : "workspace");
  const referenceContext = useRef<"workspace" | "safari" | "park">("workspace");
  const [catalogFilters, setCatalogFilters] = useState<Record<CatalogKind, CatalogFilters>>({ samples: { search: "", category: "all", status: "all" }, challenges: { search: "", category: "all", status: "all" } });
  const personalizationReturn = useRef<Exclude<typeof view, "profiles" | "settings">>("workspace");
  const showPokedex = view === "pokedex";
  const [pokedexView, setPokedexView] = useState<PokedexView>("collection");
  const lastGame = useRef<"safari" | "park">("safari");
  if (view === "safari" || view === "park") lastGame.current = view;
  const parkContext = view === "park" || (view === "schema" ? referenceContext.current === "park" : view !== "safari" && lastGame.current === "park");
  const showSafari = view === "safari" || view === "park";
  const showProfiles = view === "profiles";
  const showSettings = view === "settings";
  const showPersonalization = showProfiles || showSettings;
  const showWorkspace = view === "workspace";
  const catalogKind: CatalogKind | null = view === "get-started" ? "samples" : view === "challenges" ? "challenges" : null;
  const libraryView = view === "schema" || view === "history" || view === "saved" ? view : null;
  const safariContext = showSafari || (view === "schema" && referenceContext.current !== "workspace");
  const [mysteryMode, setMysteryMode] = useState<"daily" | "random">("daily");
  const today = useUtcDay();
  const mysteryRound = mysteryMode === "daily" ? dailyMysteryRound : randomMysteryRound;
  const [completed, setCompleted] = useState(() => readLocal("completed", [], isStringArray));
  const [history, setHistory] = useState(() => readLocal("history", [], isStringArray).slice(0, HISTORY_LIMIT));
  const [saved, setSaved] = useState(() => readLocal("saved", [], isSaved));
  const [runState, setRunState] = useState<RunState>({ status: "idle", message: "Choose a Get started question, or write SQL above and select Run." });
  const [schema, setSchema] = useState<TableInfo[]>([]);
  const [challengeSchema, setChallengeSchema] = useState<TableInfo[]>([]);
  const [achievementCatalog, setAchievementCatalog] = useState<AchievementCatalog | null>(null);
  const [datasetUpdateAvailable, setDatasetUpdateAvailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [notice, setNotice] = useState<string | undefined>();
  const [storageError, setStorageError] = useState(false);
  const [offlineStatus, setOfflineStatus] = useState("");
  const preferences = useTrainerPreferences();
  const { ballTheme, trainer, trainerName, trainerIdentity, autocomplete, safariFleeAfter, skipIntroductions, skipCaptures, musicEnabled, profileSaveError } = preferences;
  const pc = useCollection(readLegacyCollection);
  const dailyProgress = useMemo(() => pc.collection ? dailyProgressForDates(completedDailyDates(pc.collection), today) : null, [pc.collection, today]);
  const activeChallenge = selection?.kind === "challenge" ? selection.id : null;
  const isMystery = selection?.kind === "mystery";
  const challenge = CHALLENGES.find(c => c.id === activeChallenge);
  const sample = selection?.kind === "sample" ? SAMPLE_QUERIES.find(s => s.id === selection.id) : undefined;
  const practice = challenge ? { ...challenge, sql: challenge.solution } : sample;
  const collectionMode = selection?.kind === "collection";
  const collectionSchema = useMemo(() => [collectionTable, ...challengeSchema], [challengeSchema]);
  const editorSchema = collectionMode && !safariContext ? collectionSchema : challenge || isMystery || safariContext ? challengeSchema : schema;
  const activeNavigation: NavigationId | null = view !== "workspace" ? view : isMystery ? "mystery" : challenge ? "challenges" : sample ? "get-started" : "workspace";
  const completedCount = CHALLENGES.filter(item => completed.includes(item.id)).length;
  const draftKey = collectionMode ? "collection" : isMystery ? (mysteryMode === "daily" ? "mystery-daily" : "mystery") : activeChallenge ?? (sample ? `sample:${sample.id}` : "sandbox");
  const query = drafts[draftKey] ?? (collectionMode ? collectionExample : isMystery ? MYSTERY_INITIAL_QUERY : practice ? `-- ${practice.title}\nSELECT ` : INITIAL_QUERY);

  const persist = useCallback((key: string, value: unknown) => {
    const stored = writeLocal(key, value);
    if (!stored) setStorageError(true);
    return stored;
  }, []);
  const editQuery = useCallback((value: string, key = draftKey) => {
    // A grade describes the submitted answer, not subsequent edits.
    setRunState(previous => previous.status === "ok" && previous.passed !== undefined
      ? { status: "idle", message: "Answer changed. Check it again when you are ready." } : previous);
    setDrafts(previous => {
      const next = { ...previous, [key]: value };
      return next;
    });
  }, [draftKey]);
  const onEditorChange = useCallback((value: string) => editQuery(value), [editQuery]);

  useEffect(() => {
    if (accountId && (view === "safari" || view === "park" || view === "pc" || view === "workspace"))
      persist("resume-view", view);
    if (accountId && (view === "safari" || view === "park")) persist("last-map", view);
  }, [view, persist]);
  useEffect(() => { persist("drafts", drafts); }, [drafts, persist]);
  useEffect(() => { persist("history", history); }, [history, persist]);
  useEffect(() => { persist("completed", completed); }, [completed, persist]);
  useEffect(() => { persist("mystery-round", randomMysteryRound); }, [randomMysteryRound, persist]);
  useEffect(() => { persist("daily-mystery-round", dailyMysteryRound); }, [dailyMysteryRound, persist]);

  useEffect(() => {
    let disposed = false;
    initDb().then(reply => {
      if (disposed) return;
      setSchema(reply.schema); setChallengeSchema(reply.challengeSchema ?? reply.schema); setNotice(reply.notice); setReady(true);
      setAchievementCatalog(reply.achievementCatalog ?? null);
      setDatasetUpdateAvailable(reply.datasetUpdateAvailable ?? false);
    }).catch(error => { if (!disposed) setLoadError(errorMessage(error, "The database operation could not complete. Try again.")); });
    return () => { disposed = true; };
  }, []);
  // Keep the complete offline download behind the initial database load.
  useEffect(() => { if (ready) return prepareOffline(setOfflineStatus); }, [ready]);

  const [gameChannel] = useState(createGameChannel);
  const game = useSyncExternalStore(gameChannel.subscribe, gameChannel.getSnapshot);
  const [gameRequested, setGameRequested] = useState(false);
  const needsGame = gameRequested || showSafari || view === "bag" || showProfiles;
  useEffect(() => { if (needsGame) setGameRequested(true); }, [needsGame]);
  const safari = game ? parkContext ? game.park : game.adventure : null;
  const runGameQuery = useCallback<GameQueryRunner>(async (sql, work) => {
    if (!ready || busyRef.current) throw new Error("Wait for the current query before continuing.");
    busyRef.current = true; setBusy(true);
    setHistory(previous => [sql, ...previous.filter(item => item !== sql)].slice(0, HISTORY_LIMIT));
    try { const reply = await work(); setSchema(reply.schema); return reply; }
    catch (error) {
      try { setSchema((await initDb()).schema); } catch { /* Keep the original query error visible. */ }
      throw error;
    } finally { busyRef.current = false; setBusy(false); }
  }, [ready]);
  const runEncounterResearch = useCallback((sql: string, expedition?: ParkExpedition) =>
    runGameQuery(sql, () => researchEncounters(sql, expedition, today)), [runGameQuery, today]);
  const gameProps: GameControllerProps = { channel: gameChannel, collection: pc.collection, award: pc.award, command: pc.command,
    committedCapture: pc.committedCapture, runQuery: runGameQuery, fleeAfter: safariFleeAfter, issuedAt: trainerIdentity.issuedAt,
    today, busy, collectionReady: pc.collection !== null || !!pc.error, skipIntroductions, skipCaptures, ballTheme };
  const setPlayStyle = (style: PlayStyle) => game?.setPlayStyle(style);
  const discoveries = useMemo(() => collectionDiscoveries(pc.collection), [pc.collection]);
  const { encounters, saveError: encounterSaveError, recovered: encountersRecovered } = useEncounters(dailyMysteryRound, randomMysteryRound, safari?.session.lastCatch ?? null, discoveries);
  const { seenIds, saveError: seenSaveError } = useSeenPokemon(encounters, showSafari && game ? !parkContext && game.trainerBattle.battle ? game.trainerBattle.battle.opponents[game.trainerBattle.battle.opponent].pokemonId : safari?.visiblePokemonId : undefined);
  useEffect(() => {
    if (!pc.collection || busyRef.current) return;
    const captures = pc.collection.captures;
    setDailyMysteryRound(previous => previous ? restoreSolvedRound(previous, captures.find(capture => capture.id === dailyRewardId(previous.date, previous.scheduleVersion))) : previous);
    setRandomMysteryRound(previous => previous ? restoreSolvedRound(previous, captures.find(capture => capture.id === randomRewardId(previous))) : previous);
  }, [pc.collection, busy]);

  const execute = useCallback(async (sql: string, context: QueryContext) => {
    if (!ready || busyRef.current || !sql.trim()) return;
    busyRef.current = true; setBusy(true); setNotice(undefined);
    setHistory(previous => {
      const next = [sql, ...previous.filter(item => item !== sql)].slice(0, HISTORY_LIMIT);
      return next;
    });
    try {
      let reply;
      if (context.kind === "collection") {
        if (!pc.collection) throw Error("PC Boxes are unavailable. Open PC Boxes and retry.");
        reply = await queryCollection(sql, collectionRows(pc.collection));
      } else {
        reply = context.kind === "practice" ? await runQuery(sql) : context.kind === "challenge"
          ? await checkChallenge(sql, context.challengeId) : await queryMystery(sql, context.targetId);
      }
      setSchema(reply.schema); setNotice(reply.notice);
      if (reply.error) setRunState({ status: "error", message: reply.error });
      else {
        setRunState({ status: "ok", results: reply.results ?? [], ms: reply.ms ?? 0, passed: reply.passed, mysteryGuess: !!reply.mysteryGuess });
        if (reply.mysteryGuess) {
          const feedback = reply.mysteryGuess;
          if ((context.kind === "daily-mystery" || context.kind === "random-mystery") && feedback.matched && feedback.pokemon.id === context.targetId) {
            const at = new Date().toISOString();
            const source = context.kind === "daily-mystery" ? "daily" : "random";
            await pc.award({ id: context.rewardId, pokemon: feedback.pokemon, source, sources: [source],
              level: context.level, ball: context.ball, caughtAt: at, firstRecordedAt: at, location: null,
              attempts: context.attempts + 1, sql: sql.length <= MAX_SQL_LENGTH ? sql : null });
          }
          if (context.kind === "daily-mystery") {
            setDailyMysteryRound(previous => previous && previous.date === context.date && previous.targetId === context.targetId
              ? { ...previous, ...recordMysteryGuess(previous, sql, feedback) } : previous);
          } else if (context.kind === "random-mystery") {
            setRandomMysteryRound(previous => previous && previous.targetId === context.targetId && randomRewardId(previous) === context.rewardId ? recordMysteryGuess(previous, sql, feedback) : previous);
          }
        }
        if (reply.passed && context.kind === "challenge") setCompleted(previous => {
          const next = [...new Set([...previous, context.challengeId])];
          return next;
        });
      }
    } catch (error) {
      setRunState({ status: "error", message: errorMessage(error, "The database operation could not complete. Try again.") });
      try { setSchema((await initDb()).schema); } catch { /* Keep the recovery error visible; next run retries. */ }
    }
    finally { busyRef.current = false; setBusy(false); }
  }, [ready, pc.award, pc.collection]);

  const run = () => {
    if (view !== "workspace") return;
    if (isMystery) {
      if (!mysteryRound || mysterySolved(mysteryRound)) return;
      const capture = { targetId: mysteryRound.targetId, level: mysteryRound.level ?? legacyEncounterLevel(`mystery:${mysteryRound.targetId}`),
        ball: ballTheme, attempts: mysteryRound.guessCount };
      if (mysteryMode === "daily") {
        if (dailyMysteryRound) void execute(query, { kind: "daily-mystery", ...capture, date: dailyMysteryRound.date,
          rewardId: dailyRewardId(dailyMysteryRound.date, dailyMysteryRound.scheduleVersion) });
      } else { void execute(query, { kind: "random-mystery", ...capture, rewardId: randomRewardId(mysteryRound) }); }
    } else {
      void execute(query, collectionMode ? { kind: "collection" } : activeChallenge ? { kind: "challenge", challengeId: activeChallenge } : { kind: "practice" });
    }
  };

  const loadSql = (sql: string) => {
    if (busyRef.current) return;
    setView("workspace");
    if (collectionMode) editQuery(sql, "collection");
    else { setSelection(null); editQuery(sql, "sandbox"); }
    setRunState({ status: "idle", message: "Query loaded. Press Run when you are ready." });
  };
  const handleReset = async () => {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true);
    try {
      const reply = await resetDb();
      setSchema(reply.schema); setNotice(reply.notice);
      if (!reply.error) setDatasetUpdateAvailable(false);
      setRunState(reply.error ? { status: "error", message: reply.error } : { status: "idle", message: "Database restored. Your SQL, saved queries, and challenge progress are still here." });
    } catch (error) { setRunState({ status: "error", message: errorMessage(error, "The database operation could not complete. Try again.") }); }
    finally { busyRef.current = false; setBusy(false); }
  };
  const handleNewMystery = async () => {
    if (!ready || busyRef.current) return;
    busyRef.current = true; setBusy(true); setNotice(undefined);
    try {
      const reply = await startMystery(randomMysteryRound?.targetId);
      setSchema(reply.schema);
      if (reply.error || reply.mysteryTargetId === undefined) throw new Error(reply.error ?? "Could not start a mystery. Try New Pokémon again.");
      const id = crypto.randomUUID();
      setRandomMysteryRound({ id, targetId: reply.mysteryTargetId,
        level: encounterLevel(id, trainerAgeDays(trainerIdentity.issuedAt)), guessCount: 0, attempts: [] });
      setDrafts(previous => ({ ...previous, mystery: MYSTERY_INITIAL_QUERY }));
      setRunState({ status: "idle", message: "A Pokémon is hiding. Start with a guess, then follow the clues." });
    } catch (error) { setRunState({ status: "error", message: errorMessage(error, "The database operation could not complete. Try again.") }); }
    finally { busyRef.current = false; setBusy(false); }
  };

  const openDailyMystery = () => {
    if (!ready || busyRef.current) return;
    setView("workspace");
    const now = new Date();
    const date = utcDateKey(now);
    setSelection({ kind: "mystery" }); setMysteryMode("daily"); setNotice(undefined);
    if (dailyMysteryRound?.date !== date) {
      setDailyMysteryRound(createDailyMysteryRound(date, trainerAgeDays(trainerIdentity.issuedAt, now.getTime())));
      setDrafts(previous => ({ ...previous, "mystery-daily": MYSTERY_INITIAL_QUERY }));
    }
    setRunState({ status: "idle", message: "Today's Pokémon is the same for everyone. Submit a SQL guess and follow the clues." });
  };

  const openRandomMystery = () => {
    if (!ready || busyRef.current) return;
    setView("workspace");
    setSelection({ kind: "mystery" }); setMysteryMode("random"); setNotice(undefined);
    setRunState({ status: "idle", message: "Random practice resumes your current round. Choose New Pokémon for a different target." });
    if (!randomMysteryRound) void handleNewMystery();
  };

  const openPokedex = () => {
    if (!busyRef.current) { setPokedexView("collection"); setView("pokedex"); }
  };

  const selectSample = (id: string) => {
    if (busyRef.current) return;
    setView("workspace");
    setSelection({ kind: "sample", id }); setNotice(undefined);
    setRunState({ status: "idle", message: "Try the prompt above, reveal a hint, or explore a worked answer. Press Run when you are ready." });
  };
  const selectChallenge = (id: string | null) => {
    if (busyRef.current) return;
    setView("workspace"); setSelection(id ? { kind: "challenge", id } : null); setNotice(undefined);
    setRunState({ status: "idle", message: id ? "Write your answer above, then check it. Column aliases may differ; return columns in the requested order." : "Free practice uses your saved database." });
  };
  const loadGuideSql = (sql: string) => {
    if (busyRef.current) return;
    if (safariContext) {
      if (safari?.phase === "battle") { setView(lastGame.current); safari.actions.editDraft(sql); } else loadSql(sql);
      return;
    }
    setView("workspace"); editQuery(sql); setNotice(undefined);
    setRunState({ status: "idle", message: "SQL guide example loaded into your current editor. Submit it when you are ready." });
  };
  const previewSql = (sql: string) => {
    if (busyRef.current) return;
    if (safariContext) {
      if (safari?.phase === "battle") { setView(lastGame.current); safari.actions.editDraft(sql); } else loadSql(sql);
      return;
    }
    setView("workspace");
    if (practice || isMystery || collectionMode) {
      editQuery(sql);
      setRunState({ status: "idle", message: isMystery ? "Query loaded. Narrow it to one Pokémon to make a guess." : challenge ? "Query loaded into your answer. Check it against the original database when you are ready." : "Query loaded. Press Run when you are ready." });
    } else { loadSql(sql); void execute(sql, { kind: "practice" }); }
  };
  const loadAnswer = (sql: string) => {
    if (busyRef.current) return;
    editQuery(sql);
    setRunState({ status: "idle", message: challenge ? "Answer loaded. Check it when you are ready." : "Answer loaded. Press Run when you are ready." });
  };
  const leaveMystery = () => {
    if (busyRef.current) return;
    setSelection(null); setNotice(undefined);
    setRunState({ status: "idle", message: "Free practice uses your saved database. Your current mystery is waiting in Who’s That Pokémon?" });
  };
  const openCollection = () => {
    if (busyRef.current) return;
    setView("workspace"); setSelection({ kind: "collection" }); setNotice(undefined);
    setRunState({ status: "idle", message: "Run the example to compare your Pokémon. Join my_pokemon.pokemon_id to pokedex.id for species data." });
  };
  const leavePractice = () => {
    if (busyRef.current) return;
    setSelection(null); setRunState({ status: "idle", message: "Free practice uses your saved database." });
  };
  const deleteSaved = (id: string) => {
    const next = saved.filter(item => item.id !== id); setSaved(next); persist("saved", next);
  };
  const clearHistory = () => { setHistory([]); persist("history", []); };
  const openPersonalization = (next: "profiles" | "settings") => {
    if (busyRef.current) return;
    if (view !== "profiles" && view !== "settings") personalizationReturn.current = view;
    setView(next);
  };
  const navigate = (destination: NavigationId) => {
    if (busyRef.current) return;
    if (destination === "profiles" || destination === "settings") { openPersonalization(destination); return; }
    if (destination === "mystery") { openDailyMystery(); return; }
    if (destination === "pokedex") { openPokedex(); return; }
    if (destination === "workspace") { if (selection) selectChallenge(null); else setView("workspace"); return; }
    const origin = showPersonalization ? personalizationReturn.current : view;
    if (destination === "schema" && origin !== "schema") referenceContext.current = origin === "safari" || origin === "park" ? origin : "workspace";
    setView(destination);
  };

  return {
    game, gameProps, needsGame, ready, loadError, selection, isMystery, challenge, practice, pc, showPc: view === "pc", showBag: view === "bag",
    query, draftKey, drafts, editorSchema, researchSchema: challengeSchema, runEncounterResearch, setPlayStyle, parkUnlocked: pc.collection?.captures.some(c => c.id === adventureRewardId("oak") && c.activity?.kind === "oak") === true, showWorkspace, activeNavigation, catalogKind, catalogFilters, libraryView, completedCount, challengeCount: CHALLENGES.length, showPokedex, showSafari, showProfiles, showSettings, pokedexView, safari, encounters, seenIds, seenSaveError, achievementCatalog, encounterSaveError, encountersRecovered,
    datasetUpdateAvailable, busy, notice, storageError, offlineStatus, ballTheme, trainer, trainerName, trainerIdentity, autocomplete, safariFleeAfter, skipIntroductions, skipCaptures, musicEnabled,
    profileProgress: { entries: encounters.length, species: achievementCatalog?.speciesCount ?? POKEDEX_SPECIES_COUNT, catches: game ? game.adventure.session.catches + game.park.session.catches : 0,
      challenges: completedCount, challengeTotal: CHALLENGES.length,
      types: new Set(encounters.flatMap(entry => [entry.pokemon.type1, entry.pokemon.type2].filter((type): type is string => type !== null))).size,
      typeTotal: achievementCatalog?.types.length ?? 18 },
    profileSaveError, mysteryRound, mysteryMode, dailyMysteryRound, today, dailyProgress, completed, history,
    saved, runState,
    actions: {
      run, stop: cancelQuery, reset: handleReset, newMystery: handleNewMystery,
      editQuery: onEditorChange, ...preferences.actions, setPokedexView,
      openProfiles: () => openPersonalization("profiles"), openSettings: () => openPersonalization("settings"),
      navigate, setCatalogFilters: (kind: CatalogKind, filters: CatalogFilters) => setCatalogFilters(previous => ({ ...previous, [kind]: filters })),
      closePersonalization: () => { if (!busyRef.current) setView(personalizationReturn.current); },
      openPokedex, openSafari: () => { if (!busyRef.current) setView(lastGame.current); },
      returnToWorkspace: () => { if (!busyRef.current) setView("workspace"); }, openDailyMystery, openRandomMystery,
      selectSample, selectChallenge, loadSql, loadGuideSql, previewSql, loadAnswer, leaveMystery,
      openCollection, leavePractice, deleteSaved, clearHistory,
    },
  };
}
