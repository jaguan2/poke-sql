import { test, expect } from '@playwright/test';
import initSqlJs from 'sql.js';
import { runStatements } from '../../src/shared/sql/engine';

test('large cells and aggregate multi-statement results are rejected without breaking ordinary queries', async () => {
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  try {
    expect(() => runStatements(db, 'SELECT zeroblob(8388608)')).toThrow('A result cell exceeds 1 MiB');
    expect(() => runStatements(db, "SELECT printf('%.*c', 600000, 'x')")).toThrow('A result cell exceeds 1 MiB');
    expect(() => runStatements(db, Array(9).fill('SELECT zeroblob(524288);').join(''))).toThrow('Query results exceed 4 MiB');
    expect(runStatements(db, "SELECT 'ready', 42, NULL")).toEqual([{ columns: ["'ready'", '42', 'NULL'], values: [['ready', 42, null]], truncated: false }]);
  } finally { db.close(); }
});

test('SQLite rejects allocations above the heap ceiling before materializing result values', async () => {
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  try {
    expect(() => runStatements(db, 'SELECT zeroblob(70000000)')).toThrow('out of memory');
    expect(runStatements(db, 'SELECT 42 AS answer')[0].values).toEqual([[42]]);
  } finally { db.close(); }
});
