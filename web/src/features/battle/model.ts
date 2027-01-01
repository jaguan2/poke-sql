import { MAX_SQL_LENGTH } from "../../shared/sql/types";
import { roster } from "../../shared/pokemon/trainer-rosters";
import { isBattleRegion, regionalRules, type BattleRegion } from "../../shared/pokemon/battle-regions";
import { validRegionalStage, isTrainerStage, type TrainerStage } from "../../shared/pokemon/trainer-victory";
import { validIVs, type IVs } from "../../shared/pokemon/ivs";
import { availableMoves, factors, legalMoves, moves, species, type Move, type Stat } from "../../shared/pokemon/moves";
export { availableMoves, type Move } from "../../shared/pokemon/moves";

export interface Fighter extends BattlePartyMember {
  hp: number;
  pp?: Record<number, number>;
  status?: "burn" | "poison" | "paralysis";
  stages?: Partial<Record<"attack" | "defense" | "speed", number>>;
  focused?: boolean;
}
export interface BattlePartyMember {
  ivs?: IVs;
  moves?: number[];
  id: string;
  pokemonId: number;
  level: number;
  shiny: boolean;
}
export interface TrainerBattle {
  version: 1;
  id: string;
  stage: TrainerStage;
  starterId?: number;
  region?: BattleRegion;
  levelCap?: number;
  party: Fighter[];
  opponents: Fighter[];
  active: number;
  opponent: number;
  turn: number;
  potions: number;
  phase: "active" | "won" | "lost";
  log: string[];
  draft: string;
  lastAssistedSql?: string;
}
export interface BattleAction {
  action: string;
  kind: "move" | "switch" | "potion" | "guard";
  pp?: number; accuracy?: number; effect?: string; priority?: number;
  name: string;
  moveId: number | null;
  type: string | null;
  power: number | null;
  effectiveness: number | null;
  expectedDamage: number | null;
  partyId: string | null;
}
export const trainerName = (stage: TrainerStage) => stage === "rival" ? "Rival" : stage === "brock" ? "Brock"
  : roster(stage, 1)?.[0] ?? `Wild ${species[Number(stage.slice(5))].name}`;
export const fighterName = (fighter: Fighter) => species[fighter.pokemonId].name;
export const eligibleParty = (party: BattlePartyMember[]) => party.filter(p =>
  species[p.pokemonId] && Number.isInteger(p.level) && p.level >= 1 && p.level <= 100).slice(0, 6);
export const maxHp = (p: Pick<Fighter, "pokemonId" | "level" | "ivs">) =>
  Math.floor((2 * species[p.pokemonId].hp + (p.ivs?.[0] ?? 0)) * p.level / 100) + p.level + 10;
