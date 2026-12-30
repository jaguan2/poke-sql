import { isStoryStage, localTeams, storyTeams, type LocalStage, type StoryStage } from "./kanto-battles";

export type TrainerStage = "rival" | "brock" | StoryStage | LocalStage | `wild:${number}`;
export const maxVictories = 2 + Object.keys(storyTeams).length + localTeams.size + 1025;
export function isTrainerStage(stage: unknown): stage is TrainerStage {
  return typeof stage === "string" && (stage === "rival" || stage === "brock" || isStoryStage(stage)
    || localTeams.has(stage as LocalStage) || /^wild:[1-9]\d{0,3}$/.test(stage) && Number(stage.slice(5)) <= 1025);
}
export const trainerVictoryId = (stage: TrainerStage) => `kanto-opening-v1:${stage}`;
// The opening training bonus brings a starter to its first elemental attack
// through the guided route, without requiring unrelated catch grinding.
export const trainerVictoryXp = (stage: TrainerStage) => stage === "rival" ? 300 : stage.startsWith("wild:") ? 50 : stage.startsWith("local:") ? 40 : stage === "brock" ? 200 : 100;
export interface TrainerVictory {
  id: string;
  battleId: string;
  stage: TrainerStage;
  partyIds: string[];
  wonAt: string;
}
export function isTrainerVictory(value: unknown): value is TrainerVictory {
  if (!value || typeof value !== "object")
    return false;
  const v = value as TrainerVictory;
  return isTrainerStage(v.stage) && v.id === trainerVictoryId(v.stage)
    && typeof v.battleId === "string" && v.battleId.length > 0 && v.battleId.length <= 100
    && Array.isArray(v.partyIds) && v.partyIds.length > 0 && v.partyIds.length <= 6
    && v.partyIds.every(id => typeof id === "string" && id.length > 0 && id.length <= 160) && new Set(v.partyIds).size === v.partyIds.length
    && typeof v.wonAt === "string" && Number.isFinite(Date.parse(v.wonAt)) && new Date(v.wonAt).toISOString() === v.wonAt;
}
