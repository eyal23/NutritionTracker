import { DEFAULT_TARGETS, DEFAULT_TARGETS_FROM } from '@/domain/targets';

import { newId } from './ids';
import type { Db } from './types';

export interface Migration {
  version: number;
  name: string;
  up(db: Db, now: string): Promise<void>;
}

const MACRO_COLUMNS = `
  kcal REAL NOT NULL CHECK (kcal >= 0),
  protein_g REAL NOT NULL CHECK (protein_g >= 0),
  carbs_g REAL NOT NULL CHECK (carbs_g >= 0),
  fat_g REAL NOT NULL CHECK (fat_g >= 0),
  fiber_g REAL NOT NULL CHECK (fiber_g >= 0)`;

/**
 * Numbered schema migrations. Append only: never edit a migration that has
 * shipped. The schema version is SQLite's built-in PRAGMA user_version.
 */
export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'initial schema',
    async up(db, now) {
      await db.execAsync(`
        CREATE TABLE saved_food (
          id TEXT PRIMARY KEY NOT NULL,
          name TEXT NOT NULL,
          serving_label TEXT,
          ${MACRO_COLUMNS},
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE log_entry (
          id TEXT PRIMARY KEY NOT NULL,
          day TEXT NOT NULL,
          logged_at TEXT NOT NULL,
          slot TEXT NOT NULL CHECK (slot IN ('breakfast','lunch','dinner','snack','pre_workout','post_workout')),
          name TEXT NOT NULL,
          servings REAL NOT NULL CHECK (servings > 0),
          ${MACRO_COLUMNS},
          saved_food_id TEXT REFERENCES saved_food(id) ON DELETE SET NULL,
          source TEXT NOT NULL CHECK (source IN ('saved','custom_manual','custom_ai')),
          confirmed INTEGER NOT NULL DEFAULT 1 CHECK (confirmed IN (0,1)),
          description TEXT,
          photo_path TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        CREATE INDEX log_entry_day ON log_entry(day);
        CREATE INDEX log_entry_logged_at ON log_entry(logged_at);
        CREATE INDEX log_entry_saved_food ON log_entry(saved_food_id);

        CREATE TABLE ai_estimate (
          id TEXT PRIMARY KEY NOT NULL,
          entry_id TEXT NOT NULL REFERENCES log_entry(id) ON DELETE CASCADE,
          ${MACRO_COLUMNS},
          assumed_portion TEXT,
          notes TEXT,
          confidence TEXT,
          model TEXT,
          created_at TEXT NOT NULL
        );
        CREATE INDEX ai_estimate_entry ON ai_estimate(entry_id);

        CREATE TABLE target_set (
          id TEXT PRIMARY KEY NOT NULL,
          effective_from TEXT NOT NULL UNIQUE,
          ${MACRO_COLUMNS},
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE weight_entry (
          day TEXT PRIMARY KEY NOT NULL,
          kg REAL NOT NULL CHECK (kg > 0),
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `);
      await db.execAsync(`PRAGMA application_id = ${APPLICATION_ID}`);
      const t = DEFAULT_TARGETS;
      await db.runAsync(
        `INSERT INTO target_set (id, effective_from, kcal, protein_g, carbs_g, fat_g, fiber_g, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [newId(), DEFAULT_TARGETS_FROM, t.kcal, t.protein_g, t.carbs_g, t.fat_g, t.fiber_g, now, now],
      );
    },
  },
];

/** Written into the database header (PRAGMA application_id), so a restore can tell our files from other SQLite files. */
export const APPLICATION_ID = 0x4e545231; // "NTR1"

export const SCHEMA_VERSION = MIGRATIONS[MIGRATIONS.length - 1].version;

/** Tables every valid database (and backup file) must have. */
export const REQUIRED_TABLES = ['saved_food', 'log_entry', 'ai_estimate', 'target_set', 'weight_entry'] as const;

export async function getSchemaVersion(db: Db): Promise<number> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  return row?.user_version ?? 0;
}

/**
 * Bring a database up to SCHEMA_VERSION. Each migration runs in its own
 * transaction together with its version bump, so a failure leaves the
 * database at the last good version. Refuses databases from a newer app.
 */
export async function migrate(db: Db, now: Date = new Date()): Promise<{ from: number; to: number }> {
  const from = await getSchemaVersion(db);
  if (from > SCHEMA_VERSION) {
    throw new Error(`Database schema ${from} is newer than this app (${SCHEMA_VERSION}). Update the app first.`);
  }
  for (const m of MIGRATIONS) {
    if (m.version <= from) continue;
    await db.withTransactionAsync(async () => {
      await m.up(db, now.toISOString());
      await db.execAsync(`PRAGMA user_version = ${m.version}`);
    });
  }
  return { from, to: SCHEMA_VERSION };
}
