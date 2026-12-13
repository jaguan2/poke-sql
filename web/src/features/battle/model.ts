import data from "./battle-data.json" with { type: "json" };
import type { TrainerStage } from "../../shared/pokemon/trainer-victory";
interface Species {
  name: string;
  hp: number;
  attack: number;
  defense: number;
  special_attack: number;
  special_defense: number;
  speed: number;
  types: string[];
  parent: number | null;
  learnset: {
    level: number;
    move: number;
  }[];
}
export interface Move {
  name: string;
  type: string;
  power: number;
  category: string;
}
const species: Record<string, Species> = data.pokemon;
const moves: Record<string, Move> = data.moves;
const factors: Record<string, number> = data.factors;
export interface Fighter {
  id: string;
  pokemonId: number;
  level: number;
  hp: number;
  shiny: boolean;
}
export interface BattlePartyMember {
  id: string;
  pokemonId: number;
  level: number;
  shiny: boolean;
}
export interface TrainerBattle {
  version: 1;
  id: string;
  stage: TrainerStage;
  starterId: number;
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
  kind: "move" | "switch" | "potion";
  name: string;
  moveId: number | null;
  type: string | null;
  power: number | null;
  effectiveness: number | null;
  expectedDamage: number | null;
  partyId: string | null;
}
export const battleLocation = (stage: TrainerStage) => stage === "rival" ? "route-1" : "pewter-gym";
export const trainerName = (stage: TrainerStage) => stage === "rival" ? "Rival" : "Brock";
export const fighterName = (fighter: Fighter) => species[fighter.pokemonId].name;
export function availableMoves(pokemonId: number, level: number): number[] {
  const learned = new Map<number, number>();
  const visit = (id: number) => {
    const p = species[id];
    if (!p)
      return;
    if (p.parent && p.parent !== id)
      visit(p.parent);
    for (const row of p.learnset)
      if (row.level <= level)
        learned.set(row.move, row.level);
  };
  visit(pokemonId);
  return [...learned].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 4).map(([id]) => id);
}
export const eligibleParty = (party: BattlePartyMember[]) => party.filter(p => species[p.pokemonId] && Number.isInteger(p.level) && p.level >= 1 && p.level <= 100 && availableMoves(p.pokemonId, p.level).length > 0).slice(0, 6);
export const maxHp = (p: Pick<Fighter, "pokemonId" | "level">) => Math.floor(2 * species[p.pokemonId].hp * p.level / 100) + p.level + 10;
const stat = (p: Fighter, key: "attack" | "defense" | "special_attack" | "special_defense" | "speed") => Math.floor(2 * species[p.pokemonId][key] * p.level / 100) + 5;
export const effectiveness = (move: Move, target: Fighter) => species[target.pokemonId].types.reduce((value, type) => value * (factors[`${move.type}:${type}`] ?? 1), 1);
export function damage(attacker: Fighter, defender: Fighter, move: Move): number {
  const effect = effectiveness(move, defender);
  if (effect === 0)
    return 0;
  const special = move.category === "special";
  const base = Math.floor(Math.floor((2 * attacker.level / 5 + 2) * move.power * stat(attacker, special ? "special_attack" : "attack") / stat(defender, special ? "special_defense" : "defense")) / 50) + 2;
  return Math.max(1, Math.floor(base * (species[attacker.pokemonId].types.includes(move.type) ? 1.5 : 1) * effect));
}
function opponentTeam(stage: TrainerStage, starterId: number): BattlePartyMember[] {
  return stage === "rival" ? [{ id: "rival-partner", pokemonId: starterId === 1 ? 4 : starterId === 4 ? 7 : 1, level: 4, shiny: false }]
    : [{ id: "brock-geodude", pokemonId: 74, level: 8, shiny: false }, { id: "brock-onix", pokemonId: 95, level: 9, shiny: false }];
}
export function createTrainerBattle(stage: TrainerStage, starterId: number, party: BattlePartyMember[], id: string): TrainerBattle {
  if (![1, 4, 7].includes(starterId))
    throw new Error("Choose your partner with Professor Oak first.");
  const eligible = eligibleParty(party);
  if (!eligible.length)
    throw new Error("Add a Kanto Pokémon with a damaging level-up move to your party in PC Boxes.");
  const heal = (p: BattlePartyMember): Fighter => ({ ...p, hp: maxHp(p) });
  return { version: 1, id, stage, starterId, party: eligible.map(heal), opponents: opponentTeam(stage, starterId).map(heal), active: 0, opponent: 0, turn: 0, potions: 2, phase: "active", draft: "SELECT action, name, type, effectiveness, expected_damage\nFROM battle_moves\nORDER BY expected_damage DESC;", log: [`${trainerName(stage)} challenges you! Go, ${species[eligible[0].pokemonId].name}!`] };
}
export function battleActions(b: TrainerBattle): BattleAction[] {
  if (b.phase !== "active")
    return [];
  const player = b.party[b.active], target = b.opponents[b.opponent];
  const actions: BattleAction[] = player.hp > 0 ? availableMoves(player.pokemonId, player.level).map(id => {
    const move = moves[id];
    return { action: `move:${id}`, kind: "move", name: move.name, moveId: id, type: move.type, power: move.power, effectiveness: effectiveness(move, target), expectedDamage: damage(player, target, move), partyId: player.id };
  }) : [];
  for (const p of b.party)
    if (p.id !== player.id && p.hp > 0)
      actions.push({ action: `switch:${p.id}`, kind: "switch", name: `Switch to ${fighterName(p)}`, moveId: null, type: null, power: null, effectiveness: null, expectedDamage: null, partyId: p.id });
  if (player.hp > 0 && player.hp < maxHp(player) && b.potions > 0)
    actions.push({ action: "potion", kind: "potion", name: "Potion", moveId: null, type: null, power: null, effectiveness: null, expectedDamage: null, partyId: player.id });
  return actions;
}
/** Every accepted SELECT chooses one currently legal action; no canonical answer
* is required. State, not SQL text, resolves the deterministic combat turn. */
export function resolveBattleTurn(previous: TrainerBattle, actionId: string): TrainerBattle {
  const action = battleActions(previous).find(a => a.action === actionId);
  if (!action)
    throw new Error("Choose one action from the current battle_actions table.");
  const b: TrainerBattle = { ...previous, turn: previous.turn + 1, party: previous.party.map(p => ({ ...p })), opponents: previous.opponents.map(p => ({ ...p })), log: [] };
  const player = b.party[b.active], foe = b.opponents[b.opponent];
  const attack = (from: Fighter, to: Fighter, moveId: number) => {
    const move = moves[moveId], hit = damage(from, to, move);
    to.hp = Math.max(0, to.hp - hit);
    const effect = effectiveness(move, to);
    b.log.push(`${fighterName(from)} used ${move.name}. ${hit} damage.${effect > 1 ? " Super effective!" : effect === 0 ? " No effect." : effect < 1 ? " Not very effective." : ""}`);
    if (to.hp === 0)
      b.log.push(`${fighterName(to)} fainted.`);
  };
  const counter = () => {
    const target = b.party[b.active];
    const choice = availableMoves(foe.pokemonId, foe.level).sort((a, c) => damage(foe, target, moves[c]) - damage(foe, target, moves[a]) || a - c)[0];
    attack(foe, target, choice);
  };
  if (action.kind === "switch") {
    const forced = player.hp === 0;
    b.active = b.party.findIndex(p => p.id === action.partyId);
    b.log.push(`Go, ${fighterName(b.party[b.active])}!`);
    if (!forced)
      counter();
  }
  else if (action.kind === "potion") {
    b.potions--;
    const restored = Math.min(20, maxHp(player) - player.hp);
    player.hp += restored;
    b.log.push(`Potion restored ${restored} HP to ${fighterName(player)}.`);
    counter();
  }
  else {
    const first = stat(player, "speed") >= stat(foe, "speed");
    if (!first)
      counter();
    if (player.hp > 0)
      attack(player, foe, action.moveId!);
    if (first && foe.hp > 0)
      counter();
  }
  if (b.party.every(p => p.hp === 0)) {
    b.phase = "lost";
    b.log.push("Your party needs a rest. Heal and try again; your Pokémon and progress are safe.");
  }
  else if (foe.hp === 0) {
    const next = b.opponents.findIndex(p => p.hp > 0);
    if (next < 0) {
      b.phase = "won";
      b.log.push(`${trainerName(b.stage)} was defeated!`);
    }
    else {
      b.opponent = next;
      b.log.push(`${trainerName(b.stage)} sent out ${fighterName(b.opponents[next])}!`);
    }
  }
  b.log = [...previous.log, ...b.log].slice(-16);
  return b;
}
export const actionSql = (action: string) => `SELECT action FROM battle_actions WHERE action = '${action.replace(/'/g, "''")}';`;
export const bestMoveSql = "SELECT action\nFROM battle_moves\nORDER BY expected_damage DESC, move_id\nLIMIT 1;";
export function isTrainerBattle(value: unknown): value is TrainerBattle {
  if (!value || typeof value !== "object")
    return false;
  const b = value as TrainerBattle;
  if (b.version !== 1 || !(b.stage === "rival" || b.stage === "brock") || ![1, 4, 7].includes(b.starterId) || typeof b.id !== "string" || !b.id || b.id.length > 100
    || !Number.isSafeInteger(b.turn) || b.turn < 0 || b.turn > 10000 || !Number.isInteger(b.potions) || b.potions < 0 || b.potions > 2
    || typeof b.draft !== "string" || b.draft.length > 100000
    || (b.lastAssistedSql !== undefined && (typeof b.lastAssistedSql !== "string" || b.lastAssistedSql.length > 100000)) || !Array.isArray(b.log) || b.log.length > 16 || b.log.some(l => typeof l !== "string" || l.length > 500))
    return false;
  const valid = (p: Fighter) => p && typeof p.id === "string" && p.id.length > 0 && p.id.length <= 160 && Number.isInteger(p.pokemonId) && p.pokemonId >= 1 && p.pokemonId <= 151 && !!species[p.pokemonId] && Number.isInteger(p.level) && p.level >= 1 && p.level <= 100 && Number.isInteger(p.hp) && p.hp >= 0 && p.hp <= maxHp(p) && typeof p.shiny === "boolean" && availableMoves(p.pokemonId, p.level).length > 0;
  if (!Array.isArray(b.party) || !b.party.length || b.party.length > 6 || !b.party.every(valid) || new Set(b.party.map(p => p.id)).size !== b.party.length || !Array.isArray(b.opponents) || !b.opponents.every(valid))
    return false;
  const team = opponentTeam(b.stage, b.starterId);
  if (team.length !== b.opponents.length || team.some((p, i) => p.pokemonId !== b.opponents[i].pokemonId || p.level !== b.opponents[i].level || p.id !== b.opponents[i].id))
    return false;
  if (!Number.isInteger(b.active) || !b.party[b.active] || !Number.isInteger(b.opponent) || !b.opponents[b.opponent])
    return false;
  return b.phase === "won" ? b.opponents.every(p => p.hp === 0) && b.party.some(p => p.hp > 0)
    : b.phase === "lost" ? b.party.every(p => p.hp === 0) && b.opponents.some(p => p.hp > 0)
      : b.phase === "active" && b.party.some(p => p.hp > 0) && b.opponents[b.opponent].hp > 0;
}