const ivIndex = { attack: 1, defense: 2, special_attack: 3, special_defense: 4, speed: 5 };
export function stat(p: Fighter, key: Stat) {
  const base = Math.floor((2 * species[p.pokemonId][key] + (p.ivs?.[ivIndex[key]] ?? 0)) * p.level / 100) + 5;
  const stage = key === "attack" || key === "defense" || key === "speed" ? p.stages?.[key] ?? 0 : 0;
  const scale = stage >= 0 ? (2 + stage) / 2 : 2 / (2 - stage);
  const impaired = key === "attack" && p.status === "burn" || key === "speed" && p.status === "paralysis";
  return Math.max(1, Math.floor(base * scale * (impaired ? 0.5 : 1)));
}
export const effectiveness = (move: Move, target: Fighter) => move === moves[0] ? 1 : species[target.pokemonId].types.reduce((value, type) => value * (factors[`${move.type}:${type}`] ?? 1), 1);
export function damage(attacker: Fighter, defender: Fighter, move: Move): number {
  const effect = effectiveness(move, defender);
  if (!move.power || effect === 0)
    return 0;
  const special = move.category === "special";
  const base = Math.floor(Math.floor((2 * attacker.level / 5 + 2) * move.power * stat(attacker, special ? "special_attack" : "attack") / stat(defender, special ? "special_defense" : "defense")) / 50) + 2;
  return Math.max(1, Math.floor(base * (move !== moves[0] && species[attacker.pokemonId].types.includes(move.type) ? 1.5 : 1) * effect * (attacker.focused ? 1.5 : 1)));
}
type Wild = { level: number; shiny?: boolean };
function opponentTeam(stage: TrainerStage, starterId: number | undefined, wild?: Wild): BattlePartyMember[] {
  if (stage.startsWith("wild:")) {
    if (!wild) throw new Error("The wild encounter is no longer available.");
    return [{ id: stage, pokemonId: Number(stage.slice(5)), level: wild.level, shiny: !!wild.shiny }];
  }
  const team = roster(stage, starterId);
  if (team) {
    const [, level, ...ids] = team;
    return ids.map((pokemonId, i) => ({ id: `${stage}-${i}`, pokemonId, level: level + (i === ids.length-1 ? 1 : 0), shiny: false }));
  }
  return stage === "rival" ? [{ id: "rival-partner", pokemonId: starterId === 1 ? 4 : starterId === 4 ? 7 : 1, level: 4, shiny: false }]
    : [{ id: "brock-geodude", pokemonId: 74, level: 8, shiny: false }, { id: "brock-onix", pokemonId: 95, level: 9, shiny: false }];
}
type BattleContext = { region?: BattleRegion; levelCap?: number };
function validContext(stage: TrainerStage, starter: number | undefined, {region = "kanto", levelCap}: BattleContext) {
  if (!isBattleRegion(region) || !validRegionalStage(stage,region)) return false;
  const rules = regionalRules[region];
  return (rules.starters.length ? starter !== undefined && rules.starters.includes(starter) : starter === undefined)
    && (levelCap === undefined || Number.isInteger(levelCap) && levelCap >= 1 && levelCap <= 100);
}
export function createTrainerBattle(stage: TrainerStage, starterId: number | undefined, party: BattlePartyMember[], id: string, wild?: Wild, context: BattleContext = {}): TrainerBattle {
  if (!isTrainerStage(stage) || !validContext(stage,starterId,context))
    throw new Error("Choose a valid partner for this region first.");
  const eligible = eligibleParty(party);
  if (!eligible.length)
    throw new Error("Add a Pokémon to your party in PC Boxes.");
  // The Gym team has trained Attack. Matchups and switching still matter.
  const team = opponentTeam(stage, starterId, wild);
  if (stage === "brock") for (const foe of team) foe.ivs = [10, 15, 0, 0, 10, 10];
  const heal = (p: BattlePartyMember): Fighter => {
    const ids = p.moves && legalMoves(p.pokemonId, p.level, p.moves) ? p.moves : availableMoves(p.pokemonId, p.level);
    return { ...p, hp: maxHp(p), moves: ids, pp: Object.fromEntries(ids.map(id => [id, moves[id].pp])) };
  };
  const {region,levelCap} = context;
  const synced = eligible.map(p => heal(levelCap && p.level > levelCap ? {...p,level:levelCap} : p));
  return { version: 1, id, stage, starterId, region, levelCap, party: synced, opponents: team.map(heal), active: 0, opponent: 0, turn: 0, potions: 2, phase: "active", draft: "SELECT action, name, type, effectiveness, expected_damage\nFROM battle_moves\nORDER BY expected_damage DESC;", log: [`${trainerName(stage)} challenges you! Go, ${species[eligible[0].pokemonId].name}!`] };
}
export const remainingPP = (p: Fighter, id: number) => p.pp?.[id] ?? moves[id].pp;
function choices(p: Fighter, target: Fighter) {
  const ids = (p.moves ?? availableMoves(p.pokemonId, p.level)).filter(id => remainingPP(p, id) > 0);
  if (!ids.some(id => damage(p, target, moves[id]) > 0)) ids.push(0);
  return ids;
}

