import { isStoryStage } from "../shared/pokemon/trainer-rosters";
import type { Collection, CaptureReceipt } from "../features/pc/types";
import { addTrainingXp, currentLevel, currentPokemon } from "../features/pc/progression";
import { adventureTaskFor, isAdventureAssignment, type AdventureProgress } from "../features/safari/adventure";
import type { SafariCaptureContext } from "../features/safari/types";
import { zoneById } from "../features/safari/zones";
import { ADVENTURE_TASKS, activityXp, adventureRewardId, isChampionTask } from "../shared/pokemon/activity";
import type { PokemonProfile } from "../shared/pokemon/profile";

/** Freeze recipients and champion details in the durable receipt before saving.
 * Retrying this receipt must not derive a different party or replay SQL. */
export function safariCaptureReceipt(pokemon: PokemonProfile, context: SafariCaptureContext, ball: string, sql: string, at: string, collection: Collection | null): CaptureReceipt {
  const area = zoneById(context.zoneId).name;
  const receipt: CaptureReceipt = { id: `safari:${context.id}`, pokemon, source: "safari", sources: ["safari"],
    level: context.level, shiny: context.shiny, ball, caughtAt: at, firstRecordedAt: at,
    assisted: context.assisted === true, location: context.source === "honey-tree" ? `${area} · Honey Tree` : area,
    attempts: context.attempts + 1, sql };
  if (!context.assignmentId || !isAdventureAssignment(context.assignmentId)) return receipt;
  const kind = adventureTaskFor(context.assignmentId) ?? "catch";
  const partyIds = [...(collection?.partyIds ?? [])];
  receipt.activity = { version: 1, kind, partyIds };
  if (isChampionTask(kind)) {
    const captures = new Map(collection?.captures.map(capture => [capture.id, capture]));
    receipt.activity.hallOfFame = partyIds.flatMap(captureId => {
      const capture = captures.get(captureId);
      return capture ? [{ captureId, pokemon: currentPokemon(capture), level: currentLevel(addTrainingXp(capture, activityXp(kind))), shiny: capture.shiny === true }] : [];
    });
  }
  return receipt;
}

/** Committed receipts, including legacy Brock rewards, own chapter progress. */
export function collectionAdventureProgress(collection: Collection): Pick<AdventureProgress, "completed" | "starterId" | "hoennStarterId" | "johtoStarterId" | "rivalWon" | "battlesWon"> {
  const captures = new Map(collection.captures.map(capture => [capture.id, capture]));
  const victories = new Set(collection.trainerVictories?.map(win => win.stage));
  const completed = ADVENTURE_TASKS.filter(task => captures.get(adventureRewardId(task))?.activity?.kind === task || task === "pewter" && victories.has("brock"));
  const starter = captures.get(adventureRewardId("oak"));
  const hoennStarter = captures.get(adventureRewardId("hoenn-birch"));
  const johtoStarter = captures.get(adventureRewardId("johto-elm"));
  return { completed, rivalWon: victories.has("rival"), battlesWon: [...victories].filter(isStoryStage),
    ...(starter ? { starterId: starter.pokemon.id } : {}),
    ...(hoennStarter ? { hoennStarterId: hoennStarter.pokemon.id } : {}),
    ...(johtoStarter ? { johtoStarterId: johtoStarter.pokemon.id } : {}) };
}
