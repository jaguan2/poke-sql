import { GYM_TASKS, HOENN_GYM_TASKS, JOHTO_GYM_TASKS, isChampionTask } from "../../shared/pokemon/activity";
import type { IVs } from "../../shared/pokemon/ivs";
import type { CaptureReceipt, Collection } from "./types";

// Original species at capture, from pokemon.is_legendary OR pokemon.is_mythical.
const rareSpecies = new Set([
  144,145,146,150,151,243,244,245,249,250,251,377,378,379,380,381,382,383,384,385,386,
  480,481,482,483,484,485,486,487,488,489,490,491,492,493,494,638,639,640,641,642,643,644,
  645,646,647,648,649,716,717,718,719,720,721,772,773,785,786,787,788,789,790,791,792,
  800,801,802,807,808,809,888,889,890,891,892,893,894,895,896,897,898,905,1001,1002,1003,
  1004,1007,1008,1014,1015,1016,1017,1024,1025,
]);
// Earlier Adventure and Safari receipts share source="safari". Only these
// habitat names identify the separate park on existing saves.
const parkLocations = new Set(["Verdant Forest", "Willow Wetlands", "Amber Ridge", "Sunlit Meadow",
  "Azure Coast", "Mirage Dunes", "Moonstone Caverns", "Frostveil Tundra", "Ember Foothills"]);
const gyms = new Set<string>([...GYM_TASKS, ...HOENN_GYM_TASKS, ...JOHTO_GYM_TASKS]);

// A reproducible game roll lets two devices upgrade the same old save identically.
// Never seed from mutable training, current species, nickname or placement.
export function individualValues(c: CaptureReceipt, recipientId?: string): IVs {
  if (c.ivs) return c.ivs;
  let seed = 2166136261;
  for (const ch of [c.id, c.pokemon.id, recipientId ?? c.firstRecordedAt].join("|"))
    seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
  function roll(range: number) {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return Math.floor(((t ^ (t >>> 14)) >>> 0) / 4294967296 * range);
  }
  const kind = c.activity?.kind;
  const starter = kind === "oak" || kind === "hoenn-birch" || kind === "johto-elm";
  const park = c.source === "safari" && parkLocations.has(c.location ?? "");
  const floor = starter ? 20 : park ? 5 : 0;
  const count = rareSpecies.has(c.pokemon.id) || (kind && (gyms.has(kind) || isChampionTask(kind))) ? 3
    : c.source === "daily" ? 2 : 0;
  const ivs = Array.from({ length: 6 }, () => floor + roll(32 - floor)) as IVs;
  const remaining = [0, 1, 2, 3, 4, 5];
  for (let i = 0; i < count; i++) ivs[remaining.splice(roll(remaining.length), 1)[0]] = 31;
  return ivs;
}

export function backfillIVs(collection: Collection): Collection {
  if (collection.captures.every(c => c.ivs)) return collection;
  return { ...collection, captures: collection.captures.map(c => c.ivs ? c : { ...c, ivs: individualValues(c) }) };
}
