import { scope } from "../shared/storage/account";
import { readLocal } from "../shared/storage/local";
import { isMysteryRound, mysterySolved, recordMysteryGuess } from "../features/mystery/model";
import type { MysteryRound } from "../features/mystery/model";
import { DAILY_SCHEDULE_VERSION, isDailyMysteryRound } from "../features/mystery/daily";
import type { SafariCatch } from "../features/safari/types";
import { isSafariCatch } from "../features/safari/catch";
import { loadEncounters } from "../features/pokedex/persistence";
import { recordCollectionEncounters, recordSolvedEncounter, recordSafariEncounter } from "../features/pokedex/encounters";
import type { PokemonEncounter } from "../features/pokedex/encounters";
import type { CapturedPokemon, Collection, LegacyImport } from "../features/pc/types";

export const randomRewardId = (round: MysteryRound) => `random:${round.id ?? `legacy-${round.targetId}`}`;
export const dailyRewardId = (date: string, version = DAILY_SCHEDULE_VERSION) => `daily:${version}:${date}`;
export function restoreRandomRound(): MysteryRound | null {
  const round = readLocal("mystery-round", null, isMysteryRound);
  return round && !round.id ? { ...round, id: `legacy-${round.targetId}` } : round;
}

export function readLegacyCollection(): LegacyImport {
  const backup: Record<string, string | null> = {};
  try {
    for (const key of ["encounters", "safari", "mystery-round", "daily-mystery-round"])
      backup[key] = localStorage.getItem(scope + `pokesql:${key}`);
  } catch { return { discoveries: [], consumedIds: [], backup: null }; }
  const daily = readLocal("daily-mystery-round", null, isDailyMysteryRound);
  const random = readLocal("mystery-round", null, isMysteryRound);
  const lastCatch = legacySafariCatch(backup.safari);
  const entries = recordSafariEncounter(recordSolvedEncounter(recordSolvedEncounter(loadEncounters().entries, daily, "daily"), random, "random"), lastCatch);
  const consumedIds: string[] = [];
  if (daily && mysterySolved(daily)) consumedIds.push(dailyRewardId(daily.date, daily.scheduleVersion));
  if (random && mysterySolved(random)) consumedIds.push(randomRewardId(random));
  if (lastCatch) consumedIds.push(`safari:${lastCatch.encounterId}`);
  return { backup, consumedIds, discoveries: entries.map(entry => ({
    id: `legacy:${entry.pokemon.id}`, pokemon: entry.pokemon, source: "legacy", sources: [...entry.sources],
    firstRecordedAt: entry.firstFoundAt, caughtAt: null, level: null, ball: null, location: null,
    attempts: entry.bestGuessCount, sql: null,
  })) };
}

/** A legacy receipt can survive damaged map coordinates. Read its own fields
 * without starting an expedition or loading every regional map in the IDE. */
function legacySafariCatch(raw: string | null | undefined): SafariCatch | null {
  try {
    const session: unknown = JSON.parse(raw ?? "null");
    if (!session || typeof session !== "object" || !("version" in session) || typeof session.version !== "number" || ![1, 2, 3].includes(session.version) || !("lastCatch" in session)) return null;
    const caught = session.lastCatch;
    if (!isSafariCatch(caught)) return null;
    const encounter = "encounter" in session ? session.encounter : null;
    if (encounter && typeof encounter === "object" && "id" in encounter && encounter.id === caught.encounterId && "outcome" in encounter && encounter.outcome === "fled") return null;
    return caught;
  } catch { return null; }
}

export function collectionDiscoveries(collection: Collection | null): PokemonEncounter[] {
  return recordCollectionEncounters([], collection?.captures.filter(c => c.source !== "gift").flatMap(capture => [
    { pokemon: capture.pokemon, firstFoundAt: capture.firstRecordedAt },
    ...(capture.training?.evolutions.map(e => ({ pokemon: e.pokemon, firstFoundAt: e.evolvedAt ?? capture.firstRecordedAt })) ?? []),
  ].map(entry => ({ ...entry, bestGuessCount: capture.attempts, sources: [...capture.sources] }))) ?? []);
}

// A committed capture can restore an interrupted game-save update without SQL replay.
export function restoreSolvedRound<T extends MysteryRound>(round: T, capture: CapturedPokemon | undefined): T {
  if (!capture || capture.pokemon.id !== round.targetId || mysterySolved(round)) return round;
  const solved = recordMysteryGuess(round, capture.sql ?? "", { pokemon: capture.pokemon, matched: true,
    type1: "correct", type2: "correct", generation: "correct", height: "correct", weight: "correct" });
  return { ...round, ...solved, guessCount: capture.attempts };
}


/** Only committed daily rewards and known completed legacy rounds grant credit. */
export function completedDailyDates(collection: Collection): string[] {
  const ids = [...collection.legacyRewardIds, ...collection.captures.filter(capture => capture.source === "daily").map(capture => capture.id)];
  return ids.flatMap(id => {
    const date = /^daily:[1-9]\d*:(\d{4}-\d{2}-\d{2})$/.exec(id)?.[1];
    return date ? [date] : [];
  });
}
