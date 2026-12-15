import type { LogEntry } from '@/types/nutrition';

import { recents } from '../recents';

let n = 0;
function entry(p: Partial<LogEntry>): LogEntry {
  n++;
  return {
    id: `e${n}`,
    day: '2026-12-15',
    logged_at: `2026-12-15T${String(n).padStart(2, '0')}:00:00.000Z`,
    slot: 'snack',
    name: 'Thing',
    servings: 1,
    kcal: 100,
    protein_g: 1,
    carbs_g: 1,
    fat_g: 1,
    fiber_g: 1,
    saved_food_id: null,
    source: 'custom_manual',
    confirmed: true,
    description: null,
    photo_path: null,
    created_at: '',
    updated_at: '',
    ...p,
  };
}

describe('recents', () => {
  beforeEach(() => {
    n = 0;
  });

  it('lists newest first and folds repeats of the same saved food', () => {
    const a1 = entry({ saved_food_id: 'shake', name: 'Shake', servings: 1 });
    const b = entry({ saved_food_id: 'yogurt', name: 'Yogurt' });
    const a2 = entry({ saved_food_id: 'shake', name: 'Shake', servings: 2 });
    const out = recents([a1, b, a2]);
    expect(out.map((e) => e.id)).toEqual([a2.id, b.id]);
    expect(out[0].servings).toBe(2); // pre-fills the latest numbers
  });

  it('includes custom one-offs and folds them by name and macros', () => {
    const c1 = entry({ name: 'Shakshuka', kcal: 520 });
    const c2 = entry({ name: ' shakshuka  ', kcal: 520 });
    const c3 = entry({ name: 'Shakshuka', kcal: 600 }); // different macros: separate
    expect(recents([c1, c2, c3]).map((e) => e.id)).toEqual([c3.id, c2.id]);
  });

  it('keeps an unconfirmed estimate unconfirmed', () => {
    const est = entry({ name: 'Pasta', source: 'custom_ai', confirmed: false });
    expect(recents([est])[0].confirmed).toBe(false);
  });

  it('caps the list at 20', () => {
    const many = Array.from({ length: 30 }, (_, i) => entry({ name: `Food ${i}` }));
    const out = recents(many);
    expect(out).toHaveLength(20);
    expect(out[0].name).toBe('Food 29');
  });
});
