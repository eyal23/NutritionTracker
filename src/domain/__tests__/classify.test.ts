import { classify, dayStatus } from '../classify';

const targets = { kcal: 2000, protein_g: 170, carbs_g: 195, fat_g: 60, fiber_g: 30 };

describe('10% margin', () => {
  it.each([
    [1799, 'under'],
    [1800, 'within'], // exactly 90%
    [2000, 'within'],
    [2200, 'within'], // exactly 110%
    [2201, 'over'],
    [0, 'under'],
  ])('%i of 2000 kcal is %s', (total, expected) => {
    expect(classify(total, 2000)).toBe(expected);
  });

  it('handles awkward decimals at the edges', () => {
    expect(classify(153, 170)).toBe('within'); // 0.9 exactly
    expect(classify(187, 170)).toBe('within'); // 1.1 exactly
    expect(classify(66, 60)).toBe('within');
    expect(classify(66.1, 60)).toBe('over');
  });

  it('returns null without a usable target', () => {
    expect(classify(100, null)).toBeNull();
    expect(classify(100, 0)).toBeNull();
  });
});

describe('dayStatus (calendar colour and dots)', () => {
  it('colours the day by kcal and adds dots for other nutrients outside the margin', () => {
    const s = dayStatus({ kcal: 2100, protein_g: 120, carbs_g: 260, fat_g: 62, fiber_g: 28 }, targets, true);
    expect(s.color).toBe('within');
    expect(s.dots).toEqual([
      { nutrient: 'protein_g', closeness: 'under' },
      { nutrient: 'carbs_g', closeness: 'over' },
    ]);
    expect(s.each.fat_g).toBe('within');
  });

  it('leaves days with nothing logged blank, not under', () => {
    const s = dayStatus({ kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0 }, targets, false);
    expect(s.color).toBe('empty');
    expect(s.dots).toEqual([]);
    expect(s.each.kcal).toBeNull();
  });

  it('marks days without a target', () => {
    expect(dayStatus({ ...targets }, null, true).color).toBe('no_target');
  });
});
