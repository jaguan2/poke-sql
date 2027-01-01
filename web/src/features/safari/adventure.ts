import sinnohRoutes from "./sinnoh-routes.json" with { type: "json" };
import { JOHTO_STORY, JOHTO_STARTERS, isJohtoTask, mapJohtoStory } from "./johto-story";
import johtoRoutes from "./johto-routes.json" with { type: "json" };
import openingEncounters from "./opening-encounters.json" with { type: "json" };
import { ADVENTURE_TASKS, KANTO_TASKS, HOENN_TASKS, JOHTO_TASKS, JOHTO_GYM_TASKS, JOHTO_OPTIONAL_TASKS, GYM_TASKS, HOENN_GYM_TASKS, HOENN_OPTIONAL_TASKS, OPTIONAL_ADVENTURE_TASKS, type AdventureTask } from "../../shared/pokemon/activity";
import { KANTO_STORY, isStoryTask, mapStory } from "./kanto-story";
import { HOENN_STORY, HOENN_STARTERS, isHoennTask, mapHoennStory } from "./hoenn-story";
import hoennRoutes from "./hoenn-routes.json" with { type: "json" };
import kantoRoutes from "./kanto-routes.json" with { type: "json" };
import type { SafariSession, AssignmentId } from "./types";
import type { ZoneId, SafariSpecies } from "./zones";
import { finishTutorial, tutorialActive } from "./tutorial";
import { isSilverStage, type SilverStage } from "../../shared/pokemon/johto-battles";
import { levelOffset } from "../../shared/pokemon/encounter-level";
import { silverStops, johtoWildRange } from "./johto-encounters";
import { regionalCap } from "../../shared/pokemon/battle-regions";
import { storyTeams, isStoryStage, type StoryStage } from "../../shared/pokemon/trainer-rosters";
import type { TrainerStage } from "../../shared/pokemon/trainer-victory";

export interface AdventureProgress { version: 1; active: boolean; completed: AdventureTask[]; starterId?: number; hoennStarterId?: number; johtoStarterId?: number; openingStory?: 1; rivalWon?: boolean; battlesWon?: StoryStage[] }
export const STARTERS = [{ id: 1, name: "Bulbasaur", type: "Grass / Poison" }, { id: 4, name: "Charmander", type: "Fire" }, { id: 7, name: "Squirtle", type: "Water" }] as const;
export const isStarter = (id: unknown): id is number => STARTERS.some(p => p.id === id);
export const starterChoices = (task: AdventureTask) => task === "oak" ? STARTERS : task === "hoenn-birch" ? HOENN_STARTERS : task === "johto-elm" ? JOHTO_STARTERS : [];
export const isAdventureProgress = (v: unknown): v is AdventureProgress => {
  if (!v || typeof v !== "object") return false;
  const p = v as AdventureProgress;
  return p.version === 1 && typeof p.active === "boolean" && Array.isArray(p.completed)
    && p.completed.every(task => ADVENTURE_TASKS.includes(task)) && new Set(p.completed).size === p.completed.length
    && (p.starterId === undefined || isStarter(p.starterId))
    && (!p.completed.includes("oak") || isStarter(p.starterId))
    && (p.hoennStarterId === undefined || HOENN_STARTERS.some(pokemon => pokemon.id === p.hoennStarterId))
    && (!p.completed.includes("hoenn-birch") || HOENN_STARTERS.some(pokemon => pokemon.id === p.hoennStarterId))
    && (p.johtoStarterId === undefined || JOHTO_STARTERS.some(pokemon => pokemon.id === p.johtoStarterId))
    && (!p.completed.includes("johto-elm") || JOHTO_STARTERS.some(pokemon => pokemon.id === p.johtoStarterId))
    && (p.battlesWon === undefined || Array.isArray(p.battlesWon) && p.battlesWon.every(isStoryStage))
    && (p.openingStory === undefined || p.openingStory === 1) && (p.rivalWon === undefined || typeof p.rivalWon === "boolean");
};
export const inAdventure = (s: SafariSession) => s.adventure?.active === true;
export const hasMilestone = (s: SafariSession, task: AdventureTask) => s.adventure?.completed.includes(task) === true;
const opening = new Set<string>(["pallet-town", "route-1", "viridian-city", "route-22", "route-2", "forest-south-gate", "viridian-forest", "forest-north-gate"]);
const moonTrail = new Set<string>(["route-3", "route-4", "mt-moon-1f", "mt-moon-b1f", "mt-moon-b2f"]);
export const MAIN_ADVENTURE_TASKS = KANTO_TASKS.filter(task => !OPTIONAL_ADVENTURE_TASKS.includes(task));
export const HOENN_MAIN_TASKS = HOENN_TASKS.filter(task => !HOENN_OPTIONAL_TASKS.includes(task));
export const JOHTO_MAIN_TASKS = JOHTO_TASKS.filter(task => !JOHTO_OPTIONAL_TASKS.includes(task));
export const adventureChapter = (s: Pick<SafariSession, "zoneId">) => Object.prototype.hasOwnProperty.call(sinnohRoutes, s.zoneId)
  ? undefined
  : Object.prototype.hasOwnProperty.call(johtoRoutes, s.zoneId)
  ? { id: "johto" as const, name: "Johto", main: JOHTO_MAIN_TASKS as readonly AdventureTask[], optional: JOHTO_OPTIONAL_TASKS, gyms: JOHTO_GYM_TASKS, hall: "johto-hall-of-fame", champion: "johto-champion" as const }
  : Object.prototype.hasOwnProperty.call(hoennRoutes, s.zoneId)
  ? { id: "hoenn" as const, name: "Hoenn", main: HOENN_MAIN_TASKS as readonly AdventureTask[], optional: HOENN_OPTIONAL_TASKS, gyms: HOENN_GYM_TASKS, hall: "ever-grande-city-hall-of-fame", champion: "hoenn-champion" as const }
  : { id: "kanto" as const, name: "Kanto", main: MAIN_ADVENTURE_TASKS as readonly AdventureTask[], optional: OPTIONAL_ADVENTURE_TASKS, gyms: GYM_TASKS, hall: "hall-of-fame", champion: "champion" as const };
