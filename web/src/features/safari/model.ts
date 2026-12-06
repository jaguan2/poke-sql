import { isParkExpedition } from "./safari-rotation";
import { sessionZone, validParkTarget } from "./zones";
import { isMapTarget } from "./encounter-catalog";
import { createBag, isBagState, shinyOdds } from "./bag-model";
export { SHINY_ODDS } from "./bag-model";
import { isPokemonProfile } from "../../shared/pokemon/profile";
import { encounterLevel, isEncounterLevel } from "../../shared/pokemon/encounter-level";
import { hasShinySprite } from "../../shared/pokemon/sprites";
import { fieldAssignmentDraft, fieldAssignmentId, isFieldAssignment } from "./field-assignments";
import { adventureAccess, adventureCatchAssignment, adventureTaskFor, canLeaveKanto, canStartTask, fieldUnlocked, hasMilestone, inAdventure, isAdventureAssignment, isAdventureProgress, recordAdventureWin, taskDetails, taskLocations, taskPokemon } from "./adventure";
import type { AdventureProgress } from "./adventure";
import { adventureRewardId } from "../../shared/pokemon/activity";
import { starterChoices } from "./adventure";
import type { AdventureTask } from "../../shared/pokemon/activity";
import { advanceTutorialWalk, validTutorial } from "./tutorial";
import { classicSurface, isWater } from "./classic-surf";
import worldManifest from "./world-assets.json" with { type: "json" };
import { EXPLORATION_LOCATIONS, chooseSpecies, encounterSpecies, honeyTreeTable, isBesideHoneyTree, isEncounterTile, isSafariSpecies, isWalkable, isZoneId, resolveMovement, rollEncounter, rustlingPatch, tileAt, waterSpecies, waterSpeciesFor, zoneById } from "./zones";
import { isRegionLocation, isRegionId, regionTravel, regionFor, regionById, regionPortals } from "./regions";
import { retireUnovaReferences } from "./retired-unova";
import type { RegionId } from "./regions";
import type { Direction, Position, WeatherId, ZoneId } from "./zones";
import type { AssignmentId, SafariCheckReply, SafariEncounter, SafariFleeLimit, SafariPhase, SafariSession } from "./types";
import { obstacleZone, obstacleAt, sanitizeObstacles, validObstacleState } from "./obstacles";
import { obstacleFloor, relocateObstaclePlayer } from "./obstacle-model";

