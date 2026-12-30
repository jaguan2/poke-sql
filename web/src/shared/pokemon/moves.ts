import data from "./battle-data.json" with { type: "json" };

export interface Move {
  name: string; type: string; power: number; category: string;
}
export interface BattleMove extends Move {
  accuracy: number; pp: number; priority: number; effect: string; chance: number;
}
export type Stat = "attack" | "defense" | "special_attack" | "special_defense" | "speed";
interface Species extends Record<Stat, number> {
  name: string; hp: number; types: string[]; parent: number | null;
  learnset: { level: number; move: number }[];
}
export const species: Record<number, Species> = data.pokemon;
export const factors: Record<string, number> = data.factors;
export const moves: Record<number, BattleMove> = {
  ...data.moves,
  0: { name: "Struggle", type: "normal", power: 40, category: "physical", accuracy: 100,
    priority: 0, pp: 0, effect: "", chance: 0 },
};

export function learnset(pokemonId: number) {
  const levels = new Map<number, number>();
  const seen = new Set<number>();
  let id: number | null = pokemonId;
  while (id && !seen.has(id) && species[id]) {
    seen.add(id);
    for (const { level, move } of species[id].learnset)
      levels.set(move, Math.min(level, levels.get(move) ?? Infinity));
    id = species[id].parent;
  }
  return [...levels].map(([move, level]) => ({ move, level })).sort((a, b) => b.level - a.level || a.move - b.move);
}

export function availableMoves(pokemonId: number, level: number): number[] {
  const ids = learnset(pokemonId).filter(row => row.level <= level).map(row => row.move);
  const attacks = ids.filter(id => moves[id].power > 0);
  const support = ids.filter(id => !moves[id].power);
  // Keep a support option where possible, with a damaging move first.
  return [...attacks.slice(0, 3), ...support, ...attacks.slice(3)].slice(0, 4);
}

export function legalMoves(pokemonId: number, level: number, ids: number[]) {
  if (!Array.isArray(ids) || !ids.length || ids.length > 4 || new Set(ids).size !== ids.length) return false;
  const learned = learnset(pokemonId).filter(row => row.level <= level);
  return ids.every(id => learned.some(row => row.move === id)) &&
    (ids.some(id => moves[id].power) || !learned.some(row => moves[row.move].power));
}

export function moveHint(move: BattleMove) {
  const effects: Record<string, string> = {
    "lower-attack": "Lower foe’s Attack", "lower-defense": "Lower foe’s Defense",
    "raise-attack": "Raise Attack", "raise-defense": "Raise Defense",
    slow: "Lower foe’s Speed", poison: "Poison", burn: "Burn", paralysis: "Paralyze",
    heal: "Restore half HP", drain: "Recover half damage",
  };
  const text = effects[move.effect] ?? "";
  return text && move.chance < 100 ? move.chance + "% " + text : text;
}
