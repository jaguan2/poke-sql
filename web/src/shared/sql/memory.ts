import type { Database, SqlValue } from "sql.js";
import { MAX_CELL_BYTES, MAX_RESULT_BYTES, MAX_SQLITE_HEAP_BYTES } from "./types";

/** SQLite allocations only; JS/WASM runtime overhead is outside this ceiling.
 * This supported pragma cannot raise a limit once untrusted SQL lowers it. */
export function limitSqlMemory(db: Database): void {
  db.run(`PRAGMA hard_heap_limit = ${MAX_SQLITE_HEAP_BYTES}`);
}

export function isSqlMemoryFailure(error: unknown): boolean {
  return error instanceof Error && /out of memory|memory access out of bounds|cannot enlarge memory/i.test(error.message);
}

export class ResultBudget {
  private bytes = 0;
  add(values: readonly SqlValue[]): void {
    // UTF-16 bytes conservatively bound the JS string representation. Include
    // per-cell overhead so a wide result of NULLs cannot evade the run budget.
    for (const value of values) {
      const bytes = typeof value === "string" ? value.length * 2 : value instanceof Uint8Array ? value.byteLength : 8;
      if (bytes > MAX_CELL_BYTES) throw new Error("A result cell exceeds 1 MiB. Select fewer bytes or use SUBSTR to inspect a large value.");
      this.bytes += bytes + 16;
      if (this.bytes > MAX_RESULT_BYTES) throw new Error("Query results exceed 4 MiB. Select fewer columns or rows.");
    }
  }
}
