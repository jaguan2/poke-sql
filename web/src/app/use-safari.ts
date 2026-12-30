import type { PlayStyle } from "../features/safari/types";
import { errorMessage } from "../shared/error-message";
import { MAX_SQL_LENGTH } from "../shared/sql/types";
import { createParkSession, readParkSave, renewParkSession, refreshParkDay } from "../features/safari/park-model";
import { validParkTarget } from "../features/safari/zones";
import { safariAssignment } from "../features/safari/assignments";
import { isMapTarget, type MapTarget } from "../features/safari/encounter-catalog";
import { createBag, useBagItem, type BagItemId } from "../features/safari/bag-model";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { visibleSafariPokemonId, changeSafariRegion, changeSafariZone, checkHoneyTree, recordSafariReply, walkSafari, saveExploration, interactWithWild, setAdventureMode, startAdventureTask, traverseClassic, setExplorationMode, enterSafariDoor } from "../features/safari/model";
import { adventureObjective, inAdventure, recordAdventureWin, type AdventureProgress } from "../features/safari/adventure";
import type { AdventureTask } from "../shared/pokemon/activity";
import { finishTutorial, skipTutorial, startTutorialWalk } from "../features/safari/tutorial";
import type { RegionId } from "../features/safari/regions";
import { readSafariSave } from "../features/safari/persistence";
import { createAdventureSession } from "../features/safari/model";
import { replaceSave, type SaveProblem } from "../shared/storage/save-recovery";
import { SAFARI_TRANSITIONS } from "../features/safari/animation";
import type { AssignmentId, SafariCaptureContext, SafariCatch, SafariCheckReply, SafariFleeLimit, SafariPhase, SafariQueryMode, SafariSession } from "../features/safari/types";
import type { Direction, ZoneId } from "../features/safari/zones";
import { weatherFor, zoneById } from "../features/safari/zones";
import type { QueryResult } from "../shared/sql/types";
import { writeLocal } from "../shared/storage/local";
import { legacyEncounterLevel } from "../shared/pokemon/encounter-level";
import { trainerAgeDays } from "../shared/trainer/identity";
import { applyObstacleCommand, type ObstacleCommand } from "../features/safari/obstacle-model";

const ICE_STEP_MS = 75;
interface State { session: SafariSession; recovery: SaveProblem | null; phase: SafariPhase; slideMs: number; results: QueryResult[]; message: string; error: string }
interface EncounterRoll { pick: number; id: string; fleeAfter: SafariFleeLimit; trainerDays: number; shinyRoll: number }
type Action =
  | { type: "recover"; session: SafariSession }
  | { type: "opening-sample" }
  | { type: "park-day"; day: string }
  | { type: "new-expedition"; day?: string }
  | { type: "play-style"; style: PlayStyle }
  | { type: "target"; target?: MapTarget }
  | { type: "surf"; id: string }
  | { type: "door"; at: { x: number; y: number }; snapshot: NonNullable<SafariSession["exploration"]>; steps: number }
  | { type: "tutorial"; action: "start" | "skip" }
  | { type: "adventure"; active: boolean }
  | { type: "task"; task: AdventureTask; starterId?: number }
  | { type: "progress"; progress: Pick<AdventureProgress, "completed" | "starterId" | "hoennStarterId" | "johtoStarterId" | "rivalWon" | "battlesWon"> }
  | ({ type: "move"; direction: Direction; chance: number; date: string } & EncounterRoll)
  | ({ type: "honey-tree"; zoneId: ZoneId } & EncounterRoll)
  | { type: "zone"; id: ZoneId }
  | { type: "region"; id: RegionId }
  | { type: "finish-slide" }
  | { type: "advance"; id: string }
  | { type: "skip-introduction"; id: string }
  | { type: "edit"; sql: string }
  | { type: "reply"; id: string; reply: SafariCheckReply; at: string; mode: SafariQueryMode }
  | { type: "restore-catch"; caught: SafariCatch; shiny: boolean }
  | { type: "error"; message: string }
  | { type: "leave" }
  | { type: "item"; id: BagItemId }
  | { type: "exploration"; snapshot: NonNullable<SafariSession["exploration"]>; steps: number }
  | { type: "smooth-mode"; enabled: boolean }
  | { type: "obstacle"; command: ObstacleCommand; snapshot?: NonNullable<SafariSession["exploration"]>; steps: number }
  | ({ type: "wild"; pokemonId: number; entityId: string; aquatic: boolean; snapshot: NonNullable<SafariSession["exploration"]>; steps: number } & EncounterRoll);

