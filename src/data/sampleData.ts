/**
 * Developer-only sample data: a few weeks of made-up entries and saved foods,
 * so the database, export and restore (and later History) can be checked on
 * the phone right away. Every sample row's id starts with "sample-", so
 * removing them never touches real data.
 */
import { addDays, logicalDay } from '@/domain/day';
import { newId } from '@/db/ids';
import type { Db } from '@/db/types';
import type { Macros, Slot } from '@/types/nutrition';

import { notifyDataChanged } from './changes';

const PREFIX = 'sample-';

const FOODS: { name: string; serving_label: string; m: Macros }[] = [
  { name: 'Protein shake (sample)', serving_label: '1 scoop + milk', m: { kcal: 250, protein_g: 33, carbs_g: 14, fat_g: 6, fiber_g: 1 } },
  { name: 'Protein yogurt (sample)', serving_label: '1 cup', m: { kcal: 140, protein_g: 20, carbs_g: 9, fat_g: 2, fiber_g: 0 } },
  { name: 'Salmon (sample)', serving_label: '100 g', m: { kcal: 180, protein_g: 20, carbs_g: 0, fat_g: 11, fiber_g: 0 } },
  { name: 'Rice (sample)', serving_label: '100 g cooked', m: { kcal: 130, protein_g: 2.7, carbs_g: 28, fat_g: 0.3, fiber_g: 0.4 } },
  { name: 'Date (sample)', serving_label: '1 date', m: { kcal: 25, protein_g: 0.2, carbs_g: 6.7, fat_g: 0, fiber_g: 0.7 } },
];

const PLAN: { slot: Slot; food: number; servings: number; hour: number }[] = [
  { slot: 'breakfast', food: 1, servings: 1, hour: 8 },
  { slot: 'post_workout', food: 0, servings: 1, hour: 11 },
  { slot: 'lunch', food: 3, servings: 2, hour: 13 },
  { slot: 'dinner', food: 2, servings: 1.8, hour: 20 },
  { slot: 'snack', food: 4, servings: 3, hour: 22 },
];

export async function addSampleData(db: Db, days = 28, now = new Date()): Promise<void> {
  const stamp = now.toISOString();
  const today = logicalDay(now);
  await db.withTransactionAsync(async () => {
    const ids: string[] = [];
    for (const f of FOODS) {
      const id = PREFIX + newId();
      ids.push(id);
      await db.runAsync(
        `INSERT INTO saved_food (id, name, serving_label, kcal, protein_g, carbs_g, fat_g, fiber_g, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, f.name, f.serving_label, f.m.kcal, f.m.protein_g, f.m.carbs_g, f.m.fat_g, f.m.fiber_g, stamp, stamp],
      );
    }
    for (let i = 1; i <= days; i++) {
      const day = addDays(today, -i);
      if (i % 9 === 0) continue; // leave some gaps, like real logging
      for (const [k, p] of PLAN.entries()) {
        const f = FOODS[p.food];
        // Vary portions so days land under, within and over target.
        const servings = Math.round(p.servings * (0.7 + ((i * 7 + k * 3) % 7) / 10) * 10) / 10;
        const [y, mo, d] = day.split('-').map(Number);
        const at = new Date(y, mo - 1, d, p.hour, 15);
        await db.runAsync(
          `INSERT INTO log_entry (id, day, logged_at, slot, name, servings, kcal, protein_g, carbs_g, fat_g, fiber_g,
             saved_food_id, source, confirmed, description, photo_path, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'saved', 1, NULL, NULL, ?, ?)`,
          [PREFIX + newId(), day, at.toISOString(), p.slot, f.name, servings, f.m.kcal, f.m.protein_g, f.m.carbs_g,
            f.m.fat_g, f.m.fiber_g, ids[p.food], stamp, stamp],
        );
      }
    }
  });
  notifyDataChanged();
}

export async function removeSampleData(db: Db): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync(`DELETE FROM log_entry WHERE id LIKE '${PREFIX}%'`, []);
    await db.runAsync(`DELETE FROM saved_food WHERE id LIKE '${PREFIX}%'`, []);
  });
  notifyDataChanged();
}