export const nextAdventureTask = (s: SafariSession) => adventureChapter(s)?.main.find(task => !hasMilestone(s, task));
export const openingStory = (s: SafariSession) => inAdventure(s) && s.adventure?.openingStory === 1 && adventureChapter(s)?.id === "kanto";
export function openingBattleStage(s: SafariSession): TrainerStage | undefined {
  if (!openingStory(s) || !hasMilestone(s,"oak")) return;
  if (!s.adventure?.rivalWon) return "rival";
  if (hasMilestone(s,"forest") && !hasMilestone(s,"pewter")) return "brock";
}
export function canStartOpeningBattle(s: SafariSession, stage: TrainerStage): boolean {
  return openingStory(s) && !s.encounter && hasMilestone(s,"oak") && (stage === "rival" ? s.zoneId === "route-1" : stage === "brock" && s.zoneId === "pewter-gym" && hasMilestone(s,"forest") && s.adventure?.rivalWon === true);
}
export const canLeaveKanto = (s: SafariSession) => !inAdventure(s) || hasMilestone(s, "cerulean");
const adventureRoutes: Readonly<Record<string, { name: string; requires?: readonly string[] }>> = { ...kantoRoutes, ...hoennRoutes, ...johtoRoutes };
export function adventureAccess(s: SafariSession, id: string): boolean {
  if (openingStory(s)) {
    if (hasMilestone(s,"oak") && !s.adventure?.rivalWon && !["pallet-town","route-1"].includes(id)) return false;
    if (id === "pewter-gym") return hasMilestone(s,"forest");
  }
  if (inAdventure(s)) {
    if ((Object.prototype.hasOwnProperty.call(hoennRoutes, id) || Object.prototype.hasOwnProperty.call(johtoRoutes, id)) && !canLeaveKanto(s)) return false;
    const recipe = adventureRoutes[id];
    if (recipe?.requires) return recipe.requires.every(required => s.adventure?.completed.some(done => done === required));
  }
  if (canLeaveKanto(s)) return true;
  return id === "pallet-town" || hasMilestone(s, "oak") && (opening.has(id) || id === "pewter-city" && hasMilestone(s, "forest")
    || moonTrail.has(id) && hasMilestone(s, "pewter") || id === "cerulean-city" && hasMilestone(s, "moon"));
}
export function fieldUnlocked(s: SafariSession, kind: "cut" | "smash" | "strength" | "surf" | "fly"): boolean {
  return !inAdventure(s) || !adventureChapter(s) || hasMilestone(s, kind === "cut" ? "forest" : kind === "fly" ? "pewter" : "cerulean");
}
export function adventureObjective(s: SafariSession): string {
  const chapter = adventureChapter(s);
  if (!chapter) return "Explore Sinnoh and research Pokémon locations. Your regional quests resume when you return to Kanto, Hoenn or Johto.";
  if (tutorialActive(s)) {
    if (s.tutorial?.step === "welcome") return "Meet Professor Oak and begin your adventure.";
    if (s.tutorial?.step === "movement") return "Practise walking around Pallet Town. Take three steps.";
    if (s.tutorial?.step === "partner" || !s.encounter) return "Choose Bulbasaur, Charmander, or Squirtle as your first partner.";
    return "Choose Catch, then complete your first SQL task beside the game window.";
  }
  if (openingStory(s) || chapter.id === "johto") {
    const here = nextAdventureTask(s);
    if (here && isStoryStage(here) && !pendingSilver(s) && s.zoneId === taskLocations[here])
      return s.adventure?.battlesWon?.includes(here)
        ? `Battle won. Complete the research here for ${taskDetails[here].label}.`
        : `Defeat ${storyTeams[here][0]}, then complete the research here.`;
  }
  if (openingStory(s)) {
    if (openingBattleStage(s) === "rival") return s.zoneId === "route-1" ? "Battle your rival on Route 1, then continue north to Viridian City." : "Head north from Pallet Town to Route 1. Your rival is waiting for your first battle.";
    if (openingBattleStage(s) === "brock") return s.zoneId === "pewter-gym" ? "Challenge Brock. Defeat Geodude and Onix with your party to earn the Boulder Badge." : "Leave Viridian Forest through its north gate. In Pewter City, walk into Pewter Gym and challenge Brock.";
  }
  if (chapter.id === "johto") {
    const task = nextAdventureTask(s);
    const rival = pendingSilver(s);
    if (rival) return s.zoneId === silverStops[rival][0] ? "Battle Silver. Check your party before you challenge him." : silverStops[rival][1];
    if (task && isJohtoTask(task)) return s.zoneId === taskLocations[task] ? `${JOHTO_STORY[task].action}.` : JOHTO_STORY[task].objective;
    return s.zoneId === "johto-hall-of-fame" ? "Johto Champion. Your party is recorded in the Hall of Fame. Look for Silver in New Bark Town or explore Mt. Silver." : "You are the Johto Champion! Enter the Hall of Fame beyond Lance’s room, or explore optional research.";
  }
  if (chapter.id === "hoenn") {
    const task = nextAdventureTask(s);
    if (task && isHoennTask(task)) {
      const story = HOENN_STORY[task];
      if (s.zoneId !== taskLocations[task]) return story.objective;
      if (task === "hoenn-birch") return "Choose Treecko, Torchic or Mudkip with Professor Birch.";
      return story.action === story.label ? `${story.action}.` : `${story.action}. ${story.label}.`;
    }
    return s.zoneId === chapter.hall ? "Hoenn Champion. Your party is recorded in the Hall of Fame. Explore optional Legendary and Frontier research."
      : "You are the Hoenn Champion! Enter the Hall of Fame beyond Wallace’s room, or explore optional research.";
  }
  if (!hasMilestone(s, "oak")) return "Visit Professor Oak in Pallet Town and choose your first partner.";
  if (!hasMilestone(s, "viridian")) return s.zoneId === "viridian-city" ? "Talk to the Viridian researcher and identify the Route 1 sighting." : "Follow Route 1 to Viridian City. Help the researcher identify a local Pokémon.";
  if (!hasMilestone(s, "forest")) return "Meet the ranger in Viridian Forest and complete the forest survey.";
  if (!hasMilestone(s, "pewter")) return s.zoneId === "pewter-city" ? "Challenge Brock in Pewter Gym to earn the Boulder Badge." : "Reach Pewter City and take Brock’s Rock-type challenge.";
  if (!hasMilestone(s, "moon")) return s.zoneId === "mt-moon-b2f" ? "Talk to the Mt. Moon researcher and complete the evolution study." : "Follow Route 3 east from Pewter, then Route 4 to Mt. Moon. Help the researcher on B2F.";
  if (!hasMilestone(s, "cerulean")) return s.zoneId === "cerulean-city" ? "Challenge Misty in Cerulean Gym to earn the Cascade Badge." : "Leave Mt. Moon by its eastern exit. Follow Route 4 to Cerulean City and challenge Misty.";
  const task = nextAdventureTask(s);
  if (task && isStoryTask(task)) return s.zoneId === taskLocations[task] ? `${KANTO_STORY[task].action}. ${KANTO_STORY[task].label}.` : KANTO_STORY[task].objective;
  return s.zoneId === "hall-of-fame" ? "Kanto Champion. Your party is recorded in the Hall of Fame. Explore optional Legendary research when you’re ready."
    : "You are the Kanto Champion! Enter the Hall of Fame beyond the Champion’s room, or explore optional research.";
}
function mapOpening<T>(map: (entry: (typeof openingEncounters)[keyof typeof openingEncounters]) => T) {
  return Object.fromEntries(Object.entries(openingEncounters).map(([id, entry]) => [id, map(entry)])) as Record<keyof typeof openingEncounters, T>;
}
const { oak: _oakPokemon, ...openingPokemon } = mapOpening(entry => entry.pokemon);
export const taskLocations: Record<AdventureTask, ZoneId> = { ...mapOpening(entry => entry.location as ZoneId), ...mapStory(task => task.location as ZoneId), ...mapHoennStory(task => task.location as ZoneId), ...mapJohtoStory(task => task.location as ZoneId) };
export const taskPokemon: Record<Exclude<AdventureTask, "oak">, { id: number; name: string }> = { ...openingPokemon, ...mapStory(task => task.pokemon), ...mapHoennStory(task => task.pokemon), ...mapJohtoStory(task => task.pokemon) };
export const taskDetails: Record<AdventureTask, { title: string; label: string; talk: string; action: string; dialogue: string; reward: string; lesson: string; level: number }> = {
  oak: { title: "Professor Oak’s lab", label: "Choose your first partner", talk: "Talk to Professor Oak", action: "Choose your first partner", dialogue: "Choose your first partner.", reward: "First partner caught! Head north to Route 1. Open PC Boxes to view your party.", lesson: "SELECT chooses columns; WHERE selects the Pokémon. Return only the requested columns.", level: 5 },
  viridian: { title: "Viridian researcher", label: "Identify the Route 1 sighting", talk: "Talk to the researcher", action: "Investigate Route 1 sighting", dialogue: "I saw a small Flying-type on Route 1. Can you identify it? Afterward, follow Route 2 north to Viridian Forest.", reward: "Sighting identified. Follow Route 2 north, through the south gate, to the forest ranger.", lesson: "IN limits the candidates. Parentheses keep the two type checks together when combined with AND.", level: 5 },
  forest: { title: "Forest ranger", label: "Survey the forest · Cut", talk: "Talk to the ranger", action: "Start forest survey", dialogue: "Group the forest Pokémon by type. I’ll teach you Cut for the side paths. Pewter City is beyond the north gate.", reward: "Cut learned. Face a small tree and interact to clear it. The Route 2 sighting is optional; continue north to Pewter for Brock.", lesson: "WHERE selects the five species before GROUP BY collects matching types. COUNT(*) counts each group; ORDER BY sorts the result.", level: 5 },
  pewter: { title: "Pewter Gym · Brock", label: "Boulder Badge", talk: "Talk to Brock", action: "Challenge Brock", dialogue: "Show me which attacking types are strong against Rock. Earn the Boulder Badge, then take Route 3 east toward Mt. Moon.", reward: "Boulder Badge earned. Fly back to visited Kanto places with the Region map. Continue east onto Route 3, then Route 4 and Mt. Moon.", lesson: "Join types twice with different aliases: one for the attacking type and one for Rock. damage_factor greater than 1 means super-effective.", level: 10 },
  clearing: { title: "Ranger’s rare sighting", label: "Optional · Route 2 Cut clearing", talk: "Investigate the clearing", action: "Investigate the clearing", dialogue: "A fast Pokémon is hiding beyond the Cut trees. This research is optional; you can return whenever you like.", reward: "Optional sighting recorded. Your main quest continues above the game.", lesson: "Sort speed from highest to lowest. A second sort on id makes ties predictable; LIMIT 1 keeps the fastest species.", level: 8 },
  moon: { title: "Mt. Moon researcher", label: "Study evolution in Mt. Moon", talk: "Talk to the cave researcher", action: "Study Mt. Moon Pokémon", dialogue: "Help me compare these evolution families. Use a LEFT JOIN so a Pokémon with no next evolution stays in your results.", reward: "Mt. Moon research complete. Take the northeastern ladder and the eastern exit to Route 4, then continue to Cerulean City.", lesson: "Use pokemon twice: p is the current species and e is its evolution. LEFT JOIN keeps species with no match, with NULL for the evolution name.", level: 12 },
  cerulean: { title: "Cerulean Gym · Misty", label: "Cascade Badge", talk: "Talk to Misty", action: "Challenge Misty", dialogue: "Survey the types on my Staryu and Starmie team. Combine JOIN and GROUP BY to earn the Cascade Badge.", reward: "Cascade Badge earned! Surf and journeys to other regions are available. Continue north on Routes 24 and 25 to help Bill at the Sea Cottage.", lesson: "JOIN finds every type on each team member. GROUP BY type and COUNT(*) count members of each type. Starmie contributes to both its types.", level: 18 },
  ...KANTO_STORY, ...HOENN_STORY, ...JOHTO_STORY,
};
export function pendingSilver(s: SafariSession): SilverStage | undefined {
  if (!inAdventure(s) || adventureChapter(s)?.id !== "johto" || !s.adventure?.johtoStarterId) return;
  const task = nextAdventureTask(s);
  if (task && isSilverStage(task) && !s.adventure.battlesWon?.includes(task)) return task;
}
export function pendingStoryBattle(s: SafariSession): StoryStage | undefined {
  const chapter = adventureChapter(s);
  if (!chapter || chapter.id === "kanto" && !openingStory(s)) return;
  const rival = pendingSilver(s);
  if (rival) return !s.encounter && silverStops[rival][0] === s.zoneId ? rival : undefined;
  return chapter.main.find((task): task is StoryStage => isStoryStage(task)
    && !s.adventure?.battlesWon?.includes(task) && taskAvailable(s, task));
}
export function canStartTask(s: SafariSession, task: AdventureTask): boolean {
  if ((adventureChapter(s)?.id !== "kanto" || openingStory(s)) && isStoryStage(task) && !s.adventure?.battlesWon?.includes(task)) return false;
  return taskAvailable(s, task);
}
function taskAvailable(s: SafariSession, task: AdventureTask): boolean {
  if (!adventureChapter(s)) return false;
  if (openingStory(s) && (task === "pewter" || task !== "oak" && !s.adventure?.rivalWon)) return false;
  if (!inAdventure(s) || !adventureAccess(s, s.zoneId) || s.encounter || s.zoneId !== taskLocations[task] || hasMilestone(s, task)) return false;
  if (tutorialActive(s) && (s.tutorial?.step === "welcome" || s.tutorial?.step === "movement")) return false;
  if (isJohtoTask(task)) return JOHTO_STORY[task].requires.every(required => s.adventure?.completed.some(done => done === required));
  if (isHoennTask(task)) return HOENN_STORY[task].requires.every(required => s.adventure?.completed.some(done => done === required));
  if (isStoryTask(task)) return KANTO_STORY[task].requires.every(required => s.adventure?.completed.some(done => done === required));
  return task === "oak" || task === "viridian" && hasMilestone(s, "oak") || task === "forest" && hasMilestone(s, "viridian")
    || task === "pewter" && hasMilestone(s, "forest") || task === "clearing" && hasMilestone(s, "forest") && hasClearingPath(s)
    || task === "moon" && hasMilestone(s, "pewter") || task === "cerulean" && hasMilestone(s, "moon");
}
export const hasClearingPath = (s: SafariSession) => (s.fieldObstacles?.maps["route-2"]?.removed.length ?? 0) > 0;
export const adventureTaskFor = (id: AssignmentId): AdventureTask | undefined => ADVENTURE_TASKS.find(task => id === `adventure-${task}`);
export function recordAdventureWin(s: SafariSession, id: AssignmentId, pokemonId: number): SafariSession {
  const task = adventureTaskFor(id);
  if (!task || !s.adventure) return s;
  return finishTutorial({ ...s, adventure: { ...s.adventure, completed: [...new Set([...s.adventure.completed, task])],
    ...(task === "oak" ? { starterId: pokemonId } : task === "hoenn-birch" ? { hoennStarterId: pokemonId } : task === "johto-elm" ? { johtoStarterId: pokemonId } : {}) } });
}
export const isAdventureAssignment = (id: AssignmentId): id is Extract<AssignmentId, `adventure-${string}`> => typeof id === "string" && id.startsWith("adventure-");
export function adventureWildLevel(s: SafariSession, seed = ""): number {
  const chapter = adventureChapter(s);
  if (!chapter) return 15;
  if (chapter.id === "johto") {
    const range = johtoWildRange(s.zoneId);
    if (range) return range[0] + levelOffset(seed, range[1]-range[0]+1);
  }
  if (chapter.id !== "kanto") {
    const cap = regionalCap(chapter.id, s.adventure?.completed ?? [])!;
    return hasMilestone(s,chapter.champion) ? 55 : Math.max(5,cap - 8);
  }
  if (openingStory(s)) {
    const last = MAIN_ADVENTURE_TASKS.filter(task => isStoryStage(task) && hasMilestone(s,task)).pop();
    if (last && isStoryStage(last)) return Math.max(15, storyTeams[last][1] - 2);
  }
  return hasMilestone(s, "pewter") ? 15 : hasMilestone(s, "forest") ? 10 : hasMilestone(s, "viridian") ? 7 : 5;
}
export function adventureCatchAssignment(s: SafariSession): AssignmentId {
  if (!adventureChapter(s)) return "field-notes";
  if (adventureChapter(s)?.id === "johto") return hasMilestone(s,"johto-morty") ? "adventure-abilities"
    : hasMilestone(s,"johto-falkner") ? "adventure-types" : "adventure-filter";
  if (hasMilestone(s, "cerulean")) return "adventure-abilities";
  return hasMilestone(s, "forest") ? "adventure-types" : "adventure-filter";
}
export function activitySpecies(s: Pick<SafariSession, "encounter">): SafariSpecies | undefined {
  const e = s.encounter;
  if (!e || !adventureTaskFor(e.assignmentId)) return undefined;
  const p = [...STARTERS, ...HOENN_STARTERS, ...JOHTO_STARTERS].find(p => p.id === e.pokemonId) ?? Object.values(taskPokemon).find(p => p.id === e.pokemonId);
  return p ? { ...p, weight: 1, rarity: "Rare", favoredWeather: [] } : undefined;
}
export function adventureAssignment(id: AssignmentId, pokemon: { id: number; name: string }) {
  const task = adventureTaskFor(id);
  if (task === "oak" || task === "hoenn-birch" || task === "johto-elm") {
    if (!starterChoices(task).some(p => p.id === pokemon.id)) throw new Error("Choose one of this professor’s three partners.");
    return { title: taskDetails[task].title, topic: "SELECT · WHERE", prompt: `Choose ${pokemon.name} as your ${task === "oak" ? "first" : task === "johto-elm" ? "Johto" : "Hoenn"} partner. Return id, name, and type1 from pokedex, in that order, for this species only.`, hint: `Select the three requested columns. Filter with WHERE name = '${pokemon.name}'.`,
      sql: `SELECT id, name, type1 FROM pokedex WHERE id = ${pokemon.id};` };
  }
  if (task && taskPokemon[task].id !== pokemon.id) throw new Error("This research encounter does not match the task.");
  if (task && isJohtoTask(task)) return JOHTO_STORY[task];
  if (task && isHoennTask(task)) return HOENN_STORY[task];
  if (task && isStoryTask(task)) return KANTO_STORY[task];
  const tasks = {
    viridian: { title: "Viridian researcher", topic: "WHERE · AND", prompt: "A small Normal/Flying Pokémon was seen on Route 1. Search the Route 1 candidates, Pidgey and Rattata. Return id and name for the Flying-type Pokémon, in that order.", hint: "Limit the candidates with id IN (16, 19), then check either type slot for 'flying'.", sql: "SELECT id, name FROM pokedex WHERE id IN (16, 19) AND (type1 = 'flying' OR type2 = 'flying');" },
    forest: { title: "Forest ranger survey", topic: "GROUP BY · COUNT", prompt: "Survey Caterpie, Metapod, Weedle, Kakuna, and Pikachu (IDs 10, 11, 13, 14, 25). Return type1 and the number of species for each primary type. Sort by type1 ascending. Complete the survey to catch Caterpie and earn Cut.", hint: "Filter the five IDs, select type1 and COUNT(*), GROUP BY type1, then ORDER BY type1.", sql: "SELECT type1, COUNT(*) FROM pokedex WHERE id IN (10, 11, 13, 14, 25) GROUP BY type1 ORDER BY type1;" },
    pewter: { title: "Brock’s Rock-type challenge", topic: "JOIN · WHERE · ORDER BY", prompt: "Prepare for Onix. Return attacking type name and damage_factor for every type super-effective against Rock. Use types and type_matchups; sort by attacking type name ascending. Complete the catch to earn the Boulder Badge.", hint: "Join types twice, for attacking_type_id and defending_type_id. Filter the defending name to 'rock' and damage_factor > 1.", sql: "SELECT a.name, m.damage_factor FROM type_matchups m JOIN types a ON a.id = m.attacking_type_id JOIN types d ON d.id = m.defending_type_id WHERE d.name = 'rock' AND m.damage_factor > 1 ORDER BY a.name;" },
    clearing: { title: "The forest clearing", topic: "ORDER BY · LIMIT", prompt: "The ranger spotted something fast beyond the Cut trees. From Caterpie, Weedle, and Pikachu (IDs 10, 13, 25), return id, name, and speed for the fastest species. Break ties by id ascending.", hint: "Filter the three IDs, ORDER BY speed DESC, id ASC, and LIMIT 1.", sql: "SELECT id, name, speed FROM pokedex WHERE id IN (10, 13, 25) ORDER BY speed DESC, id LIMIT 1;" },
    moon: { title: "Mt. Moon evolution study", topic: "LEFT JOIN · NULL", prompt: "Study Clefairy, Clefable and Geodude (IDs 35, 36, 74). Return each Pokémon name and its next evolution name, in that order. Keep Pokémon with no next evolution as NULL. Sort by the original species id, then the evolution id, ascending. Complete the study to catch Clefairy.", hint: "LEFT JOIN pokemon e ON e.evolves_from_id = p.id. Filter p.id, then order by p.id and e.id.", sql: "SELECT p.name, e.name\nFROM pokemon p\nLEFT JOIN pokemon e ON e.evolves_from_id = p.id\nWHERE p.id IN (35, 36, 74)\nORDER BY p.id, e.id;" },
    cerulean: { title: "Misty’s Water-team survey", topic: "JOIN · GROUP BY · COUNT", prompt: "Survey Staryu and Starmie (IDs 120 and 121). Return type name and the number of team members with that type, in that order. Include both type slots. Sort by type name ascending. Complete the challenge to catch Starmie and earn the Cascade Badge.", hint: "Join pokemon_types to types. Filter pokemon_id IN (120, 121), GROUP BY the type name and count the rows.", sql: "SELECT t.name, COUNT(*)\nFROM pokemon_types pt\nJOIN types t ON t.id = pt.type_id\nWHERE pt.pokemon_id IN (120, 121)\nGROUP BY t.name\nORDER BY t.name;" },
  };
  if (task) return tasks[task];
  const tier = id === "adventure-filter" ? 0 : id === "adventure-types" ? 1 : 2;
  return tier === 0 ? { title: "Field identification", topic: "SELECT · WHERE", prompt: `Catch ${pokemon.name}. Return id, name, type1, and type2, in that order, for this Pokémon only. Keep a missing type as NULL.`, hint: "Select exactly the four requested columns from pokedex and filter by name or id.", sql: `SELECT id, name, type1, type2 FROM pokedex WHERE id = ${pokemon.id};` }
    : tier === 1 ? { title: "Type investigation", topic: "JOIN · ORDER BY", prompt: `Record ${pokemon.name}’s types to make the catch. Return Pokémon name, type name, and slot, in that order, sorted by slot ascending.`, hint: "Join pokemon → pokemon_types → types, filter the Pokémon, then sort by slot.", sql: `SELECT p.name, t.name, pt.slot FROM pokemon p JOIN pokemon_types pt ON pt.pokemon_id = p.id JOIN types t ON t.id = pt.type_id WHERE p.id = ${pokemon.id} ORDER BY pt.slot;` }
    : { title: "Ability investigation", topic: "Many-to-many JOIN", prompt: `Catch ${pokemon.name} by surveying its abilities. Return Pokémon name, ability name, and is_hidden, in that order. Sort by is_hidden, then ability name ascending.`, hint: "Join pokemon → pokemon_abilities → abilities. Keep every ability and sort both requested keys.", sql: `SELECT p.name, a.name, pa.is_hidden FROM pokemon p JOIN pokemon_abilities pa ON pa.pokemon_id = p.id JOIN abilities a ON a.id = pa.ability_id WHERE p.id = ${pokemon.id} ORDER BY pa.is_hidden, a.name;` };
}
