import data from "./kanto-story.json" with { type: "json" };
import type { AdventureTask, KantoTask } from "../../shared/pokemon/activity";

type StoryTaskId = Exclude<KantoTask, "oak" | "viridian" | "forest" | "pewter" | "clearing" | "moon" | "cerulean">;
export interface StoryTask {
  location: string; pokemon: { id: number; name: string }; requires: readonly string[];
  title: string; label: string; talk: string; action: string; dialogue: string;
  objective: string; reward: string; topic: string; lesson: string; sql: string;
  prompt: string; hint: string; level: number; optional: boolean;
}
export const KANTO_STORY: Record<StoryTaskId, StoryTask> = data;
export const isStoryTask = (task: AdventureTask): task is StoryTaskId => Object.prototype.hasOwnProperty.call(KANTO_STORY, task);
export function mapStory<T>(read: (task: StoryTask) => T): Record<StoryTaskId, T> {
  return Object.fromEntries(Object.entries(KANTO_STORY).map(([id, task]) => [id, read(task)])) as Record<StoryTaskId, T>;
}
