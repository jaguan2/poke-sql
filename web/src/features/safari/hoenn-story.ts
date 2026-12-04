import data from "./hoenn-story.json" with { type: "json" };
import type { AdventureTask, HoennTask } from "../../shared/pokemon/activity";
import type { StoryTask } from "./kanto-story";
export const HOENN_STORY: Record<HoennTask, StoryTask> = data;
export const isHoennTask = (task: AdventureTask): task is HoennTask => Object.prototype.hasOwnProperty.call(HOENN_STORY, task);
export function mapHoennStory<T>(read: (task: StoryTask) => T): Record<HoennTask, T> {
  return Object.fromEntries(Object.entries(HOENN_STORY).map(([id, task]) => [id, read(task)])) as Record<HoennTask, T>;
}
export const HOENN_STARTERS = [{ id: 252, name: "Treecko", type: "Grass" }, { id: 255, name: "Torchic", type: "Fire" }, { id: 258, name: "Mudkip", type: "Water" }] as const;
