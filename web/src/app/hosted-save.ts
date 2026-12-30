import { accountId, scope, observeSaves, type SavePart } from "../shared/storage/account";
import { loadSnapshot, saveSnapshot } from "../shared/storage/snapshots";
import { readCollectionSave, restoreCollectionSave } from "../features/pc/persistence";
import { isCollection } from "../features/pc/validation";
import type { Collection } from "../features/pc/types";

interface Save {
  progress: Record<string, string>;
  collection: Collection | null;
  workspace: string | null;
}
interface Remote extends Save { format: number; revision: number; updated_at: string }
const stampKey = scope + "synced";
const prefix = scope + "pokesql:";
const headers = { "X-Trainer": accountId ?? "" };

function progress() {
  const values: Record<string, string> = {};
  for (const key of Object.keys(localStorage).sort()) {
    if (key.startsWith(prefix) && key !== prefix + "gift-feed-v1")
      values[key.slice(scope.length)] = localStorage.getItem(key)!;
  }
  return values;
}

async function database() {
  const bytes = await loadSnapshot();
  if (!bytes) return null;
  let binary = "";
  for (let i = 0; i < bytes.length; i += 16384)
    binary += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return btoa(binary);
}

async function localSave(): Promise<Save> {
  const [collection, workspace] = await Promise.all([readCollectionSave(), database()]);
  return { progress: progress(), collection, workspace };
}

// Store only a fingerprint of the last acknowledged components. On interrupted
// navigation even writes that never reached the upload queue remain detectable.
async function fingerprint(value: unknown) {
  const data = new TextEncoder().encode(JSON.stringify(value));
  return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256", data))));
}

async function hashes(save: Save) {
  return {
    progress: await fingerprint(save.progress),
    collection: await fingerprint(save.collection),
    workspace: await fingerprint(save.workspace),
  };
}

class Conflict extends Error {}
async function request(body?: object) {
  const response = await fetch("/api/save", {
    cache: "no-store", signal: AbortSignal.timeout(30000),
    ...(body ? { method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify(body) }
      : { headers }),
  });
  if (response.status === 409) throw new Conflict("Another device saved changes.");
  if (response.status === 401) throw Error("Sign in again to sync.");
  if (response.status === 400 || response.status === 413) throw Error("Unsupported or oversized save.");
  if (!response.ok) throw Error("Server unavailable.");
  return response.json();
}

async function restore(remote: Remote) {
  if (!remote.progress || !Object.entries(remote.progress).every(([key, value]) =>
    key.startsWith("pokesql:") && typeof value === "string") ||
    remote.collection !== null && !isCollection(remote.collection)) throw Error("Invalid server save.");
  const bytes = remote.workspace === null ? null : Uint8Array.from(atob(remote.workspace), char => char.charCodeAt(0));
  // If the browser closes halfway through, finish restoring before mounting React.
  localStorage.setItem(stampKey, "restoring");
  await restoreCollectionSave(remote.collection);
  await saveSnapshot(bytes);
  for (const key of Object.keys(progress())) {
    if (!(key in remote.progress)) localStorage.removeItem(scope + key);
  }
  for (const [key, value] of Object.entries(remote.progress)) localStorage.setItem(scope + key, value);
}

function sameSave(a: Save, b: Save) {
  return a.workspace === b.workspace && JSON.stringify(a.collection) === JSON.stringify(b.collection)
    && JSON.stringify(a.progress) === JSON.stringify(b.progress);
}

export interface Choice {
  legacy: boolean;
  updated: string;
  local: Save;
  remote: Remote;
}
export type SaveStatus = { text: string; state: "saving" | "saved" | "failed" | "conflict" };
let status: SaveStatus = { text: "Connecting…", state: "saving" };
const listeners = new Set<() => void>();
export const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export const saveStatus = () => status;
function report(state: SaveStatus["state"], text: string) {
  status = { state, text };
  listeners.forEach(fn => fn());
}

