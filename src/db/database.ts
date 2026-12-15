import type { SQLiteDatabase } from 'expo-sqlite';

import { migrate } from './migrations';
import type { Db } from './types';

export const DATABASE_NAME = 'nutrition.db';

/** Per-connection settings. foreign_keys is off by default in SQLite and is not stored in the file. */
export async function applyPragmas(db: Db): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
}

/** Runs once when the app opens the database (SQLiteProvider onInit). */
export async function initDatabase(db: SQLiteDatabase): Promise<void> {
  await applyPragmas(db);
  await migrate(db);
}
