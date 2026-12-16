import { isPokemonProfile } from "../../shared/pokemon/profile";
import type { SafariCatch } from "./types";

/** Receipt validation is independent of the map containing the expedition. */
export function isSafariCatch(value: unknown): value is SafariCatch {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const caught = value as Record<string, unknown>;
  return typeof caught.encounterId === 'string' && !!caught.encounterId && isPokemonProfile(caught.pokemon)
    && typeof caught.attempts === 'number' && Number.isSafeInteger(caught.attempts) && caught.attempts >= 1
    && typeof caught.caughtAt === 'string' && Number.isFinite(Date.parse(caught.caughtAt))
    && new Date(caught.caughtAt).toISOString() === caught.caughtAt;
}
