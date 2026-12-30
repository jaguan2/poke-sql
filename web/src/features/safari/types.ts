export type PlayStyle = "hybrid" | "sql" | "assisted";
import type { ParkExpedition } from "./safari-rotation";
import type { BagState } from "./bag-model";
import type { PokemonProfile } from "../../shared/pokemon/profile";
import type { Direction, Position, ZoneId } from "./zones";
import type { QueryResult } from "../../shared/sql/types";
import type { RegionId, RegionLocationId } from "./regions";
import type { FieldObstacleState } from "./obstacles";
import type { AdventureProgress } from "./adventure";
import type { AdventureTask } from "../../shared/pokemon/activity";
import type { TutorialProgress } from "./tutorial";
import type { MapTarget } from "./encounter-catalog";

export type AssignmentId = "field-notes" | "stat-scan" | "type-tracker" | "ability-survey" | "tracking" | "ranger-survey"
  | `adventure-${AdventureTask}` | "adventure-filter" | "adventure-types" | "adventure-abilities";
export type SafariQueryMode = "preview" | "catch";
export type SafariFleeLimit = null | 5 | 8;
export const isSafariFleeLimit = (value: unknown): value is SafariFleeLimit => value === null || value === 5 || value === 8;
export interface SafariCatch { encounterId: string; pokemon: PokemonProfile; attempts: number; caughtAt: string; assisted?: boolean }
export interface SafariEncounter {
  id: string; pokemonId: number; assignmentId: AssignmentId; attempts: number;
  outcome: "active" | "caught" | "fled"; fleeAfter: SafariFleeLimit;
  level?: number; // Absent in saves created before encounter levels.
  shiny?: boolean; // Older encounters default to their normal colors.
  source?: "honey-tree" | "overworld-water";
}
export interface SafariSession {
  version: 3; zoneId: ZoneId; position: Position; direction: Direction;
  steps: number; grassSteps: number; catches: number; encounter: SafariEncounter | null;
  draft: string; lastCatch: SafariCatch | null;
  park?: ParkExpedition;
  playStyle?: PlayStyle;
  target?: MapTarget;
  adventure?: AdventureProgress;
  adventureBackup?: unknown;
  tutorial?: TutorialProgress;
  tutorialBackup?: unknown;
  layoutRevision?: number;
  bag?: BagState; // Additive item effects; older expeditions start without an active effect.
  fieldMode?: "surfing";
  fieldObstacles?: FieldObstacleState;
  fieldObstaclesBackup?: unknown;
  retiredUnova?: unknown; // Original expedition archived when Unova world references are removed.
  exploration?: { enabled: boolean; mapId: string; x: number; y: number; mode: "walking" | "running" | "surfing"; direction: Direction; autoSurf: boolean; generation?: number };
  visited?: ZoneId[]; // Additive save field; older Safari expeditions stay at their original habitat.
  regionPositions?: Partial<Record<RegionId, { zoneId: RegionLocationId; position: Position; direction: Direction; layoutRevision?: number }>>;
}
export type SafariPhase = "roaming" | "rustling" | "entering" | "battle" | "catching" | "caught" | "fled";
export interface SafariCaptureContext { id: string; level: number; shiny: boolean; zoneId: ZoneId; attempts: number; source?: SafariEncounter["source"]; assignmentId?: AssignmentId; assisted?: boolean }
export interface SafariCheckReply { results?: QueryResult[]; passed?: boolean; safariPokemon?: PokemonProfile; safariFeedback?: string; error?: string; caughtAt?: string; assisted?: boolean }
