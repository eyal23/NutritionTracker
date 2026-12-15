import { migrate } from '@/db/migrations';
import { openNodeDb, type NodeDb } from '@/db/testing/nodeDb';
import { customEntry, entryFromSavedFood } from '@/domain/entries';

import { subscribeDataChanged } from '../changes';
import { countData, entries, estimates, foods, targets, weights } from '../repositories';
import { addSampleData, removeSampleData } from '../sampleData';

let db: NodeDb;
beforeEach(async () => {
  db = openNodeDb();
  await db.execAsync('PRAGMA foreign_keys = ON');
  await migrate(db);
});
afterEach(() => db.close());

const shakeMacros = { kcal: 130, protein_g: 25, carbs_g: 3, fat_g: 2, fiber_g: 0.5 };
const noon = new Date(2026, 11, 15, 12, 0);

describe('saved foods and entries', () => {
  it('editing a saved food never changes old entries', async () => {
    const food = await foods.create(db, { name: 'Shake', serving_label: '1 scoop', ...shakeMacros });
    const e = await entries.create(db, entryFromSavedFood(food, { servings: 2, slot: 'snack', at: noon }));
    await foods.update(db, food.id, { name: 'Shake v2', ...shakeMacros, kcal: 200 });

    const stored = await entries.get(db, e.id);
    expect(stored).toMatchObject({ name: 'Shake', kcal: 130, servings: 2, confirmed: true, saved_food_id: food.id });
    expect((await foods.get(db, food.id))?.kcal).toBe(200);
  });

  it('deleting a saved food unlinks its entries but keeps them', async () => {
    const food = await foods.create(db, { name: 'Shake', ...shakeMacros });
    const e = await entries.create(db, entryFromSavedFood(food, { servings: 1, slot: 'snack', at: noon }));
    await foods.remove(db, food.id);
    expect(await entries.get(db, e.id)).toMatchObject({ saved_food_id: null, name: 'Shake', kcal: 130 });
  });

  it('counts how often each saved food was used', async () => {
    const food = await foods.create(db, { name: 'Shake', ...shakeMacros });
    for (let i = 0; i < 3; i++) await entries.create(db, entryFromSavedFood(food, { servings: 1, slot: 'snack', at: noon }));
    expect(await foods.usageCounts(db)).toEqual({ [food.id]: 3 });
  });

  it('stores the logical day and lists by day', async () => {
    const late = new Date(2026, 11, 16, 1, 30);
    await entries.create(db, customEntry({ name: 'Late snack', macros: shakeMacros }, { slot: 'snack', at: late }));
    expect(await entries.listForDay(db, '2026-12-15')).toHaveLength(1);
    expect(await entries.listForDay(db, '2026-12-16')).toHaveLength(0);
  });

  it('round-trips unconfirmed estimates and their AI numbers', async () => {
    const e = await entries.create(db, {
      ...customEntry({ name: 'Pasta', macros: shakeMacros }, { slot: 'dinner', at: noon }),
      source: 'custom_ai',
      confirmed: false,
    });
    await estimates.create(db, { entry_id: e.id, ...shakeMacros, assumed_portion: '1 plate', notes: null, confidence: 'medium', model: 'm' });
    expect((await entries.get(db, e.id))?.confirmed).toBe(false);
    await entries.update(db, e.id, { confirmed: true, kcal: 150 });
    expect(await entries.get(db, e.id)).toMatchObject({ confirmed: true, kcal: 150 });
    expect((await estimates.listForEntry(db, e.id))[0].kcal).toBe(130); // original estimate kept

    await entries.remove(db, e.id);
    expect(await estimates.listForEntry(db, e.id)).toHaveLength(0); // cascades
  });

  it('notifies listeners after writes', async () => {
    const seen: string[] = [];
    const off = subscribeDataChanged((t) => seen.push(t));
    await foods.create(db, { name: 'Shake', ...shakeMacros });
    off();
    expect(seen).toEqual(['saved_food']);
  });
});

describe('targets', () => {
  it('saving adds a set from today and leaves earlier days alone', async () => {
    await targets.save(db, '2026-12-15', { kcal: 2200, protein_g: 170, carbs_g: 230, fat_g: 60, fiber_g: 30 });
    const sets = await targets.list(db);
    expect(sets.map((s) => [s.effective_from, s.kcal])).toEqual([
      ['2026-11-22', 2000],
      ['2026-12-15', 2200],
    ]);
  });

  it('saving twice on the same day updates that set', async () => {
    await targets.save(db, '2026-12-15', { kcal: 2200, protein_g: 170, carbs_g: 230, fat_g: 60, fiber_g: 30 });
    await targets.save(db, '2026-12-15', { kcal: 2100, protein_g: 170, carbs_g: 230, fat_g: 60, fiber_g: 30 });
    const sets = await targets.list(db);
    expect(sets).toHaveLength(2);
    expect(sets[1].kcal).toBe(2100);
  });
});

describe('weights', () => {
  it('keeps one point per day', async () => {
    await weights.upsert(db, '2026-12-15', 83.2);
    await weights.upsert(db, '2026-12-15', 82.9);
    expect((await weights.list(db)).map((w) => w.kg)).toEqual([82.9]);
    await expect(weights.upsert(db, '2026-12-15', 0)).rejects.toThrow();
  });
});

describe('sample data', () => {
  it('can be added and removed without touching real rows', async () => {
    const real = await foods.create(db, { name: 'Real food', ...shakeMacros });
    await entries.create(db, entryFromSavedFood(real, { servings: 1, slot: 'snack', at: noon }));
    await addSampleData(db, 28, noon);
    const withSample = await countData(db);
    expect(withSample.entries).toBeGreaterThan(100);
    expect(withSample.foods).toBe(6);
    await removeSampleData(db);
    expect(await countData(db)).toMatchObject({ entries: 1, foods: 1, targetSets: 1, weights: 0 });
  });
});