export function battleActions(b: TrainerBattle): BattleAction[] {
  if (b.phase !== "active") return [];
  const player = b.party[b.active], target = b.opponents[b.opponent];
  const actions: BattleAction[] = player.hp > 0 ? choices(player, target).map(id => {
    const move = moves[id];
    const hit = damage(player, target, move);
    return { action: `move:${id}`, kind: "move", name: move.name, moveId: id, type: move.type,
      power: move.power, effectiveness: move.power ? effectiveness(move, target) : null,
      expectedDamage: hit, partyId: player.id, pp: remainingPP(player, id), accuracy: move.accuracy,
      priority: move.priority, effect: move.effect };
  }) : [];
  const other = { moveId: null, type: null, power: null, effectiveness: null, expectedDamage: null };
  for (const p of b.party)
    if (p.id !== player.id && p.hp > 0)
      actions.push({ ...other, action: `switch:${p.id}`, kind: "switch", name: `Switch to ${fighterName(p)}`, partyId: p.id });
  if (player.hp > 0 && (player.hp < maxHp(player) || player.status) && b.potions > 0)
    actions.push({ ...other, action: "potion", kind: "potion", name: "Potion", partyId: player.id });
  if (player.hp > 0 && !player.focused)
    actions.push({ ...other, action: "guard", kind: "guard", name: "Guard", partyId: player.id });
  return actions;
}

// Commit to a visible plan BEFORE the player switches or chooses a command.
export function opponentPlan(b: TrainerBattle) {
  const foe = b.opponents[b.opponent], target = b.party[b.active];
  const ids = choices(foe, target);
  const score = (id: number) => {
    const m = moves[id], hit = damage(foe, target, m);
    if (hit >= target.hp) return 1000 + m.accuracy + m.priority;
    if (m.effect === "heal" && foe.hp < maxHp(foe) / 3) return 900;
    if (b.turn % 3 === 1 && !target.focused && foe.hp > maxHp(foe) / 3) {
      if (m.effect === "raise-defense" && !foe.stages?.defense
        && choices(target, foe).some(mid => moves[mid].category === "physical")) return 500;
      if (m.effect === "lower-defense" && !target.stages?.defense) return 500;
      if (m.effect === "lower-attack" && !target.stages?.attack
        && choices(target, foe).some(mid => moves[mid].category === "physical")) return 500;
    }
    return hit * m.accuracy / 100;
  };
  const id = ids.sort((a, c) => score(c) - score(a) || a - c)[0];
  const heavy = b.turn % 3 === 2 && moves[id].power > 0;
  return { id, move: moves[id], heavy, hit: Math.floor(damage(foe, target, moves[id]) * (heavy ? 1.5 : 1)) };
}

// Save/reload and research queries cannot reroll the outcome of the same turn.
function roll(b: TrainerBattle, who: Fighter, event: string) {
  let seed = 2166136261;
  for (const ch of [b.id, b.turn, who.id, event].join("|")) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
  return (seed >>> 0) % 100;
}

function applyEffect(b: TrainerBattle, from: Fighter, to: Fighter, id: number, dealt: number) {
  const move = moves[id], effect = move.effect;
  if (!effect || roll(b, from, "effect") >= move.chance) return;
  if (effect === "heal" || effect === "drain") {
    const amount = Math.min(maxHp(from) - from.hp, Math.ceil((effect === "heal" ? maxHp(from) : dealt) / 2));
    from.hp += amount;
    if (amount) b.log.push(`${fighterName(from)} recovered ${amount} HP.`);
    return;
  }
  if (to.hp === 0) return;
  if (effect === "poison" || effect === "burn" || effect === "paralysis") {
    const types = species[to.pokemonId].types;
    if (to.status || (effect === "poison" && (types.includes("poison") || types.includes("steel")))
      || (effect === "burn" && types.includes("fire")) || (effect === "paralysis" && types.includes("electric"))
      || (move.type === "electric" && types.includes("ground"))) {
      if (!move.power) b.log.push("No effect.");
      return;
    }
    to.status = effect;
    b.log.push(`${fighterName(to)} is ${effect === "burn" ? "burned" : effect === "poison" ? "poisoned" : "paralyzed"}!`);
    return;
  }
  const boost = effect.startsWith("raise");
  const target = boost ? from : to;
  const key = effect.endsWith("attack") ? "attack" : effect.endsWith("defense") ? "defense" : "speed";
  const prior = target.stages?.[key] ?? 0;
  const next = Math.max(-2, Math.min(2, prior + (boost ? 1 : -1)));
  target.stages = { ...target.stages, [key]: next };
  b.log.push(`${fighterName(target)}’s ${key} ${prior === next ? "is at its limit" : boost ? "rose" : "fell"}.`);
}

