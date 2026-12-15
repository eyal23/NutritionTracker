import { calendarDay } from '@/domain/day';
import type { Db } from '@/db/types';
import { APPLICATION_ID, REQUIRED_TABLES, SCHEMA_VERSION } from '@/db/migrations';

export { APPLICATION_ID };

export function backupFileName(now: Date): string {
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `nutrition-backup-${calendarDay(now)}-${hh}${mm}.db`;
}

export interface BackupInspection {
  applicationId: number;
  schemaVersion: number;
  tables: string[];
  integrity: string;
}

export type BackupCheck =
  | { ok: true; needsMigration: boolean }
  | { ok: false; reason: string };

/** Decide whether a picked file can be restored, before anything is replaced. */
export function checkBackup(info: BackupInspection): BackupCheck {
  if (info.applicationId !== APPLICATION_ID) {
    return { ok: false, reason: "This file isn't a Nutrition Tracker backup." };
  }
  if (info.integrity !== 'ok') {
    return { ok: false, reason: 'This backup file is damaged and cannot be restored.' };
  }
  if (info.schemaVersion > SCHEMA_VERSION) {
    return { ok: false, reason: 'This backup comes from a newer version of the app. Update the app, then restore.' };
  }
  if (info.schemaVersion < 1) {
    return { ok: false, reason: "This file isn't a Nutrition Tracker backup." };
  }
  const missing = REQUIRED_TABLES.filter((t) => !info.tables.includes(t));
  if (missing.length && info.schemaVersion === SCHEMA_VERSION) {
    return { ok: false, reason: `This backup is missing data (${missing.join(', ')}).` };
  }
  return { ok: true, needsMigration: info.schemaVersion < SCHEMA_VERSION };
}

/** Read what a picked file claims to be. Throws if it is not an SQLite database at all. */
export async function inspectBackup(db: Db): Promise<BackupInspection> {
  const app = await db.getFirstAsync<{ application_id: number }>('PRAGMA application_id', []);
  const ver = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  const tables = await db.getAllAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'", []);
  const check = await db.getFirstAsync<{ quick_check: string }>('PRAGMA quick_check', []);
  return {
    applicationId: app?.application_id ?? 0,
    schemaVersion: ver?.user_version ?? 0,
    tables: tables.map((t) => t.name),
    integrity: check?.quick_check ?? 'unknown',
  };
}
