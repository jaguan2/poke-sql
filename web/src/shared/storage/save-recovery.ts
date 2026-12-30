import { scope, savedLocally } from "./account";
export type SaveProblem = { status: "invalid" | "unsupported"; raw: string } | { status: "unavailable"; raw: null };
export type SaveLoad<T> = { status: "missing" } | { status: "loaded"; value: T } | SaveProblem;

/** Loading never writes. Unsupported data must survive both reload and downgrade. */
export function readSave<T>(key: string, restore: (value: unknown) => T | null, version?: number): SaveLoad<T> {
  let raw: string | null;
  try { raw = localStorage.getItem(scope + `pokesql:${key}`); }
  catch { return { status: "unavailable", raw: null }; }
  if (raw === null) return { status: "missing" };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (version !== undefined && parsed && typeof parsed === "object" && "version" in parsed
      && typeof parsed.version === "number" && parsed.version > version) return { status: "unsupported", raw };
    const value = restore(parsed);
    return value === null ? { status: "invalid", raw } : { status: "loaded", value };
  } catch { return { status: "invalid", raw }; }
}

/** Explicit replacement only: retain exact bytes before changing the live key. */
export function replaceSave(key: string, problem: SaveProblem, value: unknown): boolean {
  if (problem.status === "unavailable") return false;
  try {
    if (localStorage.getItem(scope + `pokesql:${key}`) !== problem.raw) return false;
    const backup = scope + `pokesql:recovery:${key}:${crypto.randomUUID()}`;
    localStorage.setItem(backup, problem.raw);
    if (localStorage.getItem(backup) !== problem.raw) return false;
    localStorage.setItem(scope + `pokesql:${key}`, JSON.stringify(value));
    savedLocally();
    return true;
  } catch { return false; }
}