export const ASSIGNMENTS: readonly AssignmentId[] = ["field-notes", "stat-scan", "type-tracker", "ability-survey"];
export function isExploration(value: unknown): value is NonNullable<SafariSession["exploration"]> {
  return record(value) && typeof value.enabled === "boolean" && isZoneId(value.mapId)
    && typeof value.x === "number" && Number.isFinite(value.x) && value.x >= -.5 && value.x < zoneById(value.mapId).map[0].length - .5
    && typeof value.y === "number" && Number.isFinite(value.y) && value.y >= -.5 && value.y < zoneById(value.mapId).map.length - .5
    && ["walking", "running", "surfing"].includes(String(value.mode)) && ["up", "down", "left", "right"].includes(String(value.direction))
    && typeof value.autoSurf === "boolean" && (value.generation === undefined || integer(value.generation));
}
export function saveExploration(session: SafariSession, snapshot: NonNullable<SafariSession["exploration"]>, steps: number): SafariSession {
  if (session.encounter || session.exploration?.enabled === false || !isExploration(snapshot) || !Number.isSafeInteger(steps) || steps < 0 || steps > 1000) return session;
  if (session.exploration && (snapshot.generation ?? 0) !== (session.exploration.generation ?? 0)) return session;
  if (!adventureAccess(session, snapshot.mapId) || snapshot.mode === "surfing" && !fieldUnlocked(session, "surf")) return session;
  const zone = zoneById(snapshot.mapId as ZoneId), cell = { x: Math.floor(snapshot.x + .5), y: Math.floor(snapshot.y + .5) };
  if (obstacleAt(zone.id, cell, session.fieldObstacles, "smooth")) return session;
  const aquatic = snapshot.mode === "surfing" && isWater(zone, cell);
  const position = isWalkable(zone, cell) || aquatic ? cell : session.zoneId === zone.id ? session.position : zone.start;
  return advanceTutorialWalk({ ...session, zoneId: zone.id, position, direction: snapshot.direction, fieldMode: aquatic ? "surfing" : undefined, exploration: snapshot,
    steps: session.steps + steps, layoutRevision: zone.layoutRevision ?? 0, visited: [...new Set([...visitedLocations(session), zone.id])],
    ...(session.bag ? { bag: { ...session.bag, repelSteps: Math.max(0, session.bag.repelSteps - steps) } } : {}) });
}
export function interactWithWild(session: SafariSession, pokemonId: number, id: string, aquatic: boolean, options: { trainerDays: number; shinyRoll: number }): SafariSession {
  const source = aquatic ? "overworld-water" : undefined;
  if (!session.exploration?.enabled || session.encounter || !id.startsWith(`wild:${session.zoneId}:`) || id.length > 80
    || !encounterSpecies(sessionZone(session), source).some(species => species.id === pokemonId)) return session;
  return startEncounter(session, pokemonId, id, { ...options, fleeAfter: null }, source);
}
export function visibleSafariPokemonId(encounter: SafariEncounter | null, phase: SafariPhase): number | undefined {
  const hiddenSighting = encounter && ["tracking", "adventure-viridian", "adventure-clearing"].includes(encounter.assignmentId);
  if (!encounter || phase === "roaming" || phase === "rustling" || hiddenSighting && phase !== "caught") return undefined;
  return encounter.pokemonId;
}
export function createSafariSession(zoneId: ZoneId = "pallet-town"): SafariSession {
  return { version: 3, zoneId, layoutRevision: zoneById(zoneId).layoutRevision ?? 0, position: { ...zoneById(zoneId).start }, direction: "up", steps: 0,
    grassSteps: 0, catches: 0, encounter: null, draft: "", lastCatch: null, visited: [zoneId], ...(isWater(zoneById(zoneId), zoneById(zoneId).start) ? { fieldMode: "surfing" as const } : {}) };
}
export function createAdventureSession(): SafariSession {
  return { ...createSafariSession(), adventure: { version: 1, active: true, completed: [], openingStory: 1 }, tutorial: { version: 1, step: "welcome", walkStart: 0 } };
}
export const visitedLocations = (session: SafariSession): ZoneId[] => [...new Set<ZoneId>(["pallet-town", ...(session.visited ?? []), session.zoneId])];
const integer = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) >= 0;
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
export const isSafariFleeLimit = (value: unknown): value is SafariFleeLimit => value === null || value === 5 || value === 8;
function isSafariEncounter(value: unknown, zoneId: ZoneId, park?: SafariSession["park"]): value is SafariEncounter {
  const task = record(value) ? adventureTaskFor(value.assignmentId as AssignmentId) : undefined;
  const activity = record(value) && task && taskLocations[task] === zoneId && (starterChoices(task).length ? starterChoices(task).some(p => p.id === value.pokemonId) : value.pokemonId === taskPokemon[task as Exclude<AdventureTask, "oak">].id);
  const legacyWater = record(value) && value.source === "overworld-water" && waterSpecies.some(p => p.id === value.pokemonId);
  if (!record(value) || typeof value.id !== "string" || !value.id || value.id.length > 80
    || (value.source !== undefined && value.source !== "honey-tree" && value.source !== "overworld-water")
    || typeof value.pokemonId !== "number" || (!activity && !legacyWater && !encounterSpecies(sessionZone({ zoneId, park }), value.source).some(species => species.id === value.pokemonId))
    || (value.level !== undefined && !isEncounterLevel(value.level))
    || (value.shiny !== undefined && typeof value.shiny !== "boolean")) return false;
  const validAssignment = isAdventureAssignment(value.assignmentId as AssignmentId) ? !!activity || ["adventure-filter", "adventure-types", "adventure-abilities"].includes(String(value.assignmentId)) : isFieldAssignment(value.assignmentId)
    ? value.assignmentId === fieldAssignmentId(zoneId, value.pokemonId)
    : ASSIGNMENTS.some(id => id === value.assignmentId);
  if (!validAssignment) return false;
  const { attempts, fleeAfter, outcome } = value;
  if (!integer(attempts) || !isSafariFleeLimit(fleeAfter)) return false;
  if (outcome === "fled") return fleeAfter !== null && attempts === fleeAfter;
  if (outcome === "active") return fleeAfter === null || attempts < fleeAfter;
  return outcome === "caught" && attempts > 0 && (fleeAfter === null || attempts <= fleeAfter);
}
export function isSafariSession(value: unknown): value is SafariSession {
  if (!record(value) || value.version !== 3 || !isZoneId(value.zoneId) || !record(value.position)
    || !integer(value.position.x) || !integer(value.position.y) || !(isWalkable(zoneById(value.zoneId), { x: value.position.x, y: value.position.y }) || value.fieldMode === "surfing" && isWater(zoneById(value.zoneId), { x: value.position.x, y: value.position.y }))
    || value.fieldMode !== undefined && value.fieldMode !== "surfing"
    || (value.layoutRevision !== undefined && !integer(value.layoutRevision))
    || !["up", "down", "left", "right"].includes(String(value.direction)) || !integer(value.steps)
    || !integer(value.grassSteps) || value.grassSteps > 6 || !integer(value.catches)
    || typeof value.draft !== "string" || value.draft.length > 100_000
    || (value.visited !== undefined && (!Array.isArray(value.visited) || value.visited.length > EXPLORATION_LOCATIONS.length
      || !value.visited.every(isZoneId) || new Set(value.visited).size !== value.visited.length))) return false;
  if (value.regionPositions !== undefined) {
    if (!record(value.regionPositions)) return false;
    for (const [regionId, bookmark] of Object.entries(value.regionPositions)) {
      if (!isRegionId(regionId) || !record(bookmark) || !isRegionLocation(bookmark.zoneId)
        || regionFor(bookmark.zoneId)?.id !== regionId || !record(bookmark.position)
        || !integer(bookmark.position.x) || !integer(bookmark.position.y)
        || (bookmark.layoutRevision !== undefined && !integer(bookmark.layoutRevision))
        || !(isWalkable(zoneById(bookmark.zoneId), { x: bookmark.position.x, y: bookmark.position.y }) || isWater(zoneById(bookmark.zoneId), { x: bookmark.position.x, y: bookmark.position.y }))
        || !["up", "down", "left", "right"].includes(String(bookmark.direction))) return false;
    }
  }
  if (value.park !== undefined && (!isParkExpedition(value.park) || !value.park.habitats.some(h => h.id === value.zoneId) || value.adventure !== undefined)) return false;
  if (value.playStyle !== undefined && value.playStyle !== "sql" && value.playStyle !== "assisted") return false;
  if (value.target !== undefined && !(value.park !== undefined ? isParkExpedition(value.park) && validParkTarget({ park: value.park }, value.target) : isMapTarget(value.target))) return false;
  if (value.bag !== undefined && !isBagState(value.bag)) return false;
  if (value.adventure !== undefined && !isAdventureProgress(value.adventure)) return false;
  if (value.tutorial !== undefined && !validTutorial(value.tutorial, value.steps)) return false;
  if (value.exploration !== undefined && !isExploration(value.exploration)) return false;
  if (value.fieldObstacles !== undefined && !validObstacleState(value.fieldObstacles, obstacleFloor)) return false;
  const encounter = value.encounter;
  if (encounter !== null && !isSafariEncounter(encounter, value.zoneId, value.park as SafariSession["park"])) return false;
  const caught = value.lastCatch;
  const caughtId = record(caught) && isPokemonProfile(caught.pokemon) ? caught.pokemon.id : undefined;
  if (caught !== null && (!record(caught) || typeof caught.encounterId !== "string" || !caught.encounterId
    || !isPokemonProfile(caught.pokemon) || !integer(caught.attempts) || caught.attempts < 1
    || !isSafariSpecies(caughtId)
    || typeof caught.caughtAt !== "string" || !Number.isFinite(Date.parse(caught.caughtAt))
    || new Date(caught.caughtAt).toISOString() !== caught.caughtAt)) return false;
  if (encounter?.outcome === "fled" && record(caught) && caught.encounterId === encounter.id) return false;
  return encounter === null || encounter.outcome !== "caught" || (record(caught) && caught.encounterId === encounter.id && isPokemonProfile(caught.pokemon) && caught.pokemon.id === encounter.pokemonId);
}

