import { activeTargets, planTargetSave } from '../targets';

const sets = [
  { id: 'a', effective_from: '2026-10-01', kcal: 1800 },
  { id: 'c', effective_from: '2026-12-20', kcal: 2200 },
  { id: 'b', effective_from: '2026-11-22', kcal: 2000 },
];

describe('effective-dated targets', () => {
  it('uses the latest set on or before the day', () => {
    expect(activeTargets('2026-11-21', sets)?.id).toBe('a');
    expect(activeTargets('2026-11-22', sets)?.id).toBe('b');
    expect(activeTargets('2026-12-19', sets)?.id).toBe('b');
    expect(activeTargets('2026-12-20', sets)?.id).toBe('c');
    expect(activeTargets('2027-06-01', sets)?.id).toBe('c');
  });

  it('has no target before the first set', () => {
    expect(activeTargets('2026-09-30', sets)).toBeNull();
    expect(activeTargets('2026-12-15', [])).toBeNull();
  });
});

describe('saving targets never rewrites the past', () => {
  it('adds a new set from today when today has none', () => {
    expect(planTargetSave('2026-12-15', sets)).toEqual({ kind: 'insert', effective_from: '2026-12-15' });
  });

  it("updates today's set when it already exists", () => {
    expect(planTargetSave('2026-11-22', sets)).toEqual({ kind: 'update', id: 'b' });
  });
});