function attack(b: TrainerBattle, from: Fighter, to: Fighter, id: number, heavy = false, guard = false) {
  const move = moves[id];
  if (id) from.pp = { ...from.pp, [id]: remainingPP(from, id) - 1 };
  const label = `${fighterName(from)} used ${move.name}.`;
  if (roll(b, from, "accuracy") >= move.accuracy) {
    b.log.push(label + " Missed!");
    return;
  }
  const base = damage(from, to, move);
  if (move.power && !base) { b.log.push(label + " No effect."); return; }
  if (guard && heavy) {
    b.log.push(label + " Perfect guard! No damage.");
    return;
  }
  const hit = base ? Math.max(1, Math.floor(base * (heavy ? 1.5 : 1) * (guard ? 0.25 : 1))) : 0;
  if (hit) from.focused = false;
  const dealt = Math.min(to.hp, hit);
  to.hp -= dealt;
  const effect = effectiveness(move, to);
  b.log.push(label + (hit ? ` ${dealt} damage.${effect > 1 ? " Super effective!" : effect < 1 ? " Not very effective." : ""}` : ""));
  if (!guard || move.effect.startsWith("raise") || move.effect === "heal" || move.effect === "drain")
    applyEffect(b, from, to, id, dealt);
  if (to.hp === 0) b.log.push(`${fighterName(to)} fainted.`);
}