export function restoreSafariSession(value: unknown): SafariSession | null {
  if (record(value)) {
    if (value.target !== undefined && !(value.park !== undefined ? isParkExpedition(value.park) && validParkTarget({ park: value.park }, value.target) : isMapTarget(value.target))) { const { target, ...saved } = value; value = saved; }
    if (record(value) && value.playStyle !== undefined && value.playStyle !== "sql" && value.playStyle !== "assisted") { const { playStyle, ...saved } = value; value = saved; }
  }
  if (record(value) && value.tutorial !== undefined && !validTutorial(value.tutorial, Number(value.steps))) {
    const { tutorial, ...saved } = value;
    value = { ...saved, tutorialBackup: saved.tutorialBackup ?? tutorial };
  }
  if (record(value) && value.adventure !== undefined && !isAdventureProgress(value.adventure)) {
    const { adventure, ...saved } = value;
    value = { ...saved, adventureBackup: saved.adventureBackup ?? adventure };
  }
  // The old 15x10 clearings used different coordinates. Keep the expedition,
  // active task and draft; relocate only the trainer to this route's trailhead.
  if (record(value) && value.version === 1 && isZoneId(value.zoneId) && record(value.position)
    && integer(value.position.x) && value.position.x < 15 && integer(value.position.y) && value.position.y < 10) {
    value = { ...value, version: 2, position: { ...zoneById(value.zoneId).start }, grassSteps: 0 };
  }
  // Existing expeditions keep unlimited attempts, including a partially solved task.
  if (record(value) && value.version === 2 && (value.encounter === null || (record(value.encounter) && typeof value.encounter.caught === "boolean"))) {
    const old = value.encounter;
    if (old) {
      const { caught, ...encounter } = old;
      value = { ...value, version: 3, encounter: { ...encounter, outcome: caught ? "caught" : "active", fleeAfter: null } };
    } else value = { ...value, version: 3 };
  }
  // A damaged additive inventory must not discard the expedition or saved SQL.
  if (record(value) && value.bag !== undefined && !isBagState(value.bag)) {
    const { bag: _invalidBag, ...expedition } = value;
    value = expedition;
  }
  if (record(value) && value.version === 3) {
    if (value.exploration !== undefined && !isExploration(value.exploration)) {
      const { exploration: _invalidExploration, ...saved } = value;
      value = saved;
    }
  }
  if (record(value) && value.version === 3) {
    const current = relocateRebuiltMap(retireUnovaReferences(value, createSafariSession()));
    value = current;
    if (record(current.regionPositions)) {
      value = { ...current, regionPositions: Object.fromEntries(Object.entries(current.regionPositions)
        .map(([id, bookmark]) => [id, record(bookmark) ? relocateRebuiltMap(bookmark) : bookmark])) };
    }
  }
  if (record(value) && value.fieldObstacles !== undefined && !validObstacleState(value.fieldObstacles, obstacleFloor)) {
    const cleaned = sanitizeObstacles(value.fieldObstacles, obstacleFloor);
    if (JSON.stringify(cleaned) !== JSON.stringify(value.fieldObstacles)) {
      const { fieldObstacles: original, ...saved } = value;
      value = { ...saved, ...(!("fieldObstaclesBackup" in saved) ? { fieldObstaclesBackup: original } : {}), ...(cleaned ? { fieldObstacles: cleaned } : {}) };
    }
  }
  return isSafariSession(value) ? relocateObstaclePlayer(value) : null;
}

