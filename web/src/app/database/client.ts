import type { ParkExpedition } from "../../features/safari/safari-rotation";
import type { TrainerBattle } from "../../features/battle/model";
import { loadSnapshot, saveSnapshot } from "../../shared/storage/snapshots";
import type { DbReply, DbRequest } from "./protocol";
import type { AssignmentId, SafariQueryMode } from "../../features/safari/types";

const QUERY_TIMEOUT_MS = 8000;
let worker: Worker | null = null;
let original: Uint8Array;
let saved: Uint8Array | undefined;
let loaded = false;
let initPromise: Promise<DbReply> | null = null;
let nextId = 0;
let pending: { id: number; resolve: (reply: DbReply) => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> } | null = null;

export function cancelQuery(reason = "Query stopped. Restored the last completed save; uncommitted work was discarded."): void {
  if (!pending) return;
  worker?.terminate();
  worker = null;
  initPromise = null;
  clearTimeout(pending.timer);
  pending.reject(new Error(reason));
  pending = null;
}

function request(data: DbRequest): Promise<DbReply> {
  if (!worker || pending) return Promise.reject(new Error("The database is busy. Wait or stop the current query."));
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    const timer = setTimeout(() => cancelQuery(data.action === "init"
      ? "Database loading timed out. Reload to try again."
      : "Query exceeded 8 seconds and was stopped. Restored the last completed save; uncommitted work was discarded."), data.action === "init" ? 30000 : QUERY_TIMEOUT_MS);
    pending = { id, resolve, reject, timer };
    worker!.postMessage({ ...data, id });
  });
}

export function initDb(): Promise<DbReply> {
  initPromise ??= (async () => {
    let storageNotice: string | undefined;
    let booting = true;
    let bootError: Error | undefined;
    const activeWorker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    worker = activeWorker;
    activeWorker.onerror = () => {
      if (worker !== activeWorker) return;
      if (pending) cancelQuery("The SQL worker stopped unexpectedly. Run again to restore the last completed save.");
      else if (booting) {
        // Keep this initialization promise owned until its database reads settle.
        bootError = new Error("The SQL worker could not load. Reload to try again.");
        worker?.terminate();
      }
      else {
        // An idle worker can also fail; do not send the next query to a dead
        // worker and make the user wait for an avoidable timeout.
        worker?.terminate(); worker = null; initPromise = null;
      }
    };
    activeWorker.onmessage = (event: MessageEvent<DbReply & { id: number }>) => {
      if (worker !== activeWorker || !pending || event.data.id !== pending.id) return;
      const active = pending;
      pending = null;
      clearTimeout(active.timer);
      if (event.data.restart) {
        activeWorker.terminate(); worker = null; initPromise = null;
      }
      active.resolve(event.data);
    };
    if (!loaded) {
      const database = fetch(`${import.meta.env.BASE_URL}pokemon.sqlite`).then(async response => {
        if (!response.ok) throw new Error(`Failed to load database (${response.status}).`);
        return new Uint8Array(await response.arrayBuffer());
      });
      const snapshot = loadSnapshot().catch(() => {
        storageNotice = "Local database storage is unavailable. Changes will last only for this session.";
        return undefined;
      });
      [original, saved] = await Promise.all([database, snapshot]);
      loaded = true;
    }
    if (bootError) throw bootError;
    const reply = await request({ action: "init", original, saved });
    if (reply.error) throw new Error(reply.error);
    booting = false;
    saved = reply.snapshot ?? saved;
    return { ...reply, notice: reply.notice ?? storageNotice };
  })().catch(error => {
    worker?.terminate(); worker = null; initPromise = null;
    throw error;
  });
  return initPromise;
}

async function execute(data: DbRequest): Promise<DbReply> {
  await initDb();
  const reply = await request(data);
  if (reply.snapshot) {
    saved = reply.snapshot;
    try { await saveSnapshot(saved); }
    catch { reply.notice = "Could not save the database on this device. Changes are available only in this session."; }
  }
  return reply;
}

export const queryCollection = (sql: string, rows: ReturnType<typeof import("../../features/pc/collection-sql").collectionRows>) =>
  execute({ action: "collection-query", sql, rows });
export const runQuery = (sql: string) => execute({ action: "run", sql });
export const queryTrainerBattle = (sql: string, battle: TrainerBattle) => execute({ action: "battle-query", sql, battle });
export const researchEncounters = (sql: string, expedition?: ParkExpedition, date?: string) => execute({ action: "encounter-research", sql, expedition, date });
export const checkChallenge = (sql: string, challengeId: string) => execute({ action: "check", sql, challengeId });
export const resetDb = () => execute({ action: "reset" });
export const startMystery = (previousId?: number) => execute({ action: "mystery-start", previousId });
export const queryMystery = (sql: string, targetId: number) => execute({ action: "mystery-query", sql, targetId });
export const checkSafari = (sql: string, pokemonId: number, assignmentId: AssignmentId, mode: SafariQueryMode) =>
  execute({ action: "safari-check", sql, pokemonId, assignmentId, mode });

