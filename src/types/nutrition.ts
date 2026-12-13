/**
 * Core domain types.
 *
 * PLACEHOLDER: these are generic starting shapes. They will be reshaped to
 * match the owner's existing logging format before any feature work.
 */

/** ISO calendar date in the user's local time zone, e.g. "2026-12-13". */
export type LocalDate = string;

export interface Macros {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export interface FoodItem {
  id: string;
  name: string;
  /** Free-text quantity as the user said it, e.g. "2 eggs" or "150 g". */
  quantity?: string;
  macros: Macros;
}

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface Meal {
  id: string;
  date: LocalDate;
  /** ISO timestamp of when the meal was eaten. */
  eatenAt: string;
  slot?: MealSlot;
  /** What the user typed or said, kept so AI estimates can be re-run. */
  rawInput?: string;
  items: FoodItem[];
  /** Where the numbers came from. */
  source: 'manual' | 'ai-text' | 'ai-photo';
  createdAt: string;
  updatedAt: string;
}

export interface DailyTotals {
  date: LocalDate;
  totals: Macros;
  mealCount: number;
}

export interface DailyTargets {
  macros: Macros;
}