function relocateRebuiltMap(value: Record<string, unknown>): Record<string, unknown> {
  if (!isZoneId(value.zoneId) || !record(value.position)
    || !integer(value.position.x) || !integer(value.position.y)) return value;
  const zone = zoneById(value.zoneId);
  const previous = value.layoutRevision ?? 0;
  if (!integer(previous) || previous >= (zone.layoutRevision ?? 0)
    || value.position.x >= zone.map[0].length || value.position.y >= zone.map.length) return value;
  // Rebuilt layouts can move a wall onto a previously valid position.
  // Preserve the active catch and draft, and return to the safe trailhead once.
  return { ...value, position: { ...zone.start }, layoutRevision: zone.layoutRevision };
}

// Random values/IDs are supplied by the controller so movement stays pure and
// React's repeated updater evaluation cannot roll a different encounter.
interface EncounterOptions { fleeAfter?: SafariFleeLimit; trainerDays?: number; shinyRoll?: number }

export function walkSafari(
  session: SafariSession, direction: Direction, chance: number, pick: number, encounterId: string,
  { weather = "clear", date, ...options }: EncounterOptions & { weather?: WeatherId; date?: string } = {},
): SafariSession {
  if (session.encounter) return session;
  const portal = regionTravel(session.zoneId, session.position, direction);
  if (portal && !adventureAccess(session, portal.to)) return { ...session, direction };
  const zone = obstacleZone(sessionZone(session), session.fieldObstacles);
  if (portal && isWater(zoneById(portal.to), portal.arrival) && (session.fieldMode !== "surfing" || !fieldUnlocked(session, "surf"))) return { ...session, direction };
  const { position, steps } = portal ? { position: { ...portal.arrival }, steps: 1 } : resolveMovement(classicSurface(session, zone), session.position, direction);
  if (steps === 0) return { ...session, direction };
  const bag = session.bag ?? createBag();
  const repelled = bag.repelSteps >= steps;
  const nextBag = bag.repelSteps > 0 ? { ...bag, repelSteps: Math.max(0, bag.repelSteps - steps) } : session.bag;
  const destination = portal ? zoneById(portal.to) : zone;
  const aquatic = isWater(destination, position);
  const next = advanceTutorialWalk({ ...session, position, direction, fieldMode: aquatic ? "surfing" : undefined, steps: session.steps + steps, ...(nextBag ? { bag: nextBag } : {}) });
  if (portal) return { ...next, zoneId: portal.to, layoutRevision: zoneById(portal.to).layoutRevision ?? 0,
    grassSteps: 0, visited: [...new Set([...visitedLocations(session), portal.to])] };
  const inGrass = aquatic || isEncounterTile(tileAt(zone, position));
  const grassSteps = inGrass ? session.grassSteps + 1 : 0;
  const patch = !repelled && inGrass && !aquatic ? rustlingPatch(zone, session.catches, session.position) : null;
  const rustling = patch && position.x === patch.x && position.y === patch.y;
  const encounter = !repelled && inGrass && (rustling || grassSteps >= 6 || (grassSteps >= 2 && chance < 0.24));
  if (!encounter) return { ...next, grassSteps: repelled ? 0 : grassSteps };
  if (aquatic) {
    const pool = waterSpeciesFor(zone);
    if (!pool.length) return { ...next, grassSteps: 0 };
    const pokemon = rollEncounter({ rows: pool.map(pokemon => ({ pokemon, weight: pokemon.weight })), totalWeight: pool.reduce((sum, pokemon) => sum + pokemon.weight, 0) }, pick);
    return startEncounter(next, pokemon.id, encounterId, options, "overworld-water");
  }
  const { id: pokemonId } = chooseSpecies(zone, pick, session.lastCatch?.pokemon.id, weather, date);
  return startEncounter(next, pokemonId, encounterId, options);
}

