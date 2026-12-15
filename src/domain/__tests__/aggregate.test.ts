import { roundMacros, totalsByDay, weeklyTrend } from '../aggregate';

const m = (kcal: number) => ({ kcal, protein_g: kcal / 10, carbs_g: 0, fat_g: 0, fiber_g: 0 });

describe('totalsByDay', () => {
  it('groups entries per day, applying servings', () => {
    const rows = totalsByDay([
      { day: '2026-12-15', servings: 2, ...m(100) },
      { day: '2026-12-14', servings: 1, ...m(500) },
      { day: '2026-12-15', servings: 1, ...m(300) },
    ]);
    expect(rows.map((r) => [r.day, r.totals.kcal, r.entryCount])).toEqual([
      ['2026-12-14', 500, 1],
      ['2026-12-15', 500, 2],
    ]);
  });
});

describe('weeklyTrend', () => {
  const sets = [
    { effective_from: '2026-11-22', ...m(2000) },
    { effective_from: '2026-12-16', ...m(2400) },
  ];

  it('averages logged days per Sunday-to-Saturday week, skipping empty days', () => {
    const days = [
      { day: '2026-12-13', totals: m(1800), entryCount: 3 }, // Sun
      { day: '2026-12-15', totals: m(2200), entryCount: 4 }, // Tue
      { day: '2026-12-17', totals: m(2400), entryCount: 2 }, // Thu, new targets
      { day: '2026-12-18', totals: m(0), entryCount: 0 }, // nothing logged
      { day: '2026-12-20', totals: m(2000), entryCount: 1 }, // next Sunday
    ];
    const weeks = weeklyTrend(days, sets);
    expect(weeks.map((w) => w.weekStart)).toEqual(['2026-12-13', '2026-12-20']);
    expect(weeks[0].loggedDays).toBe(3);
    expect(weeks[0].avgTotals.kcal).toBeCloseTo(2133.33, 1);
    expect(weeks[0].avgTargets?.kcal).toBeCloseTo((2000 + 2000 + 2400) / 3, 5);
    expect(weeks[1].avgTotals.kcal).toBe(2000);
  });

  it('has no target average when no day has a target', () => {
    const w = weeklyTrend([{ day: '2026-01-01', totals: m(100), entryCount: 1 }], sets);
    expect(w[0].avgTargets).toBeNull();
  });
});

describe('roundMacros', () => {
  it('rounds kcal to whole numbers and grams to one decimal', () => {
    expect(roundMacros({ kcal: 1999.6, protein_g: 12.345, carbs_g: 0.04, fat_g: 1.25, fiber_g: 3 })).toEqual({
      kcal: 2000,
      protein_g: 12.3,
      carbs_g: 0,
      fat_g: 1.3,
      fiber_g: 3,
    });
  });
});
