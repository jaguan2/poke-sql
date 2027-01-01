import { validCount } from "../../shared/gift-catalog";
import { MAX_SQL_LENGTH } from "../../shared/sql/types";
import { isPokemonProfile } from "../../shared/pokemon/profile";
import { isEncounterLevel } from "../../shared/pokemon/encounter-level";
import balls from "../../shared/pokemon/ball-themes.json" with { type: "json" };
import type { CaptureReceipt, Collection, DiscoverySource, Wallpaper } from "./types";
import { isActivityReward, adventureRewardId } from "../../shared/pokemon/activity";
import { validIVs } from "../../shared/pokemon/ivs";
import { validTraining } from "./progression";
import { validRegionalSettings } from "../../shared/pokemon/battle-regions";
import { isTrainerVictory, maxVictories } from "../../shared/pokemon/trainer-victory";

export const WALLPAPERS: { id: Wallpaper; name: string }[] = [
  { id: "forest", name: "Forest" }, { id: "coast", name: "Coast" },
  { id: "cave", name: "Cave" }, { id: "city", name: "City" },
];
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const text = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= max;
const positive = (v: unknown): v is number => Number.isSafeInteger(v) && Number(v) > 0;
const date = (v: unknown): v is string => typeof v === "string" && Number.isFinite(Date.parse(v)) && new Date(v).toISOString() === v;
const isDiscoverySource = (v: unknown): v is DiscoverySource => v === "safari" || v === "daily" || v === "random";

export function isCaptureReceipt(v: unknown): v is CaptureReceipt {
  return record(v) && (v.ivs === undefined || validIVs(v.ivs)) && text(v.id, 160) && v.id.length > 0 && isPokemonProfile(v.pokemon)
    && v.pokemon.id <= 1025 && v.pokemon.generationId <= 9
    && (v.source === "legacy" || v.source === "gift" || isDiscoverySource(v.source))
    && Array.isArray(v.sources) && (v.source === "gift" ? v.sources.length === 0 : v.sources.length > 0) && v.sources.length <= 3
    && v.sources.every(isDiscoverySource) && new Set(v.sources).size === v.sources.length
    && (v.source === "legacy" || v.source === "gift" || (v.sources.length === 1 && v.sources[0] === v.source))
    && (v.level === null || isEncounterLevel(v.level))
    && (v.shiny === undefined || typeof v.shiny === "boolean")
    && (v.ball === null || balls.some(ball => ball.id === v.ball))
    && date(v.firstRecordedAt) && (v.caughtAt === null || date(v.caughtAt))
    && (v.source === "legacy" || (v.caughtAt !== null && v.ball !== null && v.level !== null))
    && (v.location === null || text(v.location, 100)) && (v.source === "gift" ? v.attempts === 0 && v.sql === null && v.id.startsWith("gift:") : positive(v.attempts))
    && (v.sql === null || text(v.sql, MAX_SQL_LENGTH))
    && (v.assisted === undefined || typeof v.assisted === "boolean")
    && (v.activity === undefined || isActivityReward(v.activity) && v.source === "safari"
      && (v.activity.kind === "catch" || v.id === adventureRewardId(v.activity.kind)));
}

export function isCollection(v: unknown): v is Collection {
  if (!record(v) || v.schemaVersion !== 2 || !Array.isArray(v.captures) || !Array.isArray(v.boxes) || !v.boxes.length
    || typeof v.migrated !== "boolean" || !Array.isArray(v.legacyRewardIds)
    || !v.legacyRewardIds.every(id => text(id, 160))
    || (v.legacyBackup !== null && (!record(v.legacyBackup) || !Object.values(v.legacyBackup).every(value => value === null || typeof value === "string")))) return false;
  const boxIds = new Set<number>();
  if (v.giftClaims !== undefined && (!Array.isArray(v.giftClaims)
    || !v.giftClaims.every(g => record(g) && text(g.id, 64) && text(g.title, 60) && date(g.at))
    || new Set(v.giftClaims.map(g => g.id)).size !== v.giftClaims.length)) return false;
  if (v.giftItems !== undefined && (!record(v.giftItems) || !validCount(v.giftItems.rare) || !validCount(v.giftItems.small))) return false;
  if (v.trainerVictories !== undefined && (!Array.isArray(v.trainerVictories) || v.trainerVictories.length > maxVictories
    || !v.trainerVictories.every(isTrainerVictory) || new Set(v.trainerVictories.map(win => win.id)).size !== v.trainerVictories.length)) return false;
  for (const [index, box] of v.boxes.entries()) {
    if (!record(box) || box.id !== index + 1 || !positive(box.id) || !text(box.name, 32) || !box.name.trim()
      || !WALLPAPERS.some(wallpaper => wallpaper.id === box.wallpaper)) return false;
    boxIds.add(box.id);
  }
  const ids = new Set<string>();
  const positions = new Set<string>();
  for (const capture of v.captures) {
    if (!record(capture) || !isCaptureReceipt(capture) || !positive(capture.boxId) || !boxIds.has(capture.boxId)
      || !Number.isInteger(capture.slot) || Number(capture.slot) < 0 || Number(capture.slot) >= 30
      || !text(capture.nickname, 24) || typeof capture.favorite !== "boolean" || ids.has(capture.id)
      || capture.battleMoves !== undefined && (!Array.isArray(capture.battleMoves) || !capture.battleMoves.length
        || capture.battleMoves.length > 4 || !capture.battleMoves.every(positive) || new Set(capture.battleMoves).size !== capture.battleMoves.length)
      || capture.training !== undefined && !validTraining(capture.training)) return false;
    const position = `${capture.boxId}:${capture.slot}`;
    if (positions.has(position)) return false;
    ids.add(capture.id); positions.add(position);
  }
  if (!validRegionalSettings(v, ids)) return false;
  if (v.migrationBackup !== undefined && (!record(v.migrationBackup) || v.migrationBackup.schemaVersion !== 1 || !record(v.migrationBackup.metadata))) return false;
  if (v.trainerVictories?.some(win => win.partyIds.some(id => !ids.has(id)))) return false;
  if (!Array.isArray(v.partyIds) || v.partyIds.length > 6 || v.partyIds.some(id => typeof id !== "string" || !ids.has(id))
    || new Set(v.partyIds).size !== v.partyIds.length) return false;
  return positive(v.destinationBoxId) && boxIds.has(v.destinationBoxId) && Array.isArray(v.featuredIds) && v.featuredIds.length <= 6
    && v.featuredIds.every(id => typeof id === "string" && ids.has(id)) && new Set(v.featuredIds).size === v.featuredIds.length;
}
