import type { BattleRegion, RegionalSettings } from "../../shared/pokemon/battle-regions";
import type { PokemonProfile } from "../../shared/pokemon/profile";
import type { ActivityReward } from "../../shared/pokemon/activity";
import type { TrainerVictory } from "../../shared/pokemon/trainer-victory";

import type { Candy, Delivery } from "../../shared/gift-catalog";

export type DiscoverySource = "safari" | "daily" | "random";
export type Wallpaper = "forest" | "coast" | "cave" | "city";
export interface PCBox { id: number; name: string; wallpaper: Wallpaper }
export interface CaptureReceipt {
  ivs?: import("../../shared/pokemon/ivs").IVs;
  id: string;
  pokemon: PokemonProfile;
  source: DiscoverySource | "legacy" | "gift";
  sources: DiscoverySource[];
  level: number | null;
  shiny?: boolean;
  ball: string | null;
  caughtAt: string | null;
  firstRecordedAt: string;
  location: string | null;
  attempts: number;
  sql: string | null;
  assisted?: boolean;
  activity?: ActivityReward;
}
export interface CapturedPokemon extends CaptureReceipt {
  battleMoves?: number[];
  boxId: number; slot: number; nickname: string; favorite: boolean;
  training?: { version: 1; xp: number; pokemon: PokemonProfile; evolutions: { pokemon: PokemonProfile; level: number; evolvedAt?: string }[] };
}
export interface Collection extends RegionalSettings {
  schemaVersion: 2;
  captures: CapturedPokemon[];
  boxes: PCBox[];
  destinationBoxId: number;
  featuredIds: string[];
  partyIds: string[]; // Ordered instance IDs; first is the leader, separate from the profile.
  giftClaims?: { id: string; title: string; at: string }[];
  giftItems?: Record<Candy, number>;
  trainerVictories?: TrainerVictory[];
  migrationBackup?: { schemaVersion: 1; metadata: Record<string, unknown> };
  migrated: boolean;
  legacyRewardIds: string[];
  legacyBackup: Record<string, string | null> | null;
}
export interface LegacyImport {
  discoveries: CaptureReceipt[];
  consumedIds: string[];
  backup: Record<string, string | null> | null;
}
export type CollectionCommand =
  | { type: "save-party"; region: BattleRegion }
  | { type: "load-party"; region: BattleRegion }
  | { type: "level-sync"; region: BattleRegion; enabled: boolean }
  | { type: "claim-gift"; gift: Delivery; recipientId?: string }
  | { type: "use-candy"; item: Candy; id: string }
  | { type: "trainer-victory"; victory: TrainerVictory }
  | { type: "battle-moves"; id: string; moves: number[] | null }
  | { type: "evolve"; id: string; at: string }
  | { type: "party-add"; id: string }
  | { type: "party-remove"; id: string }
  | { type: "party-leader"; id: string }
  | { type: "party-reorder"; id: string; direction: "earlier" | "later" }
  | { type: "party-place"; id: string; targetId: string }
  | { type: "deposit"; receipts: CaptureReceipt[] }
  | { type: "add-box" }
  | { type: "rename-box"; boxId: number; name: string }
  | { type: "wallpaper"; boxId: number; wallpaper: Wallpaper }
  | { type: "destination"; boxId: number }
  | { type: "move"; id: string; boxId: number; slot: number }
  | { type: "nickname"; id: string; name: string }
  | { type: "favorite"; id: string; favorite: boolean }
  | { type: "featured"; ids: string[] };
