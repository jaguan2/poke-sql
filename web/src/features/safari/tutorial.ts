import type { SafariSession } from "./types";

export interface TutorialProgress {
  version: 1;
  step: "welcome" | "movement" | "partner" | "sql" | "complete";
  walkStart: number;
}
export const TUTORIAL_WALK_STEPS = 3;
export function validTutorial(value: unknown, steps: number): value is TutorialProgress {
  if (!value || typeof value !== "object") return false;
  const t = value as TutorialProgress;
  return t.version === 1 && ["welcome", "movement", "partner", "sql", "complete"].includes(t.step)
    && Number.isSafeInteger(t.walkStart) && t.walkStart >= 0 && t.walkStart <= steps;
}
export const tutorialActive = (s: SafariSession) => s.adventure?.active === true && !!s.tutorial && s.tutorial.step !== "complete";
export function startTutorialWalk(s: SafariSession): SafariSession {
  if (!tutorialActive(s) || s.encounter || s.tutorial?.step !== "welcome") return s;
  return { ...s, tutorial: { version: 1, step: "movement", walkStart: s.steps } };
}
export function skipTutorial(s: SafariSession): SafariSession {
  if (!tutorialActive(s)) return s;
  return { ...s, tutorial: { ...s.tutorial!, step: "complete" } };
}
export function advanceTutorialWalk(s: SafariSession): SafariSession {
  if (!tutorialActive(s) || s.tutorial?.step !== "movement" || s.steps - s.tutorial.walkStart < TUTORIAL_WALK_STEPS) return s;
  return { ...s, tutorial: { ...s.tutorial, step: s.adventure?.completed.includes("oak") ? "complete" : "partner" } };
}
export function finishTutorial(s: SafariSession): SafariSession {
  return s.tutorial && s.tutorial.step !== "complete" && s.adventure?.completed.includes("oak")
    ? { ...s, tutorial: { ...s.tutorial, step: "complete" } } : s;
}
