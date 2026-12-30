import data from "./level-evolutions.json" with { type: "json" };
import { isPokemonProfile } from "../../shared/pokemon/profile";
import type { CapturedPokemon } from "./types";

/** Capture level/species remain history. Training uses a transparent 100 XP per level. */
export const currentPokemon = (capture: CapturedPokemon) => capture.training?.pokemon ?? capture.pokemon;
export const trainedLevel = (level: number | null, xp?: number | null) =>
  xp == null ? level : Math.min(100, (level ?? 5) + Math.floor(xp / 100));
export const currentLevel = (capture: CapturedPokemon) => trainedLevel(capture.level, capture.training?.xp);
export function addTrainingXp(capture: CapturedPokemon, xp: number): CapturedPokemon {
  const training = capture.training ?? { version: 1 as const, xp: 0, pokemon: capture.pokemon, evolutions: [] };
  return { ...capture, training: { ...training, xp: Math.min(1_000_000, training.xp + xp) } };
}
export function availableEvolution(capture: CapturedPokemon) {
  if (!capture.training) return undefined;
  return data.rules.find(rule => rule.from === currentPokemon(capture).id && rule.level <= (currentLevel(capture) ?? 0));
}
const isTimestamp = (value: unknown): value is string => typeof value === "string" && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
export function evolveCapture(capture: CapturedPokemon, at: string): CapturedPokemon {
  if (!isTimestamp(at)) throw new Error("The evolution time could not be saved. Try again.");
  const rule = availableEvolution(capture);
  if (!rule || !capture.training) throw new Error("This Pokémon is not ready for a supported level evolution.");
  return { ...capture, training: { ...capture.training, pokemon: rule.pokemon,
    evolutions: [...capture.training.evolutions, { pokemon: rule.pokemon, level: currentLevel(capture)!, evolvedAt: at }] } };
}
export function validTraining(value: unknown): value is NonNullable<CapturedPokemon["training"]> {
  if (!value || typeof value !== "object") return false;
  const t = value as NonNullable<CapturedPokemon["training"]>;
  return t.version === 1 && Number.isSafeInteger(t.xp) && t.xp >= 0 && t.xp <= 1_000_000 && isPokemonProfile(t.pokemon)
    && Array.isArray(t.evolutions) && t.evolutions.length <= 10
    && t.evolutions.every(e => e && isPokemonProfile(e.pokemon) && Number.isInteger(e.level) && e.level >= 5 && e.level <= 100 && (e.evolvedAt === undefined || isTimestamp(e.evolvedAt)));
}