/** Mount and land are real movements, with the same gates, step cost and saves. */
export function traverseClassic(session: SafariSession, id: string): SafariSession {
  if (session.encounter || session.exploration?.enabled || !fieldUnlocked(session, "surf")) return session;
  const delta = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[session.direction];
  const target = { x: session.position.x + delta[0], y: session.position.y + delta[1] };
  const zone = obstacleZone(sessionZone(session), session.fieldObstacles);
  const portal = regionTravel(session.zoneId, session.position, session.direction);
  const destination = portal ? zoneById(portal.to) : zone, at = portal?.arrival ?? target;
  if (session.fieldMode === "surfing" ? !isWalkable(destination, at) : !isWater(destination, at)) return session;
  const next = walkSafari({ ...session, fieldMode: "surfing" }, session.direction, 1, 0, id);
  return next.steps === session.steps ? session : next;
}

export function setExplorationMode(session: SafariSession, enabled: boolean): SafariSession {
  if (session.encounter || enabled && !Object.prototype.hasOwnProperty.call(worldManifest.maps, session.zoneId)) return session;
  const saved = session.exploration;
  const position = !enabled && saved?.enabled ? { x: Math.floor(saved.x + .5), y: Math.floor(saved.y + .5) } : session.position;
  const zone = zoneById(session.zoneId), legal = isWalkable(zone, position) || isWater(zone, position);
  const at = legal ? position : session.position;
  return { ...session, position: at, fieldMode: isWater(zone, at) ? "surfing" : undefined, exploration: {
    mapId: session.zoneId, x: at.x, y: at.y, mode: isWater(zone, at) ? "surfing" : "walking", direction: session.direction,
    autoSurf: saved?.autoSurf ?? false, ...(saved?.enabled && enabled ? saved : {}),
    enabled, generation: (saved?.generation ?? 0) + 1,
  } };
}

