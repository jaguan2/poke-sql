import { errorMessage } from "../../shared/error-message";
import { MAX_SQL_LENGTH } from "../../shared/sql/types";
import initSqlJs from "sql.js";
import type { Database, SqlJsStatic } from "sql.js";
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url";
import { exportSnapshot, hasOpenTransaction, readSchema, runStatements } from "../../shared/sql/engine";
import { readAchievementCatalog } from "../../features/pokedex/achievements";
import type { AchievementCatalog } from "../../features/pokedex/types";
import type { DbReply, DbRequest } from "./protocol";
import type { TableInfo } from "../../shared/sql/types";
import { isSqlMemoryFailure, limitSqlMemory } from "../../shared/sql/memory";

let SQL: SqlJsStatic;
let db: Database;
let original: Uint8Array;
let challengeSchema: TableInfo[];
// Compile SQLite while the client fetches the original database/saved snapshot.
const sqlReady = initSqlJs({ locateFile: () => wasmUrl });
// Initialization reports a failed download through the normal reply contract,
// even if it rejects before the client's init message arrives.
void sqlReady.catch(() => {});

function checkpoint(): Pick<DbReply, "snapshot" | "notice"> {
  if (hasOpenTransaction(db)) return { notice: "Transaction open. COMMIT to save changes; stopping a query or reloading discards uncommitted work." };
  if (db.exec("SELECT name FROM sqlite_temp_master").length || db.exec("PRAGMA database_list")[0].values.some(row => row[1] !== "main" && row[1] !== "temp")) {
    return { notice: "Temporary tables or attached databases are in use. Saving resumes after you drop temporary objects and detach databases; these remain session-only." };
  }
  return { snapshot: exportSnapshot(db) };
}

async function handle(request: DbRequest): Promise<DbReply> {
  if (request.action === "init") {
    SQL = await sqlReady;
    original = request.original;
    const originalDb = new SQL.Database(original);
    limitSqlMemory(originalDb);
    let achievementCatalog: AchievementCatalog;
    let originalVersion: number;
    try {
      challengeSchema = readSchema(originalDb); achievementCatalog = readAchievementCatalog(originalDb);
      originalVersion = Number(originalDb.exec("PRAGMA user_version")[0].values[0][0]);
    }
    finally { originalDb.close(); }
    let notice: string | undefined;
    try {
      db = new SQL.Database(request.saved ?? original);
      if (db.exec("PRAGMA quick_check")[0]?.values[0]?.[0] !== "ok") throw new Error("Invalid saved database");
    } catch {
      db?.close();
      db = new SQL.Database(original);
      notice = "The saved database could not be read. The original Pokédex has been restored.";
    }
    // Never overwrite an older workspace just because the bundled dataset
    // expanded. The user can explicitly reset after reviewing the notice.
    const datasetUpdateAvailable = Number(db.exec("PRAGMA user_version")[0].values[0][0]) < originalVersion;
    return { schema: readSchema(db), challengeSchema, achievementCatalog, datasetUpdateAvailable, ...checkpoint(), notice };
  }
  if (request.action === "reset") {
    db.close();
    db = new SQL.Database(original);
    return { schema: readSchema(db), datasetUpdateAvailable: false, ...checkpoint() };
  }
  const start = performance.now();
  if ("sql" in request && request.sql.length > MAX_SQL_LENGTH) throw new Error("Keep SQL scripts below 100,000 characters.");
  if (request.action !== "run") {
    const { runIsolatedQuery } = await import("./isolated-query");
    const reply = await runIsolatedQuery(SQL, original, request);
    return { schema: readSchema(db), ...(request.action === "check" ? { challengeSchema } : {}), ...reply,
      ...(request.action !== "mystery-start" ? { ms: performance.now() - start } : {}) };
  }
  let error: string | undefined;
  let results: DbReply["results"];
  try { results = runStatements(db, request.sql); }
  catch (e) { if (isSqlMemoryFailure(e)) throw e; error = errorMessage(e, "The SQL query could not run. Try again."); }
  // Earlier statements may have succeeded before a later SQL error.
  return { results, error, schema: readSchema(db), ms: performance.now() - start, ...checkpoint() };
}

self.onmessage = async (event: MessageEvent<DbRequest & { id: number }>) => {
  try { self.postMessage({ id: event.data.id, ...await handle(event.data) }); }
  catch (e) {
    const restart = isSqlMemoryFailure(e);
    let schema: TableInfo[] = [];
    if (!restart && db) { try { schema = readSchema(db); } catch { /* A damaged connection is not safe to inspect further. */ } }
    self.postMessage({ id: event.data.id, restart, error: restart
      ? "Query stopped at the SQL memory limit. The next run restores the last completed save; uncommitted work was discarded."
      : errorMessage(e, "The SQL query could not run. Try again."), schema });
  }
};
