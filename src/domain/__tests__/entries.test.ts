import type { SavedFood } from '@/types/nutrition';

import { customEntry, entryFromSavedFood, entryTotals, totalsOf } from '../entries';

const shake: SavedFood = {
  id: 'f1',
  name: 'Protein shake',
  serving_label: '1 scoop',
  kcal: 130,
  protein_g: 25,
  carbs_g: 3,
  fat_g: 2,
  fiber_g: 0.5,
  created_at: '2026-12-01T00:00:00.000Z',
  updated_at: '2026-12-01T00:00:00.000Z',
};

describe('log entries keep their own macro snapshot', () => {
  it('copies name and per-serving macros from the saved food', () => {
    const e = entryFromSavedFood(shake, { servings: 2, slot: 'post_workout', at: new Date(2026, 11, 15, 1, 0) });
    expect(e).toMatchObject({
      name: 'Protein shake',
      kcal: 130,
      protein_g: 25,
      servings: 2,
      saved_food_id: 'f1',
      source: 'saved',
      confirmed: true,
      day: '2026-12-14', // logged at 01:00, belongs to the previous day
    });
  });

  it('is not affected when the saved food changes afterwards', () => {
    const food = { ...shake };
    const e = entryFromSavedFood(food, { servings: 1, slot: 'snack', at: new Date(2026, 11, 15, 12) });
    food.kcal = 999;
    food.name = 'Renamed';
    expect(e.kcal).toBe(130);
    expect(e.name).toBe('Protein shake');
  });

  it('rejects zero or negative servings', () => {
    expect(() => entryFromSavedFood(shake, { servings: 0, slot: 'snack', at: new Date() })).toThrow();
    expect(() => entryFromSavedFood(shake, { servings: -1, slot: 'snack', at: new Date() })).toThrow();
  });
});

describe('custom entries', () => {
  const macros = { kcal: 520, protein_g: 24, carbs_g: 38, fat_g: 30, fiber_g: 6 };

  it('default to one serving and a manual source', () => {
    const e = customEntry({ name: '  Shakshuka ', macros }, { slot: 'lunch', at: new Date(2026, 11, 15, 13) });
    expect(e).toMatchObject({ name: 'Shakshuka', servings: 1, source: 'custom_manual', saved_food_id: null, day: '2026-12-15' });
  });

  it('require a name and valid macros', () => {
    expect(() => customEntry({ name: ' ', macros }, { slot: 'lunch', at: new Date() })).toThrow('Name');
    expect(() => customEntry({ name: 'x', macros: { ...macros, fat_g: -1 } }, { slot: 'lunch', at: new Date() })).toThrow('fat_g');
    expect(() => customEntry({ name: 'x', macros: { ...macros, kcal: NaN } }, { slot: 'lunch', at: new Date() })).toThrow('kcal');
  });
});

describe('totals', () => {
  it('multiply per-serving macros by servings and add up', () => {
    expect(entryTotals({ ...shake, servings: 1.5 })).toEqual({ kcal: 195, protein_g: 37.5, carbs_g: 4.5, fat_g: 3, fiber_g: 0.75 });
    expect(totalsOf([{ ...shake, servings: 1 }, { ...shake, servings: 2 }]).kcal).toBe(390);
    expect(totalsOf([]).kcal).toBe(0);
  });
});