let revision = 0;
let leaving = false;
export function leaveHosted(destination?: string) {
  leaving = true;
  if (destination) location.assign(destination);
  else location.reload();
}
export function checkRevision(latest: number) {
  if (synced && latest > revision && !running && !dirty.size)
    report("conflict", "Newer server save · Reload");
}
let synced: Awaited<ReturnType<typeof hashes>>;
const dirty = new Set<SavePart>();
let running: Promise<boolean> | undefined;
let timer = 0;
function schedule(delay: number) {
  if (!timer) timer = window.setTimeout(() => { void flush(); }, delay);
}
function changed(part: SavePart) {
  dirty.add(part);
  if (status.state === "conflict") {
    report("conflict", "Save conflict · Review");
    return;
  }
  report("saving", "Saving…");
  schedule(850);
}

async function upload() {
  while (dirty.size) {
    const parts = new Set(dirty);
    dirty.clear();
    report("saving", "Saving…");
    try {
      const collection = parts.has("collection") ? await readCollectionSave() : null;
      const workspace = parts.has("workspace") ? await database() : null;
      // If a PC transaction completed during the reads, include it before
      // publishing progress that may already have acknowledged the capture.
      if (dirty.has("collection") || dirty.has("workspace")) {
        parts.forEach(part => dirty.add(part));
        continue;
      }
      const fields = progress();
      const next = { ...synced, progress: await fingerprint(fields) };
      if (collection) next.collection = await fingerprint(collection);
      if (workspace) next.workspace = await fingerprint(workspace);
      if (revision === 0 || Object.keys(next).some(key => next[key as SavePart] !== synced[key as SavePart])) {
        const result = await request({
          format: 1, revision, progress: fields,
          collection: collection && next.collection !== synced.collection ? collection : undefined,
          workspace: workspace && next.workspace !== synced.workspace ? workspace : undefined,
        });
        if (result.revision !== revision + 1) throw Error("Save not acknowledged.");
        revision = result.revision;
        synced = next;
      }
      localStorage.setItem(stampKey, JSON.stringify({ revision, ...synced }));
    } catch (error) {
      parts.forEach(part => dirty.add(part));
      if (error instanceof Conflict) report("conflict", "Save conflict · Review");
      else {
        report("failed", error instanceof Error && error.name === "Error" ? error.message + " Retry" : "Saved locally · Retry sync");
        schedule(15000);
      }
      return false;
    }
  }
  report("saved", "Saved to server");
  return true;
}

export function flush(): Promise<boolean> {
  clearTimeout(timer);
  timer = 0;
  if (status.state === "conflict") return Promise.resolve(false);
  if (!running) running = upload().finally(() => { running = undefined; });
  return running;
}

export async function startSync(choose: (data: Choice) => Promise<"local" | "server">) {
  const remote: Remote = await request();
  if (remote.format !== 1 || !Number.isSafeInteger(remote.revision)) throw Error("Unsupported save version.");
  revision = remote.revision;
  const raw = localStorage.getItem(stampKey);
  if (raw === "restoring") {
    if (!revision) throw Error("Server save missing. Recovery paused.");
    await restore(remote);
  }
  const local = await localSave();
  const hasLocal = !!(local.collection || local.workspace || Object.keys(local.progress).length);
  const current = await hashes(local);
  const marker = raw && raw !== "restoring" ? JSON.parse(raw) : null;
  const unpushed = hasLocal && (!marker || Object.entries(current).some(([k, v]) => marker[k] !== v));
  let source: "server" | "local" = "server";
  const matches = revision > 0 && sameSave(local, remote);
  if (!matches && raw !== "restoring" && hasLocal && (!marker || marker.revision !== revision && (unpushed || !revision))) {
    source = await choose({ local, remote, legacy: !revision, updated: remote.updated_at });
  } else if (!matches && marker && marker.revision === revision && unpushed) {
    source = "local";
  }
  if (source === "local") {
    const result = await request({ format: 1, revision, progress: local.progress,
      collection: local.collection, workspace: local.workspace });
    revision = result.revision;
    synced = current;
  } else if (!matches && revision && raw !== "restoring") {
    await restore(remote);
    synced = await hashes(await localSave());
  } else synced = current;
  localStorage.setItem(stampKey, JSON.stringify({ revision, ...synced }));
  observeSaves(changed);
  report("saved", "Saved to server");
  window.addEventListener("online", () => { if (dirty.size) void flush(); });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && dirty.size) void flush();
  });
  window.addEventListener("beforeunload", event => {
    if (!leaving && (dirty.size || running)) { event.preventDefault(); event.returnValue = true; }
  });
}
