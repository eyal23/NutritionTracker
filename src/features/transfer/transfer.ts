/**
 * "Move my data": phone-only export and restore of the whole database file.
 * Export copies the live database to one file and opens the share sheet.
 * Restore reads a picked file, checks it, migrates it if older, and replaces
 * the current data only after the caller confirms.
 */
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { backupDatabaseAsync, openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import { countData, type DataCounts } from '@/data/repositories';
import { notifyDataChanged } from '@/data/changes';
import { applyPragmas } from '@/db/database';
import { migrate } from '@/db/migrations';

import { backupFileName, checkBackup, inspectBackup, type BackupInspection } from './backupFile';

function transferDir(): Directory {
  const dir = new Directory(Paths.cache, 'transfer');
  dir.create({ idempotent: true, intermediates: true });
  return dir;
}

/** expo-sqlite wants a plain directory path, not a file:// URI. */
function plainPath(dir: Directory): string {
  return decodeURIComponent(dir.uri.replace(/^file:\/\//, ''));
}

function removeDbFiles(dir: Directory, name: string): void {
  for (const suffix of ['', '-wal', '-shm', '-journal']) {
    const f = new File(dir, name + suffix);
    if (f.exists) f.delete();
  }
}

/** Export the whole database to a file and open the share sheet. */
export async function exportData(db: SQLiteDatabase, now = new Date()): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  const dir = transferDir();
  const name = backupFileName(now);
  removeDbFiles(dir, name);
  const dest = await openDatabaseAsync(name, { useNewConnection: true }, plainPath(dir));
  try {
    await backupDatabaseAsync({ sourceDatabase: db, destDatabase: dest });
    // The copy inherits WAL mode; switch back so the backup is one self-contained file.
    await dest.execAsync('PRAGMA journal_mode = DELETE');
  } finally {
    await dest.closeAsync();
  }
  await Sharing.shareAsync(new File(dir, name).uri, {
    dialogTitle: 'Save your nutrition data',
    mimeType: 'application/octet-stream',
    UTI: 'public.database',
  });
}

export interface PendingRestore {
  fileName: string;
  counts: DataCounts;
  migratedFrom: number | null;
  /** Replace the current data with this backup. Cannot be undone. */
  apply(): Promise<void>;
  /** Drop the picked copy without changing anything. */
  cancel(): Promise<void>;
}

export type RestorePick = { kind: 'cancelled' } | { kind: 'invalid'; reason: string } | { kind: 'ready'; restore: PendingRestore };

/**
 * Let the user pick a backup file and check it. Nothing is replaced until
 * `apply()` is called on the result.
 */
export async function pickRestoreFile(liveDb: SQLiteDatabase): Promise<RestorePick> {
  const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
  if (picked.canceled || !picked.assets?.length) return { kind: 'cancelled' };
  const asset = picked.assets[0];

  const dir = transferDir();
  const name = 'restore-candidate.db';
  removeDbFiles(dir, name);
  const source = new File(asset.uri);
  await source.copy(new File(dir, name));

  let candidate: SQLiteDatabase | null = null;
  const cleanup = async () => {
    if (candidate) await candidate.closeAsync().catch(() => undefined);
    candidate = null;
    removeDbFiles(dir, name);
    if (source.exists) source.delete();
  };

  try {
    candidate = await openDatabaseAsync(name, { useNewConnection: true }, plainPath(dir));
    let info: BackupInspection;
    try {
      info = await inspectBackup(candidate);
    } catch {
      await cleanup();
      return { kind: 'invalid', reason: "This file isn't a Nutrition Tracker backup." };
    }
    const check = checkBackup(info);
    if (!check.ok) {
      await cleanup();
      return { kind: 'invalid', reason: check.reason };
    }
    await applyPragmas(candidate);
    const migrated = check.needsMigration ? await migrate(candidate) : null;
    const counts = await countData(candidate);
    const db = candidate;

    return {
      kind: 'ready',
      restore: {
        fileName: asset.name,
        counts,
        migratedFrom: migrated ? migrated.from : null,
        async apply() {
          try {
            await backupDatabaseAsync({ sourceDatabase: db, destDatabase: liveDb });
            await applyPragmas(liveDb);
          } finally {
            await cleanup();
          }
          notifyDataChanged();
        },
        cancel: cleanup,
      },
    };
  } catch (e) {
    await cleanup();
    throw e;
  }
}