function initialState(storageKey: string): State {
  const loaded = storageKey === "park" ? readParkSave() : readSafariSave();
  const session = loaded.status === "loaded" ? loaded.value : newSession(storageKey);
  const recovery = loaded.status === "loaded" || loaded.status === "missing" ? null : loaded;
  return { session, recovery, phase: session.encounter ? session.encounter.outcome === "active" ? "battle" : session.encounter.outcome : "roaming", slideMs: 0, results: [], message: "", error: "" };
}
function newSession(key: string) { return key === "park" ? createParkSession(crypto.getRandomValues(new Uint32Array(1))[0], new Date().toISOString().slice(0, 10)) : createAdventureSession(); }
function reducer(state: State, action: Action): State {
  if (action.type === "recover") return { ...state, session: action.session, recovery: null, phase: "roaming", slideMs: 0, results: [], message: "", error: "" };
  if (state.recovery) return state;
  switch (action.type) {
    case "opening-sample": {
      if (state.phase !== "roaming" || state.slideMs || state.session.park) return state;
      const session = { ...state.session, adventure: { version: 1 as const, completed: [], ...state.session.adventure, active: true, openingStory: 1 as const } };
      return { ...state, session: changeSafariZone(session,"pallet-town"), error: "", message: "Professor Oak’s journey continues through Route 1, Viridian Forest and Pewter Gym." };
    }
    case "park-day": {
      if (state.phase !== "roaming") return state;
      const session = refreshParkDay(state.session, action.day);
      return session === state.session ? state : { ...state, session };
    }
    case "new-expedition": return state.phase !== "roaming" ? state : { ...state, session: renewParkSession(state.session, action.day), message: "", error: "", results: [] };
    case "play-style": return { ...state, session: { ...state.session, playStyle: action.style } };
    case "target": return action.target && !(state.session.park ? validParkTarget(state.session, action.target) : isMapTarget(action.target)) ? state : { ...state, session: { ...state.session, target: action.target } };
    case "tutorial": return { ...state, session: action.action === "skip" ? skipTutorial(state.session) : state.phase === "roaming" ? startTutorialWalk(state.session) : state.session };
    case "adventure": return state.phase !== "roaming" ? state : { ...state, session: setAdventureMode(state.session, action.active), error: "", message: "" };
    case "task": {
      if (state.phase !== "roaming") return state;
      const session = startAdventureTask(state.session, action.task, action.starterId);
      return session === state.session ? state : { ...state, session, phase: "entering", error: "", message: "", results: [] };
    }
    case "progress": {
      const previous = state.session.adventure;
      if (!previous) return state;
      const session = finishTutorial({ ...state.session, adventure: { ...previous, ...action.progress } });
      if (JSON.stringify({ completed: previous.completed, starterId: previous.starterId, hoennStarterId: previous.hoennStarterId, johtoStarterId: previous.johtoStarterId, rivalWon: previous.rivalWon, battlesWon: previous.battlesWon }) === JSON.stringify(action.progress) && session.tutorial === state.session.tutorial) return state;
      return { ...state, session };
    }
    case "obstacle": {
      if (state.phase !== "roaming" || state.slideMs) return state;
      const saved = action.snapshot ? saveExploration(state.session, action.snapshot, action.steps) : state.session;
      if (action.snapshot && saved === state.session) return state;
      const result = applyObstacleCommand(saved, action.command);
      return { ...state, ...result, error: "" };
    }
    case "surf": {
      if (state.phase !== "roaming" || state.slideMs) return state;
      const session = traverseClassic(state.session, action.id);
      return { ...state, session, phase: session.encounter ? "entering" : "roaming", message: session === state.session ? "Face a shoreline to Surf or land." : "", error: "" };
    }
    case "door": return state.phase !== "roaming" ? state : { ...state, session: enterSafariDoor(state.session, action.at, action.snapshot, action.steps), message: "", error: "" };
    case "smooth-mode": return state.phase !== "roaming" ? state : { ...state, session: setExplorationMode(state.session, action.enabled) };
    case "exploration": return state.phase !== "roaming" || !state.session.exploration?.enabled ? state : { ...state, session: saveExploration(state.session, action.snapshot, action.steps) };
    case "wild": {
      if (state.phase !== "roaming" || !state.session.exploration?.enabled) return state;
      const saved = saveExploration(state.session, action.snapshot, action.steps);
      if (saved === state.session) return state;
      const session = interactWithWild(saved, action.pokemonId, action.entityId, action.aquatic, action);
      return { ...state, session, phase: session.encounter ? "entering" : "roaming", message: "", error: "" };
    }
    case "move": {
      if (state.phase !== "roaming" || state.slideMs) return state;
      const weather = weatherFor(zoneById(state.session.zoneId), action.date);
      const session = walkSafari(state.session, action.direction, action.chance, action.pick, action.id,
        { weather, fleeAfter: action.fleeAfter, date: action.date, trainerDays: action.trainerDays, shinyRoll: action.shinyRoll });
      const steps = session.steps - state.session.steps;
      // Save the landing once. The animation gates input and encounter reveals.
      const slideMs = steps > 1 ? steps * ICE_STEP_MS : 0;
      return { ...state, session, slideMs, phase: session.encounter && !slideMs ? "rustling" : "roaming", error: "", message: inAdventure(session) && session.steps === state.session.steps ? adventureObjective(session) : "" };
    }
    case "honey-tree": {
      if (state.phase !== "roaming" || state.slideMs || action.zoneId !== state.session.zoneId) return state;
      const session = checkHoneyTree(state.session, action.pick, action.id, action);
      return session === state.session ? state : { ...state, session, phase: "rustling", error: "", message: "" };
    }
    case "finish-slide": return { ...state, slideMs: 0, phase: state.session.encounter?.outcome === "active" ? "rustling" : state.phase };
    case "item": {
      if (state.phase !== "roaming" || state.slideMs) return state;
      const previous = state.session.bag ?? createBag();
      const bag = useBagItem(previous, state.session.catches, action.id);
      return bag === previous ? state : { ...state, session: { ...state.session, bag } };
    }
    case "zone": return state.slideMs || state.session.park && !state.session.park.habitats.some(h => h.id === action.id) ? state : { ...state, session: changeSafariZone(state.session, action.id), message: "", error: "" };
    case "region": return state.slideMs || state.session.park ? state : { ...state, session: changeSafariRegion(state.session, action.id), message: "", error: "" };
    case "skip-introduction": return state.session.encounter?.id === action.id && (state.phase === "rustling" || state.phase === "entering") ? { ...state, phase: "battle" } : state;
    case "advance": {
      if (state.session.encounter?.id !== action.id) return state;
      const transition = SAFARI_TRANSITIONS[state.phase];
      return transition ? { ...state, phase: transition.next } : state;
    }
    case "edit": return state.phase !== "battle" ? state : action.sql.length <= MAX_SQL_LENGTH ? { ...state, session: { ...state.session, draft: action.sql }, error: "", message: "" }
      : { ...state, error: "Keep Safari queries below 100,000 characters." };
    case "error": return { ...state, error: action.message };
    case "restore-catch": {
      const encounter = state.session.encounter;
      if (!encounter || encounter.outcome !== "active" || encounter.id !== action.caught.encounterId || encounter.pokemonId !== action.caught.pokemon.id) return state;
      return { ...state, phase: "caught", session: { ...recordAdventureWin(state.session, encounter.assignmentId, encounter.pokemonId), catches: state.session.catches + 1,
        lastCatch: action.caught, encounter: { ...encounter, shiny: action.shiny, outcome: "caught", attempts: action.caught.attempts } } };
    }
    case "leave": return { ...state, session: { ...state.session, encounter: null, draft: "", grassSteps: 0 }, phase: "roaming", results: [],
      message: state.session.encounter?.outcome === "active" ? "You got away safely." : "", error: "" };
    case "reply": {
      const encounter = state.session.encounter;
      if (state.phase !== "battle" || !encounter || encounter.id !== action.id || encounter.outcome !== "active") return state;
      if (action.reply.error) return { ...state, error: action.reply.error };
      if (action.mode === "preview") {
        const results = action.reply.results ?? [];
        const count = results[0]?.values.length ?? 0;
        const rows = `${count}${results[0]?.truncated ? "+" : ""} ${count === 1 ? "row" : "rows"} returned.`;
        const hint = encounter.assignmentId === "tracking" && count > 1 ? " Use another clue to narrow the search." : "";
        return { ...state, results, error: "", message: `${rows}${hint}` };
      }
      const session = recordSafariReply(state.session, action.id, action.reply, action.at);
      if (session === state.session) return { ...state, error: "Could not verify this catch. Please try again; your chances are unchanged." };
      const outcome = session.encounter!.outcome;
      return { ...state, session, phase: outcome === "active" ? "battle" : outcome === "caught" ? "catching" : outcome, results: action.reply.results ?? [], error: "",
        message: outcome === "caught" ? `${session.lastCatch!.pokemon.name} was added to your Pokédex!`
          : `Not quite. ${action.reply.safariFeedback ?? "Check the requested columns, filters, and ordering."}` };
    }
  }
}

