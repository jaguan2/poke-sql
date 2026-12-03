/** Durable reward details travel with the capture outbox, including its recipients. */
export const ADVENTURE_TASKS = ["oak", "viridian", "forest", "pewter", "clearing", "moon", "cerulean"] as const;
export type AdventureTask = typeof ADVENTURE_TASKS[number];
export interface ActivityReward { version: 1; kind: AdventureTask | "catch"; partyIds: string[] }
export const activityXp = (kind: ActivityReward["kind"]) => kind === "oak" ? 0 : kind === "catch" ? 40 : kind === "pewter" || kind === "cerulean" ? 200 : 100;
export const adventureRewardId = (task: AdventureTask) => `safari:kanto-v1:${task}`;
export function isActivityReward(value: unknown): value is ActivityReward {
  if (!value || typeof value !== "object") return false;
  const v = value as ActivityReward;
  return v.version === 1 && (v.kind === "catch" || ADVENTURE_TASKS.some(kind => kind === v.kind))
    && Array.isArray(v.partyIds) && v.partyIds.length <= 6 && new Set(v.partyIds).size === v.partyIds.length
    && v.partyIds.every(id => typeof id === "string" && id.length > 0 && id.length <= 160);
}
