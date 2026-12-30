import { scope, savedLocally } from "./account";
export function readLocal<T>(key: string, fallback: T, validate: (value: unknown) => value is T): T {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(scope + `pokesql:${key}`) ?? "null");
    return validate(value) ? value : fallback;
  } catch { return fallback; }
}

export function writeLocal(key: string, value: unknown): boolean {
  try {
    const name = scope + `pokesql:${key}`;
    const encoded = JSON.stringify(value);
    if (scope && localStorage.getItem(name) === encoded) return true;
    localStorage.setItem(name, encoded);
    if (key !== "gift-feed-v1") savedLocally();
    return true;
  }
  catch { return false; }
}

const isString = (v: unknown): v is string => typeof v === "string";
export const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every(isString);
