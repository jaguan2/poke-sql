import visitors from "./safari-visitors.json" with { type: "json" };
import type { SafariHabitatId, SafariSpecies } from "./zones";

export const PARK_HABITATS: readonly SafariHabitatId[] = ["forest", "meadow", "wetlands", "ridge", "desert", "tundra", "coast", "cave", "volcano"];
export interface ParkExpedition {
  version: 1; seed: number; round: number; day?: string;
  habitats: { id: SafariHabitatId; residents: number[]; visitors: number[] }[];
}
const residents: Record<SafariHabitatId, number[]> = {
  forest: [10,13,46], meadow: [831,661,427], wetlands: [54,60,79], ridge: [74,27,111],
  desert: [551,328,27], tundra: [220,361,363], coast: [278,98,90], cave: [41,74,92], volcano: [218,322,58],
};
const catalog = new Map(visitors.map(p => [p.id, p]));
export const isParkSpecies = (id: unknown): id is number => typeof id === "number" && catalog.has(id);
const hash = (seed: number, id: number) => { let n = (seed ^ Math.imul(id, 0x45d9f3b)) >>> 0; n = Math.imul(n ^ n >>> 16, 0x45d9f3b); return (n ^ n >>> 16) >>> 0; };
export const isParkDay = (value: unknown): value is string => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && Number.isFinite(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;

/** Walk a seeded, finite deck per habitat. A new expedition advances the deck;
 * saved rosters remain fixed until an explicit or daily renewal. */
export function nextParkExpedition(previous?: ParkExpedition, seed = 1): ParkExpedition {
  seed = previous?.seed ?? seed >>> 0;
  const round = previous ? previous.round + 1 : 0;
  const habitats = Array.from({ length: 6 }, (_, slot) => {
    const index = (round * 6 + slot) % PARK_HABITATS.length, id = PARK_HABITATS[index];
    const deck = visitors.filter(p => p.habitat === id).sort((a,b) => Number(b.missing) - Number(a.missing) || hash(seed, a.id) - hash(seed, b.id) || a.id - b.id);
    const visitsBefore = Math.floor((round * 6 + PARK_HABITATS.length - 1 - index) / PARK_HABITATS.length);
    return { id, residents: [...residents[id]], visitors: Array.from({ length: Math.min(8, deck.length) }, (_, i) => deck[(visitsBefore * 8 + i) % deck.length].id) };
  });
  // Select habitats before shuffling their positions, preserving finite deck coverage.
  const layoutSeed = hash(seed, round + 1);
  habitats.sort((a,b) => hash(layoutSeed, PARK_HABITATS.indexOf(a.id)) - hash(layoutSeed, PARK_HABITATS.indexOf(b.id)));
  return { version: 1, seed, round, habitats, ...(previous?.day ? { day: previous.day } : {}) };
}
export function isParkExpedition(value: unknown): value is ParkExpedition {
  if (!value || typeof value !== "object") return false;
  const p = value as ParkExpedition;
  return p.version === 1 && Number.isSafeInteger(p.seed) && p.seed >= 0 && p.seed <= 0xffffffff
    && (p.day === undefined || isParkDay(p.day))
    && Number.isSafeInteger(p.round) && p.round >= 0 && p.round < 1_000_000
    && Array.isArray(p.habitats) && p.habitats.length === 6 && new Set(p.habitats.map(h => h?.id)).size === 6
    && p.habitats.every(h => h && PARK_HABITATS.includes(h.id) && Array.isArray(h.visitors)
      && h.visitors.length > 0 && h.visitors.length <= 8 && new Set(h.visitors).size === h.visitors.length
      && h.visitors.every(id => catalog.get(id)?.habitat === h.id)
      && Array.isArray(h.residents) && h.residents.length === 3 && new Set(h.residents).size === 3 && h.residents.every(isParkSpecies));
}
export function parkVisitors(expedition: ParkExpedition, id: string): SafariSpecies[] {
  return (expedition.habitats.find(h => h.id === id)?.visitors ?? []).map(id => {
    const p = catalog.get(id)!;
    return { id, name: p.name, weight: p.weight, rarity: p.weight === 1 ? "Rare" : "Uncommon", favoredWeather: [] };
  });
}
export const parkGeneration = (id: number) => catalog.get(id)?.generation;

export function parkResidents(expedition: ParkExpedition, id: string): SafariSpecies[] {
  return (expedition.habitats.find(h => h.id === id)?.residents ?? []).map(id => ({ id, name: catalog.get(id)!.name, weight: 6, rarity: "Common", favoredWeather: [] }));
}
