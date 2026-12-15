/// <reference types="node" />
/**
 * End-to-end check of the export/restore file format using Node's SQLite and
 * its backup API, which is the same SQLite backup the app uses on the phone.
 */
import fs from 'fs';
import os from 'os';
import path from 'path';

import { countData, entries, foods } from '@/data/repositories';
import { migrate } from '@/db/migrations';
import { openNodeDb } from '@/db/testing/nodeDb';
import { entryFromSavedFood } from '@/domain/entries';

import { checkBackup, inspectBackup } from '../backupFile';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { backup } = require('node:sqlite') as { backup: (src: unknown, dest: string) => Promise<number> };

const tmp = () => path.join(os.tmpdir(), `nt-rt-${process.pid}-${Math.random().toString(36).slice(2)}.db`);

it('exports a phone database to a file that restores on another phone', async () => {
  const phoneA = openNodeDb(tmp());
  await phoneA.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  await migrate(phoneA);
  const food = await foods.create(phoneA, { name: 'Shake', kcal: 130, protein_g: 25, carbs_g: 3, fat_g: 2, fiber_g: 0 });
  await entries.create(phoneA, entryFromSavedFood(food, { servings: 2, slot: 'snack', at: new Date(2026, 11, 15, 12) }));

  const file = tmp();
  await backup(phoneA.raw, file);
  phoneA.close();

  const picked = openNodeDb(file);
  const info = await inspectBackup(picked);
  expect(checkBackup(info)).toEqual({ ok: true, needsMigration: false });
  expect(await countData(picked)).toMatchObject({ entries: 1, foods: 1, targetSets: 1, firstDay: '2026-12-15' });

  const phoneB = tmp();
  await backup(picked.raw, phoneB);
  picked.close();
  const restored = openNodeDb(phoneB);
  expect((await entries.listForDay(restored, '2026-12-15'))[0]).toMatchObject({ name: 'Shake', servings: 2, kcal: 130 });
  restored.close();
});

it('flags a non-backup SQLite file and a non-SQLite file', async () => {
  const other = openNodeDb(tmp());
  await other.execAsync('CREATE TABLE notes (x TEXT)');
  expect(checkBackup(await inspectBackup(other))).toMatchObject({ ok: false });
  other.close();

  const junk = tmp();
  fs.writeFileSync(junk, 'this is not a database at all, just some text '.repeat(200));
  const bad = openNodeDb(junk);
  await expect(inspectBackup(bad)).rejects.toThrow();
  bad.close();
});
