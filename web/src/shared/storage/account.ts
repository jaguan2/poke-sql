// Hosted HTML carries a server-issued UUID. Standalone keys stay byte-for-byte unchanged.
export const accountId = typeof document === "undefined" ? undefined
  : document.querySelector<HTMLMetaElement>('meta[name="trainer-account"]')?.content;
export const scope = accountId ? "trainer:" + accountId + ":" : "";

export type SavePart = "progress" | "collection" | "workspace";
let changed: ((part: SavePart) => void) | undefined;
export function observeSaves(listener: (part: SavePart) => void) { changed = listener; }
export function savedLocally(part: SavePart = "progress") { changed?.(part); }
