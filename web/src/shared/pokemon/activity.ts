/** Durable reward details travel with the capture outbox, including its recipients. */
import { isPokemonProfile, type PokemonProfile } from "./profile";
export const KANTO_TASKS = ["oak", "viridian", "forest", "pewter", "clearing", "moon", "cerulean", "bill", "captain", "surge", "rock-tunnel", "celadon", "hideout", "tower", "fuchsia", "safari", "silph", "saffron", "mansion", "cinnabar", "earth", "victory", "lorelei", "bruno", "agatha", "lance", "champion", "articuno", "zapdos", "moltres", "mewtwo"] as const;
export const HOENN_TASKS = ["hoenn-birch", "hoenn-rival", "hoenn-petalburg", "hoenn-woods", "hoenn-roxanne", "hoenn-devon", "hoenn-steven", "hoenn-brawly", "hoenn-slateport", "hoenn-wattson", "hoenn-meteor", "hoenn-chimney", "hoenn-flannery", "hoenn-norman", "hoenn-weather", "hoenn-scope", "hoenn-winona", "hoenn-pyre", "hoenn-magma", "hoenn-aqua", "hoenn-tate", "hoenn-space", "hoenn-seafloor", "hoenn-origin", "hoenn-sky", "hoenn-juan", "hoenn-victory", "hoenn-sidney", "hoenn-phoebe", "hoenn-glacia", "hoenn-drake", "hoenn-champion", "hoenn-rayquaza", "hoenn-groudon", "hoenn-kyogre", "hoenn-regirock", "hoenn-regice", "hoenn-registeel", "hoenn-latias", "hoenn-latios", "hoenn-frontier"] as const;
export type KantoTask = typeof KANTO_TASKS[number];
export type HoennTask = typeof HOENN_TASKS[number];
export const ADVENTURE_TASKS = [...KANTO_TASKS, ...HOENN_TASKS] as const;
export type AdventureTask = typeof ADVENTURE_TASKS[number];
export const GYM_TASKS: readonly AdventureTask[] = ["pewter", "cerulean", "surge", "celadon", "fuchsia", "saffron", "cinnabar", "earth"];
export const OPTIONAL_ADVENTURE_TASKS: readonly AdventureTask[] = ["clearing", "articuno", "zapdos", "moltres", "mewtwo"];
export const HOENN_GYM_TASKS: readonly AdventureTask[] = ["hoenn-roxanne", "hoenn-brawly", "hoenn-wattson", "hoenn-flannery", "hoenn-norman", "hoenn-winona", "hoenn-tate", "hoenn-juan"];
export const HOENN_OPTIONAL_TASKS: readonly AdventureTask[] = ["hoenn-rayquaza", "hoenn-groudon", "hoenn-kyogre", "hoenn-regirock", "hoenn-regice", "hoenn-registeel", "hoenn-latias", "hoenn-latios", "hoenn-frontier"];
export const ALL_OPTIONAL_TASKS = [...OPTIONAL_ADVENTURE_TASKS, ...HOENN_OPTIONAL_TASKS];
export const isChampionTask = (kind: ActivityReward["kind"]) => kind === "champion" || kind === "hoenn-champion";
export interface HallOfFameMember { captureId: string; pokemon: PokemonProfile; level: number | null; shiny: boolean }
export interface ActivityReward { version: 1; kind: AdventureTask | "catch"; partyIds: string[]; hallOfFame?: HallOfFameMember[] }
export const activityXp = (kind: ActivityReward["kind"]) => (kind === "oak" || kind === "hoenn-birch") ? 0 : kind === "catch" ? 40 : isChampionTask(kind) ? 500 : [...GYM_TASKS, ...HOENN_GYM_TASKS].includes(kind) ? 200 : ["lorelei", "bruno", "agatha", "lance", "hoenn-sidney", "hoenn-phoebe", "hoenn-glacia", "hoenn-drake"].includes(kind) ? 300 : 100;
export const adventureRewardId = (task: AdventureTask) => task.startsWith("hoenn-") ? `safari:hoenn-v1:${task.slice(6)}` : `safari:kanto-v1:${task}`;
export function isActivityReward(value: unknown): value is ActivityReward {
  if (!value || typeof value !== "object") return false;
  const v = value as ActivityReward;
  return v.version === 1 && (v.kind === "catch" || ADVENTURE_TASKS.some(kind => kind === v.kind))
    && Array.isArray(v.partyIds) && v.partyIds.length <= 6 && new Set(v.partyIds).size === v.partyIds.length
    && v.partyIds.every(id => typeof id === "string" && id.length > 0 && id.length <= 160)
    && (v.hallOfFame === undefined || isChampionTask(v.kind) && Array.isArray(v.hallOfFame) && v.hallOfFame.length === v.partyIds.length
      && v.hallOfFame.every((member, i) => member && member.captureId === v.partyIds[i] && isPokemonProfile(member.pokemon)
        && typeof member.shiny === "boolean" && (member.level === null || Number.isSafeInteger(member.level) && member.level >= 1 && member.level <= 100)));
}