export function resolveBattleTurn(previous: TrainerBattle, actionId: string): TrainerBattle {
  const action = battleActions(previous).find(a => a.action === actionId);
  if (!action) throw new Error("Choose one action from the current battle_actions table.");
  const b: TrainerBattle = { ...previous, turn: previous.turn + 1, party: previous.party.map(p => ({ ...p })),
    opponents: previous.opponents.map(p => ({ ...p })), log: [] };
  const player = b.party[b.active], foe = b.opponents[b.opponent];
  const plan = opponentPlan(previous);
  const forced = player.hp === 0;
  const counter = () => attack(b, foe, b.party[b.active], plan.id, plan.heavy, action.kind === "guard");
  if (action.kind === "switch") {
    delete player.stages;
    delete player.focused;
    b.active = b.party.findIndex(p => p.id === action.partyId);
    b.log.push(`Go, ${fighterName(b.party[b.active])}!`);
    if (!forced) counter();
  } else if (action.kind === "guard") {
    player.focused = true;
    b.log.push("Guard up! Your next hit deals 50% more damage.");
    counter();
  } else if (action.kind === "potion") {
    b.potions--;
    const restored = Math.min(20, maxHp(player) - player.hp);
    player.hp += restored;
    b.log.push(`Potion restored ${restored} HP${player.status ? " and cured " + player.status : ""}.`);
    delete player.status;
    counter();
  } else {
    const first = action.priority === plan.move.priority
      ? stat(player, "speed") >= stat(foe, "speed") : action.priority! > plan.move.priority;
    if (!first) counter();
    if (player.hp > 0) attack(b, player, foe, action.moveId!);
    if (first && foe.hp > 0) counter();
  }
  if (!forced) for (const p of [foe, b.party[b.active]]) {
    if (!p.hp || (p.status !== "burn" && p.status !== "poison")) continue;
    const loss = Math.min(p.hp, Math.ceil(maxHp(p) / (p.status === "poison" ? 8 : 16)));
    p.hp -= loss;
    b.log.push(`${fighterName(p)} lost ${loss} HP to ${p.status}.${p.hp ? "" : " Fainted!"}`);
  }
  if (b.party.every(p => !p.hp)) {
    b.phase = "lost";
    b.log.push("Heal and try again. Your Pokémon and progress are safe.");
  } else if (!foe.hp) {
    const next = b.opponents.findIndex(p => p.hp > 0);
    if (next < 0) {
      b.phase = "won";
      b.log.push(`${trainerName(b.stage)} was defeated!`);
    } else {
      b.opponent = next;
      b.log.push(`${trainerName(b.stage)} sent out ${fighterName(b.opponents[next])}!`);
    }
  }
  b.log = [...previous.log, ...b.log].slice(-16);
  return b;
}
export const actionSql = (action: string) => `SELECT action FROM battle_actions WHERE action = '${action.replace(/'/g, "''")}';`;
export const bestMoveSql = "SELECT action\nFROM battle_moves\nORDER BY expected_damage DESC, move_id\nLIMIT 1;";
// Existing turn snapshots keep their original opponents through reward retry.
const previousLevels: Partial<Record<TrainerStage, number>> = {
  surge: 17, celadon: 21, cinnabar: 38, earth: 42, bruno: 51, lance: 57,
};
export function isTrainerBattle(value: unknown): value is TrainerBattle {
  if (!value || typeof value !== "object")
    return false;
  const b = value as TrainerBattle;
  if (b.version !== 1 || !isTrainerStage(b.stage) || !validContext(b.stage,b.starterId,b) || typeof b.id !== "string" || !b.id || b.id.length > 100
    || !Number.isSafeInteger(b.turn) || b.turn < 0 || b.turn > 10000 || !Number.isInteger(b.potions) || b.potions < 0 || b.potions > 2
    || typeof b.draft !== "string" || b.draft.length > MAX_SQL_LENGTH
    || (b.lastAssistedSql !== undefined && (typeof b.lastAssistedSql !== "string" || b.lastAssistedSql.length > MAX_SQL_LENGTH)) || !Array.isArray(b.log) || b.log.length > 16 || b.log.some(l => typeof l !== "string" || l.length > 500))
    return false;
  const valid = (p: Fighter) => p && typeof p.id === "string" && p.id.length > 0 && p.id.length <= 160 && Number.isInteger(p.pokemonId) && p.pokemonId >= 1 && p.pokemonId <= 1025 && !!species[p.pokemonId] && Number.isInteger(p.level) && p.level >= 1 && p.level <= 100 && Number.isInteger(p.hp) && p.hp >= 0 && (p.ivs === undefined || validIVs(p.ivs)) && p.hp <= maxHp(p) && typeof p.shiny === "boolean"
    && (p.moves === undefined || (Array.isArray(p.moves) && !p.moves.length && !availableMoves(p.pokemonId,p.level).length) || legalMoves(p.pokemonId,p.level,p.moves))
    && (p.pp === undefined || !!p.pp && typeof p.pp === "object" && !Array.isArray(p.pp)
      && Object.entries(p.pp).every(([id, n]) => (p.moves ?? availableMoves(p.pokemonId,p.level)).includes(Number(id))
        && Number.isInteger(n) && n >= 0 && n <= moves[Number(id)].pp))
    && (p.status === undefined || ["burn","poison","paralysis"].includes(p.status))
    && (p.focused === undefined || typeof p.focused === "boolean")
    && (p.stages === undefined || !!p.stages && typeof p.stages === "object" && !Array.isArray(p.stages)
      && Object.entries(p.stages).every(([key,n]) => ["attack","defense","speed"].includes(key) && Number.isInteger(n) && Math.abs(n) <= 2));
  if (!Array.isArray(b.party) || !b.party.length || b.party.length > 6 || !b.party.every(p => valid(p) && p.level <= (b.levelCap ?? 100)) || new Set(b.party.map(p => p.id)).size !== b.party.length || !Array.isArray(b.opponents) || !b.opponents.length || b.opponents.length > 6 || !b.opponents.every(valid))
    return false;
  const team = opponentTeam(b.stage, b.starterId, b.opponents[0]);
  const prior = previousLevels[b.stage];
  const legacy = prior !== undefined && b.opponents[0].level === prior;
  if (team.length !== b.opponents.length || team.some((p, i) => {
    const expectedId = legacy && b.stage === "bruno" && i === 3 ? 95 : p.pokemonId;
    const level = legacy ? prior + Number(i === team.length - 1) : p.level;
    return expectedId !== b.opponents[i].pokemonId || level !== b.opponents[i].level || p.id !== b.opponents[i].id;
  })) return false;
  if (!Number.isInteger(b.active) || !b.party[b.active] || !Number.isInteger(b.opponent) || !b.opponents[b.opponent])
    return false;
  return b.phase === "won" ? b.opponents.every(p => p.hp === 0) && b.party.some(p => p.hp > 0)
    : b.phase === "lost" ? b.party.every(p => p.hp === 0)
      : b.phase === "active" && b.party.some(p => p.hp > 0) && b.opponents[b.opponent].hp > 0;
}
