/** Durable reward details travel with the capture outbox, including its recipients. */
import { isPokemonProfile, type PokemonProfile } from "./profile";
export const KANTO_TASKS = ["oak", "viridian", "forest", "pewter", "clearing", "moon", "cerulean", "bill", "captain", "surge", "rock-tunnel", "celadon", "hideout", "tower", "fuchsia", "safari", "silph", "saffron", "mansion", "cinnabar", "earth", "victory", "lorelei", "bruno", "agatha", "lance", "champion", "articuno", "zapdos", "moltres", "mewtwo"] as const;
export const HOENN_TASKS = ["hoenn-birch", "hoenn-rival", "hoenn-petalburg", "hoenn-woods", "hoenn-roxanne", "hoenn-devon", "hoenn-steven", "hoenn-brawly", "hoenn-slateport", "hoenn-wattson", "hoenn-meteor", "hoenn-chimney", "hoenn-flannery", "hoenn-norman", "hoenn-weather", "hoenn-scope", "hoenn-winona", "hoenn-pyre", "hoenn-magma", "hoenn-aqua", "hoenn-tate", "hoenn-space", "hoenn-seafloor", "hoenn-origin", "hoenn-sky", "hoenn-juan", "hoenn-victory", "hoenn-sidney", "hoenn-phoebe", "hoenn-glacia", "hoenn-drake", "hoenn-champion", "hoenn-rayquaza", "hoenn-groudon", "hoenn-kyogre", "hoenn-regirock", "hoenn-regice", "hoenn-registeel", "hoenn-latias", "hoenn-latios", "hoenn-frontier"] as const;
export const JOHTO_TASKS = ["johto-elm", "johto-mr-pokemon", "johto-sprout", "johto-falkner", "johto-kurt", "johto-bugsy", "johto-ilex", "johto-whitney", "johto-sudowoodo", "johto-burned", "johto-morty", "johto-lighthouse", "johto-chuck", "johto-medicine", "johto-jasmine", "johto-rage", "johto-rocket", "johto-pryce", "johto-director", "johto-radio", "johto-ice", "johto-clair", "johto-dragon", "johto-falls", "johto-victory", "johto-will", "johto-koga", "johto-bruno", "johto-karen", "johto-champion", "johto-unown", "johto-tyrogue", "johto-raikou", "johto-entei", "johto-suicune", "johto-lugia", "johto-ho-oh", "johto-red"] as const;
export type JohtoTask = typeof JOHTO_TASKS[number];
export type KantoTask = typeof KANTO_TASKS[number];
export type HoennTask = typeof HOENN_TASKS[number];
export const ADVENTURE_TASKS = [...KANTO_TASKS, ...HOENN_TASKS, ...JOHTO_TASKS] as const;
export type AdventureTask = typeof ADVENTURE_TASKS[number];
export const GYM_TASKS: readonly AdventureTask[] = ["pewter", "cerulean", "surge", "celadon", "fuchsia", "saffron", "cinnabar", "earth"];
export const OPTIONAL_ADVENTURE_TASKS: readonly AdventureTask[] = ["clearing", "articuno", "zapdos", "moltres", "mewtwo"];
export const HOENN_GYM_TASKS: readonly AdventureTask[] = ["hoenn-roxanne", "hoenn-brawly", "hoenn-wattson", "hoenn-flannery", "hoenn-norman", "hoenn-winona", "hoenn-tate", "hoenn-juan"];
export const HOENN_OPTIONAL_TASKS: readonly AdventureTask[] = ["hoenn-rayquaza", "hoenn-groudon", "hoenn-kyogre", "hoenn-regirock", "hoenn-regice", "hoenn-registeel", "hoenn-latias", "hoenn-latios", "hoenn-frontier"];
export const JOHTO_GYM_TASKS: readonly AdventureTask[] = ["johto-falkner", "johto-bugsy", "johto-whitney", "johto-morty", "johto-chuck", "johto-jasmine", "johto-pryce", "johto-dragon"];
export const JOHTO_OPTIONAL_TASKS: readonly AdventureTask[] = ["johto-unown", "johto-tyrogue", "johto-raikou", "johto-entei", "johto-suicune", "johto-lugia", "johto-ho-oh", "johto-red"];
export const ALL_OPTIONAL_TASKS = [...OPTIONAL_ADVENTURE_TASKS, ...HOENN_OPTIONAL_TASKS, ...JOHTO_OPTIONAL_TASKS];
export const isChampionTask = (kind: ActivityReward["kind"]) => kind === "champion" || kind === "hoenn-champion" || kind === "johto-champion";
export interface HallOfFameMember { captureId: string; pokemon: PokemonProfile; level: number | null; shiny: boolean }
export interface ActivityReward { version: 1; kind: AdventureTask | "catch"; partyIds: string[]; hallOfFame?: HallOfFameMember[] }
export const activityXp = (kind: ActivityReward["kind"]) => (kind === "oak" || kind === "hoenn-birch" || kind === "johto-elm") ? 0 : kind === "catch" ? 40 : isChampionTask(kind) ? 500 : [...GYM_TASKS, ...HOENN_GYM_TASKS, ...JOHTO_GYM_TASKS].includes(kind) ? 200 : ["lorelei", "bruno", "agatha", "lance", "hoenn-sidney", "hoenn-phoebe", "hoenn-glacia", "hoenn-drake", "johto-will", "johto-koga", "johto-bruno", "johto-karen"].includes(kind) ? 300 : 100;
export const adventureRewardId = (task: AdventureTask) => task.startsWith("johto-") ? `safari:johto-v1:${task.slice(6)}` : task.startsWith("hoenn-") ? `safari:hoenn-v1:${task.slice(6)}` : `safari:kanto-v1:${task}`;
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
