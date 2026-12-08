import data from "./johto-story.json" with { type: "json" };
import type { AdventureTask, JohtoTask } from "../../shared/pokemon/activity";
import type { StoryTask } from "./kanto-story";
export const JOHTO_STORY: Record<JohtoTask, StoryTask> = data;
export const isJohtoTask = (task: AdventureTask): task is JohtoTask => Object.prototype.hasOwnProperty.call(JOHTO_STORY, task);
export function mapJohtoStory<T>(read: (task: StoryTask) => T): Record<JohtoTask, T> {
  return Object.fromEntries(Object.entries(JOHTO_STORY).map(([id, task]) => [id, read(task)])) as Record<JohtoTask, T>;
}
export const JOHTO_STARTERS = [{ id: 152, name: "Chikorita", type: "Grass" }, { id: 155, name: "Cyndaquil", type: "Fire" }, { id: 158, name: "Totodile", type: "Water" }] as const;
