import { localStages, type LocalStage } from "../../shared/pokemon/trainer-rosters";
import metadata from "./route-trainers.json" with { type: "json" };
import sinnohTrainers from "./sinnoh-trainers.json" with { type: "json" };
import { DIRECTION_STEP } from "./regions";
import type { Direction, Position, SafariZoneDefinition } from "./zones";
import type { SafariSession } from "./types";
import { adventureObjective, inAdventure } from "./adventure";

export interface FieldSign extends Position { elevation: number; facing?: Direction; tip: boolean }
export interface FieldTrainer extends Position { kind: string; facing: string }
const trainers: Readonly<Record<string, readonly FieldTrainer[]>> = { ...metadata.locations, ...sinnohTrainers };
export const trainersIn = (id: string): readonly FieldTrainer[] => trainers[id] ?? [];
export const INTERACTION_KEYS = new Set(["e", " "]);
export const FIELD_MENUS = "dialog:modal,.region-map[open],.safari-park-lodge[open],.safari-park-all-sightings[open],.safari-area-picker[open],.safari-events[open],[data-gameplay-overlay=true]";
export const isFieldControl = (target: EventTarget | null) => target instanceof Element && !!target.closest("button,a[href],summary,input,textarea,select,[contenteditable]:not([contenteditable=false]),[role=textbox],[role=button],[role=combobox],[role=slider],audio,video");

export function facingTile(position: Position, direction: Direction): Position {
  const delta = DIRECTION_STEP[direction];
  return { x: Math.floor(position.x + .5) + delta.x, y: Math.floor(position.y + .5) + delta.y };
}

/** Only actual sign events become readable; hidden items and script triggers do not. */
export function parseFieldSigns(value: unknown, width: number, height: number): FieldSign[] {
  if (!Array.isArray(value)) return [];
  const directions: Readonly<Record<string, Direction>> = { UP: "up", DOWN: "down", LEFT: "left", RIGHT: "right" };
  return value.flatMap(event => {
    if (!event || event.type !== "sign" || !Number.isInteger(event.x) || !Number.isInteger(event.y)
      || event.x < 0 || event.y < 0 || event.x >= width || event.y >= height) return [];
    const suffix = String(event.player_facing_dir).replace("BG_EVENT_PLAYER_FACING_", "");
    // Complex script-only facing conditions are not supported interaction targets.
    if (suffix !== "ANY" && !directions[suffix]) return [];
    return [{ x: event.x, y: event.y, elevation: Number.isInteger(event.elevation) ? event.elevation : 0,
      facing: directions[suffix], tip: /TrainerTips/i.test(String(event.script)) }];
  });
}

export interface FieldMessage { trainer?: LocalStage; title: string; text: string }
export function fieldMessage(zone: SafariZoneDefinition, position: Position, direction: Direction,
  signs: readonly FieldSign[], smooth: boolean, elevation?: number, session?: SafariSession): FieldMessage | undefined {
  const tile = facingTile(position, direction);
  const sign = signs.find(sign => sign.x === tile.x && sign.y === tile.y && (!sign.facing || sign.facing === direction)
    && (!elevation || !sign.elevation || sign.elevation === elevation));
  if (sign) return sign.tip ? { title: "Trainer Tips", text: smooth
    ? "Approach a visible Pokémon and interact to begin a SQL catch task. You can use Surf at an accessible shoreline without a Pokémon in your party."
    : "Explore the grass to find Pokémon. Complete their SQL catch tasks to add them to your collection." }
    : { title: `${zone.name} sign`, text: zone.description };
  const npc = trainersIn(zone.id).find(npc => npc.x === tile.x && npc.y === tile.y);
  if (npc && session && inAdventure(session)) return { title: "Local Trainer", text: adventureObjective(session), trainer: localStages(zone.id)[trainersIn(zone.id).indexOf(npc)] };
  if (npc) return { title: ({ youngster: "Youngster", lass: "Lass", bug_catcher: "Bug Catcher", hiker: "Hiker" } as Record<string, string>)[npc.kind] ?? "Trainer",
    text: smooth ? "Approach a visible Pokémon, then interact to try catching it. You can retry its SQL task as often as you need."
      : "Pokémon hide in the grass and caves. Solve their SQL tasks to catch them. The Region map can help you find your next destination." };
  return undefined;
}
