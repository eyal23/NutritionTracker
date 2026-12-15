import type { Day, Macros, TargetSet } from '@/types/nutrition';

/** Starting targets (agreed 2026-12-15). */
export const DEFAULT_TARGETS: Macros = { kcal: 2000, protein_g: 170, carbs_g: 195, fat_g: 60, fiber_g: 30 };

/** Effective date of the starting set: when the current targets began (2026-11-22). */
export const DEFAULT_TARGETS_FROM: Day = '2026-11-22';

/** The target set that applies to a day: the latest one effective on or before it. */
export function activeTargets<T extends Pick<TargetSet, 'effective_from'>>(day: Day, sets: T[]): T | null {
  let best: T | null = null;
  for (const s of sets) {
    if (s.effective_from <= day && (!best || s.effective_from > best.effective_from)) best = s;
  }
  return best;
}

/** The set currently shown on the Targets screen. */
export function currentTargets<T extends Pick<TargetSet, 'effective_from'>>(today: Day, sets: T[]): T | null {
  return activeTargets(today, sets);
}

export type TargetSavePlan = { kind: 'update'; id: string } | { kind: 'insert'; effective_from: Day };

/**
 * Saving targets never rewrites the past: it updates today's set if one
 * already exists, otherwise starts a new set from today.
 */
export function planTargetSave(today: Day, sets: Pick<TargetSet, 'id' | 'effective_from'>[]): TargetSavePlan {
  const sameDay = sets.find((s) => s.effective_from === today);
  return sameDay ? { kind: 'update', id: sameDay.id } : { kind: 'insert', effective_from: today };
}
