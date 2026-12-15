/// <reference types="node" />
import fs from 'fs';
import os from 'os';
import path from 'path';

import { applyPragmas } from '../database';
import { APPLICATION_ID, getSchemaVersion, migrate, MIGRATIONS, REQUIRED_TABLES, SCHEMA_VERSION } from '../migrations';
import { openNodeDb, type NodeDb } from '../testing/nodeDb';

jest.mock('expo-sqlite', () => ({}));

let db: NodeDb;
beforeEach(async () => {
  db = openNodeDb();
  await db.execAsync('PRAGMA foreign_keys = ON');
});
afterEach(() => db.close());

describe('migrate', () => {
  it('creates every table on a fresh database and records the version', async () => {
    expect(await getSchemaVersion(db)).toBe(0);
    expect(await migrate(db)).toEqual({ from: 0, to: SCHEMA_VERSION });
    expect(await getSchemaVersion(db)).toBe(SCHEMA_VERSION);
    const tables = (await db.getAllAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type='table'", [])).map((t) => t.name);
    for (const t of REQUIRED_TABLES) expect(tables).toContain(t);
    const app = await db.getFirstAsync<{ application_id: number }>('PRAGMA application_id', []);
    expect(app?.application_id).toBe(APPLICATION_ID);
  });

  it('seeds the starting targets (2000/170/195/60/30 from 2026-11-22)', async () => {
    await migrate(db);
    const sets = await db.getAllAsync<Record<string, unknown>>('SELECT * FROM target_set', []);
    expect(sets).toHaveLength(1);
    expect(sets[0]).toMatchObject({ effective_from: '2026-11-22', kcal: 2000, protein_g: 170, carbs_g: 195, fat_g: 60, fiber_g: 30 });
  });

  it('is a no-op the second time', async () => {
    await migrate(db);
    expect(await migrate(db)).toEqual({ from: SCHEMA_VERSION, to: SCHEMA_VERSION });
    expect((await db.getAllAsync('SELECT * FROM target_set', [])).length).toBe(1);
  });

  it('refuses a database from a newer app', async () => {
    await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION + 1}`);
    await expect(migrate(db)).rejects.toThrow('newer');
  });

  it('rolls back a failing migration and keeps the old version', async () => {
    await migrate(db);
    MIGRATIONS.push({
      version: SCHEMA_VERSION + 1,
      name: 'broken',
      async up(d) {
        await d.execAsync('CREATE TABLE half_done (x INTEGER)');
        throw new Error('boom');
      },
    });
    try {
      await expect(migrate(db)).rejects.toThrow('boom');
      expect(await getSchemaVersion(db)).toBe(SCHEMA_VERSION);
      expect(await db.getFirstAsync("SELECT name FROM sqlite_master WHERE name='half_done'", [])).toBeNull();
    } finally {
      MIGRATIONS.pop();
    }
  });

  it('works with the app pragmas on a file database', async () => {
    db.close();
    const file = path.join(os.tmpdir(), `nt-${Date.now()}.db`);
    db = openNodeDb(file);
    await applyPragmas(db);
    await migrate(db);
    const fk = await db.getFirstAsync<{ foreign_keys: number }>('PRAGMA foreign_keys', []);
    expect(fk?.foreign_keys).toBe(1);
    fs.rmSync(file, { force: true });
  });
});

describe('schema constraints', () => {
  beforeEach(() => migrate(db));

  it('rejects unknown slots and negative macros', async () => {
    const insert = (slot: string, kcal: number) =>
      db.runAsync(
        `INSERT INTO log_entry (id, day, logged_at, slot, name, servings, kcal, protein_g, carbs_g, fat_g, fiber_g, source, created_at, updated_at)
         VALUES (?, '2026-12-15', 'x', ?, 'n', 1, ?, 0, 0, 0, 0, 'custom_manual', 'x', 'x')`,
        [`id-${slot}-${kcal}`, slot, kcal],
      );
    await expect(insert('brunch', 1)).rejects.toThrow();
    await expect(insert('lunch', -1)).rejects.toThrow();
    await expect(insert('lunch', 1)).resolves.toBeTruthy();
  });

  it('allows only one target set per effective date and one weight per day', async () => {
    await expect(
      db.runAsync(
        "INSERT INTO target_set VALUES ('dup', '2026-11-22', 1, 1, 1, 1, 1, 'x', 'x')",
        [],
      ),
    ).rejects.toThrow();
    await db.runAsync("INSERT INTO weight_entry VALUES ('2026-12-15', 83, 'x', 'x')", []);
    await expect(db.runAsync("INSERT INTO weight_entry VALUES ('2026-12-15', 82, 'x', 'x')", [])).rejects.toThrow();
  });
});