interface SafariOptions {
  storageKey?: string; parkDay?: string; parkPaused?: boolean;
  skipIntroductions?: boolean; skipCaptures?: boolean;
}

export function useSafari(check: (sql: string, pokemonId: number, assignmentId: AssignmentId, context: SafariCaptureContext, mode: SafariQueryMode) => Promise<SafariCheckReply>, fleeAfter: SafariFleeLimit, trainerIssuedAt: string, { storageKey = "safari", parkDay, parkPaused = false, skipIntroductions = false, skipCaptures = false }: SafariOptions = {}) {
  const [state, dispatch] = useReducer(reducer, storageKey, initialState);
  const [saveError, setSaveError] = useState(false);
  const checking = useRef(false);
  useEffect(() => {
    if (storageKey === "park" && parkDay && !parkPaused && !checking.current) dispatch({ type: "park-day", day: parkDay });
  }, [storageKey, parkDay, state.phase, parkPaused]);
  const restoreCatch = useCallback((caught: SafariCatch, shiny: boolean) => dispatch({ type: "restore-catch", caught, shiny }), []);
  const syncProgress = useCallback((progress: Pick<AdventureProgress, "completed" | "starterId" | "hoennStarterId" | "johtoStarterId" | "rivalWon" | "battlesWon">) => dispatch({ type: "progress", progress }), []);
  useEffect(() => { if (!state.recovery && !writeLocal(storageKey, state.session)) setSaveError(true); }, [state.session, state.recovery, storageKey]);
  useEffect(() => {
    if (!state.slideMs) return;
    const duration = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : state.slideMs;
    const timer = setTimeout(() => dispatch({ type: "finish-slide" }), duration);
    return () => clearTimeout(timer);
  }, [state.slideMs]);
  useEffect(() => {
    const transition = SAFARI_TRANSITIONS[state.phase];
    if (!transition || !state.session.encounter) return;
    const id = state.session.encounter.id;
    const skip = state.phase === "catching" ? skipCaptures : skipIntroductions;
    const timer = setTimeout(() => dispatch({ type: "advance", id }), skip || matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : transition.durationMs);
    return () => clearTimeout(timer);
  }, [state.phase, state.session.encounter, skipIntroductions, skipCaptures]);
  const encounterRoll = (now: Date): EncounterRoll => ({
    pick: Math.random(), id: crypto.randomUUID(), fleeAfter, trainerDays: trainerAgeDays(trainerIssuedAt, now.getTime()),
    shinyRoll: crypto.getRandomValues(new Uint16Array(1))[0] / 2 ** 16,
  });
  const move = (direction: Direction) => {
    if (checking.current || state.slideMs) return;
    const now = new Date();
    dispatch({ type: "move", direction, chance: Math.random(), date: now.toISOString().slice(0, 10), ...encounterRoll(now) });
  };
  const run = async (mode: SafariQueryMode, assisted = false) => {
    const encounter = state.session.encounter;
    if (state.recovery || checking.current || state.phase !== "battle" || !encounter || !assisted && !state.session.draft.trim()) return;
    checking.current = true;
    try {
      const sql = assisted ? safariAssignment(encounter.assignmentId, { id: encounter.pokemonId, name: "" }).sql : state.session.draft;
      const reply = await check(sql, encounter.pokemonId, encounter.assignmentId, {
        id: encounter.id, level: encounter.level ?? legacyEncounterLevel(encounter.id), shiny: encounter.shiny === true,
        zoneId: state.session.zoneId, assisted, attempts: encounter.attempts, source: encounter.source, assignmentId: encounter.assignmentId,
      }, mode);
      dispatch({ type: "reply", id: encounter.id, reply, at: reply.caughtAt ?? new Date().toISOString(), mode });
    } catch (error) { dispatch({ type: "error", message: errorMessage(error, "The catch query could not run. Try again.") }); }
    finally { checking.current = false; }
  };
  return { ...state, saveError, visiblePokemonId: visibleSafariPokemonId(state.session.encounter, state.phase), actions: { move,
    recover: () => {
      if (!state.recovery) return false;
      const session = newSession(storageKey);
      if (!replaceSave(storageKey, state.recovery, session)) return false;
      dispatch({ type: "recover", session }); setSaveError(false); return true;
    },
    startOpeningSample: () => { if (!checking.current) dispatch({ type: "opening-sample" }); },
    skipIntroduction: () => { if (!checking.current && state.session.encounter) dispatch({ type: "skip-introduction", id: state.session.encounter.id }); },
    newExpedition: () => { if (!checking.current) dispatch({ type: "new-expedition", day: parkDay }); },
    setPlayStyle: (style: PlayStyle) => { if (!checking.current) dispatch({ type: "play-style", style }); },
    setTarget: (target?: MapTarget) => { if (!checking.current) dispatch({ type: "target", target }); },
    assistedCatch: () => { if (state.session.playStyle === "assisted") void run("catch", true); },
    tutorial: (action: "start" | "skip") => { if (!checking.current) dispatch({ type: "tutorial", action }); },
    setAdventure: (active: boolean) => { if (!checking.current) dispatch({ type: "adventure", active }); },
    startTask: (task: AdventureTask, starterId?: number) => { if (!checking.current) dispatch({ type: "task", task, starterId }); },
    syncProgress,
    obstacle: (command: ObstacleCommand, snapshot?: NonNullable<SafariSession["exploration"]>, steps = 0) => {
      if (!checking.current) dispatch({ type: "obstacle", command, snapshot, steps });
    },
    surf: () => { if (!checking.current) dispatch({ type: "surf", id: crypto.randomUUID() }); },
    door: (at: { x: number; y: number }, snapshot: NonNullable<SafariSession["exploration"]>, steps: number) => { if (!checking.current) dispatch({ type: "door", at, snapshot, steps }); },
    setSmooth: (enabled: boolean) => { if (!checking.current) dispatch({ type: "smooth-mode", enabled }); },
    saveExploration: (snapshot: NonNullable<SafariSession["exploration"]>, steps: number) => { if (!checking.current) dispatch({ type: "exploration", snapshot, steps }); },
    interact: (pokemonId: number, entityId: string, aquatic: boolean, snapshot: NonNullable<SafariSession["exploration"]>, steps: number) => {
      if (!checking.current) dispatch({ type: "wild", pokemonId, entityId, aquatic, snapshot, steps, ...encounterRoll(new Date()) });
    },
    checkHoneyTree: () => { if (!checking.current) dispatch({ type: "honey-tree", zoneId: state.session.zoneId, ...encounterRoll(new Date()) }); },
    restoreCatch,
    useItem: (id: BagItemId) => { if (!checking.current) dispatch({ type: "item", id }); },
    changeZone: (id: ZoneId) => { if (!checking.current && state.phase === "roaming") dispatch({ type: "zone", id }); },
    changeRegion: (id: RegionId) => { if (!checking.current && state.phase === "roaming") dispatch({ type: "region", id }); },
    editDraft: (sql: string) => { if (!checking.current) dispatch({ type: "edit", sql }); },
    submit: () => void run("catch"),
    preview: () => void run("preview"),
    leave: () => { if (!checking.current) dispatch({ type: "leave" }); },
  } };
}
