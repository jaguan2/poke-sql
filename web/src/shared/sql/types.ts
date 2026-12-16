import type { SqlValue } from "sql.js";

export const MAX_RESULT_ROWS = 2000;
export const MAX_SQL_LENGTH = 100_000;
export const MAX_STATEMENTS = 50;
export const MAX_CELL_BYTES = 1024 * 1024;
export const MAX_RESULT_BYTES = 4 * 1024 * 1024;
export const MAX_SQLITE_HEAP_BYTES = 64 * 1024 * 1024;
export interface QueryResult {
  columns: string[];
  values: SqlValue[][];
  truncated: boolean;
}
export interface TableInfo {
  name: string;
  kind: "table" | "view";
  columns: { name: string; type: string; pk: boolean }[];
}
