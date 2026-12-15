import { REQUIRED_TABLES, SCHEMA_VERSION } from '@/db/migrations';

import { APPLICATION_ID, backupFileName, checkBackup } from '../backupFile';

const good = {
  applicationId: APPLICATION_ID,
  schemaVersion: SCHEMA_VERSION,
  tables: [...REQUIRED_TABLES],
  integrity: 'ok',
};

describe('checkBackup', () => {
  it('accepts a current backup', () => {
    expect(checkBackup(good)).toEqual({ ok: true, needsMigration: false });
  });

  it('rejects other SQLite files', () => {
    expect(checkBackup({ ...good, applicationId: 0 })).toMatchObject({ ok: false });
  });

  it('rejects damaged files', () => {
    expect(checkBackup({ ...good, integrity: '*** in database main ***' })).toMatchObject({ ok: false });
  });

  it('rejects backups from a newer app', () => {
    expect(checkBackup({ ...good, schemaVersion: SCHEMA_VERSION + 1 })).toMatchObject({ ok: false, reason: expect.stringContaining('newer') });
  });

  it('rejects files missing tables', () => {
    expect(checkBackup({ ...good, tables: ['log_entry'] })).toMatchObject({ ok: false });
  });
});

describe('backupFileName', () => {
  it('names the file by local date and time', () => {
    expect(backupFileName(new Date(2026, 11, 15, 9, 5))).toBe('nutrition-backup-2026-12-15-0905.db');
  });
});