/** Native doors do not use flight eligibility. Validate against the source warp. */
export function enterSafariDoor(session: SafariSession, at: Position, snapshot: NonNullable<SafariSession["exploration"]>, steps: number): SafariSession {
  if (!session.exploration?.enabled || snapshot.mapId !== session.zoneId) return session;
  const saved = saveExploration(session, snapshot, steps);
  if (saved === session) return session;
  const cell = { x: Math.floor(snapshot.x + .5), y: Math.floor(snapshot.y + .5) };
  if (Math.abs(cell.x - at.x) + Math.abs(cell.y - at.y) > 1) return session;
  const portals = regionFor(session.zoneId)?.locations.length ? regionPortals(session.zoneId) : [];
  const portal = portals.find(p => p.x === at.x && p.y === at.y);
  if (!portal || !adventureAccess(saved, portal.to)) return session;
  return arrive(saved, portal.to, portal.arrival, snapshot.direction);
}

export function checkHoneyTree(session: SafariSession, pick: number, encounterId: string, options: EncounterOptions = {}): SafariSession {
  const tree = zoneById(session.zoneId).honeyTree;
  if (session.encounter || !tree || !isBesideHoneyTree(tree, session.position)) return session;
  const pokemon = rollEncounter(honeyTreeTable(tree), pick);
  return startEncounter(session, pokemon.id, encounterId, options, "honey-tree");
}

function startEncounter(session: SafariSession, pokemonId: number, id: string,
  { fleeAfter = null, trainerDays = 0, shinyRoll = 1 }: EncounterOptions, source?: SafariEncounter["source"]): SafariSession {
  const assignmentId: AssignmentId = inAdventure(session) ? adventureCatchAssignment(session)
    : fieldAssignmentId(session.zoneId, pokemonId) ?? ASSIGNMENTS[session.catches % ASSIGNMENTS.length];
  const shiny = shinyRoll < 1 / shinyOdds(session.bag ?? createBag(), session.catches) && hasShinySprite(pokemonId);
  const level = inAdventure(session) ? 5 + (hasMilestone(session, "pewter") ? 10 : hasMilestone(session, "forest") ? 5 : hasMilestone(session, "viridian") ? 2 : 0) : encounterLevel(id, trainerDays);
  return { ...session, grassSteps: 0, encounter: { id, level, pokemonId, shiny,
    ...(source ? { source } : {}), assignmentId, attempts: 0, outcome: "active", fleeAfter: inAdventure(session) ? null : fleeAfter },
    draft: isAdventureAssignment(assignmentId) ? "SELECT " : isFieldAssignment(assignmentId) ? fieldAssignmentDraft(assignmentId) : "SELECT * FROM pokedex\nWHERE name = " };
}
export function setAdventureMode(session: SafariSession, active: boolean): SafariSession {
  if (session.park) return session;
  if (session.encounter) return session;
  const adventure: AdventureProgress = { version: 1, completed: [], ...session.adventure, active };
  const next = { ...session, adventure };
  if (active && !adventureAccess(next, next.zoneId)) return arrive(next, "pallet-town", zoneById("pallet-town").start, "up");
  return active && next.exploration?.mode === "surfing" && !fieldUnlocked(next, "surf") ? arrive(next, next.zoneId, zoneById(next.zoneId).start, "up") : next;
}
export function startAdventureTask(session: SafariSession, task: AdventureTask, starterId?: number): SafariSession {
  if (!canStartTask(session, task) || starterChoices(task).length > 0 && !starterChoices(task).some(p => p.id === starterId)) return session;
  const pokemonId = starterChoices(task).length ? starterId! : taskPokemon[task as Exclude<AdventureTask, "oak">].id;
  return { ...session, encounter: { id: adventureRewardId(task).slice(7), pokemonId, assignmentId: `adventure-${task}`, attempts: 0, outcome: "active", fleeAfter: null, level: taskDetails[task].level, shiny: task === "johto-rage" }, draft: "SELECT ",
    ...(task === "oak" && session.tutorial?.step === "partner" ? { tutorial: { ...session.tutorial, step: "sql" as const } } : {}) };
}

