import type { SafariSpecies } from "./zones";

import pools from "./water-pools.json" with { type: "json" };
type Row = readonly (string | number)[];
const inland: Readonly<Record<string, readonly Row[]>> = pools.inland;
const coast: Readonly<Record<string, readonly Row[]>> = pools.coast;
export function regionalWaterSpecies(region: string, id: string): readonly SafariSpecies[] | undefined {
  return (coast[id] ?? inland[region])?.map(([id, name, weight]) => ({ id: Number(id), name: String(name), weight: Number(weight), rarity: Number(weight) <= 20 ? "Uncommon" : "Common", favoredWeather: [] }));
}
