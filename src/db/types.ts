/**
 * The small slice of expo-sqlite's SQLiteDatabase that the data layer uses.
 * Keeping it narrow lets the same migrations and repositories run against
 * Node's built-in SQLite in Jest (see src/db/testing/nodeDb.ts).
 */
export type BindValue = string | number | null;

export interface RunResult {
  changes: number;
  lastInsertRowId: number;
}

export interface Db {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: BindValue[]): Promise<RunResult>;
  getFirstAsync<T>(sql: string, params: BindValue[]): Promise<T | null>;
  getAllAsync<T>(sql: string, params: BindValue[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}
