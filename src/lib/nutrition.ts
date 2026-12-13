import type { DailyTotals, LocalDate, Macros, Meal } from '@/types/nutrition';

export const ZERO_MACROS: Macros = { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 };

export function addMacros(a: Macros, b: Macros): Macros {
  return {
    calories: a.calories + b.calories,
    proteinG: a.proteinG + b.proteinG,
    carbsG: a.carbsG + b.carbsG,
    fatG: a.fatG + b.fatG,
  };
}

export function mealMacros(meal: Meal): Macros {
  return meal.items.reduce((sum, item) => addMacros(sum, item.macros), ZERO_MACROS);
}

/** Totals are always derived from meals, never stored, so they can't drift. */
export function computeDailyTotals(date: LocalDate, meals: Meal[]): DailyTotals {
  const dayMeals = meals.filter((m) => m.date === date);
  return {
    date,
    totals: dayMeals.reduce((sum, m) => addMacros(sum, mealMacros(m)), ZERO_MACROS),
    mealCount: dayMeals.length,
  };
}

/** Local calendar date (not UTC) as YYYY-MM-DD. */
export function toLocalDate(d: Date = new Date()): LocalDate {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
