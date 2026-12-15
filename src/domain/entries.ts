import type { Day, LogEntry, Macros, SavedFood, Slot } from '@/types/nutrition';

import { logicalDay } from './day';
import { assertValidMacros, assertValidServings, pickMacros, scaleMacros, sumMacros } from './macros';

/** The fields a caller supplies to create an entry; ids and timestamps are added by the repository. */
export type NewLogEntry = Omit<LogEntry, 'id' | 'created_at' | 'updated_at'>;

/** Totals of one entry: per-serving macros times servings. */
export function entryTotals(entry: Macros & { servings: number }): Macros {
  return scaleMacros(pickMacros(entry), entry.servings);
}

/** Totals of a list of entries (unconfirmed estimates count too). */
export function totalsOf(entries: (Macros & { servings: number })[]): Macros {
  return sumMacros(entries.map(entryTotals));
}

/**
 * Log a saved food. The entry gets its own copy of the name and per-serving
 * macros, so later edits to the saved food never change this entry.
 */
export function entryFromSavedFood(
  food: SavedFood,
  opts: { servings: number; slot: Slot; at: Date; day?: Day },
): NewLogEntry {
  assertValidServings(opts.servings);
  return {
    ...pickMacros(food),
    day: opts.day ?? logicalDay(opts.at),
    logged_at: opts.at.toISOString(),
    slot: opts.slot,
    name: food.name,
    servings: opts.servings,
    saved_food_id: food.id,
    source: 'saved',
    confirmed: true,
    description: null,
    photo_path: null,
  };
}

/** Log a one-off custom food with macros typed in. Servings default to 1. */
export function customEntry(
  input: { name: string; macros: Macros; servings?: number },
  opts: { slot: Slot; at: Date; day?: Day },
): NewLogEntry {
  const name = input.name.trim();
  if (!name) throw new Error('Name is required');
  assertValidMacros(input.macros);
  const servings = input.servings ?? 1;
  assertValidServings(servings);
  return {
    ...pickMacros(input.macros),
    day: opts.day ?? logicalDay(opts.at),
    logged_at: opts.at.toISOString(),
    slot: opts.slot,
    name,
    servings,
    saved_food_id: null,
    source: 'custom_manual',
    confirmed: true,
    description: null,
    photo_path: null,
  };
}
