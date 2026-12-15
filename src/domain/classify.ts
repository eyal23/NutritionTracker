import { NUTRIENTS, type Macros, type Nutrient } from '@/types/nutrition';

/** Constant margin for every nutrient (agreed 2026-12-15, not a setting). */
export const MARGIN = 0.1;

export type Closeness = 'under' | 'within' | 'over';

const EPS = 1e-9;

/**
 * Below 90% of target is under, above 110% is over, otherwise within.
 * Exactly 90% or 110% counts as within. Returns null when there is no usable target.
 */
export function classify(total: number, target: number | null | undefined): Closeness | null {
  if (target == null || !(target > 0)) return null;
  const ratio = total / target;
  if (ratio < 1 - MARGIN - EPS) return 'under';
  if (ratio > 1 + MARGIN + EPS) return 'over';
  return 'within';
}

export interface DayStatus {
  /** Calendar colour of the day, from kcal only. 'empty' when nothing was logged. */
  color: Closeness | 'empty' | 'no_target';
  /** One dot per other nutrient that is outside its margin. */
  dots: { nutrient: Exclude<Nutrient, 'kcal'>; closeness: 'under' | 'over' }[];
  /** Closeness of every nutrient, for the day screen and History rows. */
  each: Record<Nutrient, Closeness | null>;
}

export function dayStatus(totals: Macros, targets: Macros | null, hasEntries: boolean): DayStatus {
  const each = {} as Record<Nutrient, Closeness | null>;
  for (const n of NUTRIENTS) each[n] = hasEntries && targets ? classify(totals[n], targets[n]) : null;
  if (!hasEntries) return { color: 'empty', dots: [], each };
  if (!targets) return { color: 'no_target', dots: [], each };
  const dots: DayStatus['dots'] = [];
  for (const n of NUTRIENTS) {
    if (n === 'kcal') continue;
    const c = each[n];
    if (c === 'under' || c === 'over') dots.push({ nutrient: n, closeness: c });
  }
  return { color: each.kcal ?? 'no_target', dots, each };
}
