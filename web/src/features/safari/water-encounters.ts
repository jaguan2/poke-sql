import type { SafariSpecies } from "./zones";

// Authored PokéSQL Surf pools. Coastal overrides keep inland and sea searches distinct.
type Row = readonly [number, string, number];
const inland: Record<string, readonly Row[]> = {
  kanto: [[54, "Psyduck", 40], [60, "Poliwag", 40], [118, "Goldeen", 20]],
  johto: [[194, "Wooper", 45], [60, "Poliwag", 35], [79, "Slowpoke", 20]],
  hoenn: [[183, "Marill", 50], [283, "Surskit", 15], [118, "Goldeen", 35]],
  sinnoh: [[54, "Psyduck", 40], [418, "Buizel", 40], [194, "Wooper", 20]],
};
const coast: Record<string, readonly Row[]> = {
  "pallet-town": [[72, "Tentacool", 60], [116, "Horsea", 25], [129, "Magikarp", 15]],
  "route-104": [[72, "Tentacool", 50], [278, "Wingull", 40], [129, "Magikarp", 10]],
  "new-bark-town": [[72, "Tentacool", 60], [170, "Chinchou", 20], [129, "Magikarp", 20]],
};
export function regionalWaterSpecies(region: string, id: string): readonly SafariSpecies[] | undefined {
  return (coast[id] ?? inland[region])?.map(([id, name, weight]) => ({ id, name, weight, rarity: weight <= 20 ? "Uncommon" : "Common", favoredWeather: [] }));
}