export function recordSafariReply(session: SafariSession, id: string, reply: SafariCheckReply, at: string): SafariSession {
  const encounter = session.encounter;
  if (!encounter || encounter.id !== id || encounter.outcome !== "active" || reply.error || typeof reply.passed !== "boolean") return session;
  const pokemon = reply.safariPokemon;
  if (reply.passed && pokemon?.id !== encounter.pokemonId) return session;
  const attempts = encounter.attempts + 1;
  const caught = reply.passed && pokemon !== undefined;
  const outcome = caught ? "caught" : encounter.fleeAfter !== null && attempts >= encounter.fleeAfter ? "fled" : "active";
  return { ...(caught ? recordAdventureWin(session, encounter.assignmentId, encounter.pokemonId) : session), encounter: { ...encounter, attempts, outcome }, catches: session.catches + (caught ? 1 : 0),
    lastCatch: caught ? { encounterId: id, pokemon, attempts, caughtAt: at, ...(reply.assisted ? { assisted: true } : {}) } : session.lastCatch };
}
export function changeSafariZone(session: SafariSession, zoneId: ZoneId): SafariSession {
  if (!canTravelTo(session, zoneId)) return session;
  return arrive(session, zoneId, zoneById(zoneId).start, "up");
}
export function canTravelTo(session: SafariSession, zoneId: ZoneId): boolean {
  if (session.adventure?.active && session.adventure.openingStory === 1 && !session.adventure.completed.includes("pewter") && !visitedLocations(session).includes(zoneId)) return false;
  return !session.encounter && (!session.park || session.park.habitats.some(h => h.id === zoneId)) && zoneId !== session.zoneId && adventureAccess(session, zoneId)
    && (!inAdventure(session) || fieldUnlocked(session, "fly") && (!isRegionLocation(zoneId) || visitedLocations(session).includes(zoneId)));
}

function arrive(session: SafariSession, zoneId: ZoneId, position: Position, direction: Direction): SafariSession {
  if (obstacleAt(zoneId, position, session.fieldObstacles)) position = zoneById(zoneId).start;
  const leaving = regionFor(session.zoneId);
  const regionPositions = leaving && isRegionLocation(session.zoneId) && leaving.id !== regionFor(zoneId)?.id
    ? { ...session.regionPositions, [leaving.id]: { zoneId: session.zoneId, position: session.position, direction: session.direction, layoutRevision: session.layoutRevision } }
    : session.regionPositions;
  const aquatic = isWater(zoneById(zoneId), position);
  return { ...session, zoneId, layoutRevision: zoneById(zoneId).layoutRevision ?? 0, position: { ...position }, direction, fieldMode: aquatic ? "surfing" : undefined, grassSteps: 0,
    ...(session.exploration ? { exploration: { ...session.exploration, enabled: session.exploration.enabled && Object.prototype.hasOwnProperty.call(worldManifest.maps, zoneId), mapId: zoneId, x: position.x, y: position.y, mode: aquatic ? "surfing" as const : "walking" as const, direction,
      generation: (session.exploration.generation ?? 0) + 1 } } : {}),
    visited: [...new Set([...visitedLocations(session), zoneId])], ...(regionPositions ? { regionPositions } : {}) };
}
export function changeSafariRegion(session: SafariSession, id: RegionId): SafariSession {
  if (session.park) return session;
  if (session.encounter || regionFor(session.zoneId)?.id === id || !canLeaveKanto(session)) return session;
  const bookmark = session.regionPositions?.[id];
  const saved = bookmark && adventureAccess(session, bookmark.zoneId) ? bookmark : undefined;
  const destination = saved?.zoneId ?? regionById(id).start;
  return arrive(session, destination, saved?.position ?? zoneById(destination).start, saved?.direction ?? "up");
}
