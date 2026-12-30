import { validIVs, type IVs } from "./pokemon/ivs.ts";
import shiny from "./pokemon/shiny-sprites.json" with { type: "json" };
import { isPokemonProfile, type PokemonProfile } from "./pokemon/profile.ts";

export type Candy = "rare" | "small";
export const candies = { rare: { name: "Rare Candy", xp: 100 }, small: { name: "Exp. Candy S", xp: 800 } };
export interface Delivery {
  id: string;
  title: string;
  message: string;
  starts: string;
  ends: string;
  pokemon: { profile: PokemonProfile; level: number; shiny: boolean; ivs?: IVs } | null;
  items: Record<Candy, number>;
}
export interface Catalog { revision: number; gifts: Delivery[] }
const day = (s: string) => typeof s === "string" && /^\d{4}-\d\d-\d\d$/.test(s)
  && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
const label = (s: string, max: number) => typeof s === "string" && !!s.trim() && s.length <= max;
export const validCount = (n: unknown): n is number => Number.isSafeInteger(n) && Number(n) >= 0;

export function validDelivery(g: Delivery) {
  if (!g || typeof g.id !== "string" || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(g.id)
    || !label(g.title, 60) || !label(g.message, 320)
    || (g.starts !== "" && !day(g.starts)) || (g.ends !== "" && !day(g.ends))
    || (g.starts && g.ends && g.starts >= g.ends)) return false;
  const { pokemon: p, items } = g;
  return validCount(items?.rare) && validCount(items?.small) && items.rare <= 99 && items.small <= 99
    && Object.keys(items).length === 2
    && (p === null ? items.rare + items.small > 0 :
      !!p && isPokemonProfile(p.profile) && p.profile.id <= 1025 && p.profile.generationId <= 9
      && Number.isInteger(p.level) && p.level >= 5 && p.level <= 100
      && (p.ivs === undefined || validIVs(p.ivs))
      && typeof p.shiny === "boolean" && (!p.shiny || shiny.includes(p.profile.id)));
}

export function parseCatalog(payload: string): Catalog {
  const data: Catalog = JSON.parse(payload);
  if (!validCount(data?.revision) || !Array.isArray(data.gifts) || data.gifts.length > 100
    || !data.gifts.every(validDelivery) || new Set(data.gifts.map(g => g.id)).size !== data.gifts.length)
    throw new Error("Invalid gift catalog. Check IDs, dates, quantities and shiny availability.");
  return data;
}

export function activeGift(g: Delivery, today: string) {
  return (!g.starts || today >= g.starts) && (!g.ends || today < g.ends);
}
