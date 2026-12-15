/**
 * Test-only Db backed by Node's built-in SQLite (node:sqlite), so migrations
 * and repositories run against a real SQLite engine in Jest. Never imported
 * by app code.
 */
import type { BindValue, Db, RunResult } from '../types';

interface NodeStatement {
  run(...params: BindValue[]): { changes: number | bigint; lastInsertRowid: number | bigint };
  get(...params: BindValue[]): unknown;
  all(...params: BindValue[]): unknown[];
}
interface NodeDatabase {
  exec(sql: string): void;
  prepare(sql: string): NodeStatement;
  close(): void;
}

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require('node:sqlite') as { DatabaseSync: new (path: string) => NodeDatabase };

export interface NodeDb extends Db {
  close(): void;
  raw: NodeDatabase;
}

export function openNodeDb(path = ':memory:'): NodeDb {
  const raw = new DatabaseSync(path);
  let depth = 0;
  return {
    raw,
    close: () => raw.close(),
    async execAsync(sql) {
      raw.exec(sql);
    },
    async runAsync(sql, params: BindValue[]): Promise<RunResult> {
      const r = raw.prepare(sql).run(...params);
      return { changes: Number(r.changes), lastInsertRowId: Number(r.lastInsertRowid) };
    },
    async getFirstAsync<T>(sql: string, params: BindValue[]) {
      return (raw.prepare(sql).get(...params) as T | undefined) ?? null;
    },
    async getAllAsync<T>(sql: string, params: BindValue[]) {
      return raw.prepare(sql).all(...params) as T[];
    },
    async withTransactionAsync(task) {
      if (depth > 0) return task();
      raw.exec('BEGIN');
      depth++;
      try {
        await task();
        raw.exec('COMMIT');
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      } finally {
        depth--;
      }
    },
  };
}
