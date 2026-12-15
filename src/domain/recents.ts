import type { LogEntry } from '@/types/nutrition';

export const RECENTS_LIMIT = 20;

type RecentSource = Pick<
  LogEntry,
  'id' | 'name' | 'logged_at' | 'saved_food_id' | 'source' | 'confirmed' | 'servings' | 'slot' | 'kcal' | 'protein_g' | 'carbs_g' | 'fat_g' | 'fiber_g'
>;

/**
 * Key that folds repeats together: the same saved food, or for custom foods
 * the same name (case and spacing ignored) with the same per-serving macros.
 */
export function recentKey(e: RecentSource): string {
  if (e.saved_food_id) return `food:${e.saved_food_id}`;
  const name = e.name.trim().replace(/\s+/g, ' ').toLowerCase();
  return `custom:${name}|${e.kcal}|${e.protein_g}|${e.carbs_g}|${e.fat_g}|${e.fiber_g}`;
}

/**
 * The most recent distinct foods, newest first, including custom one-offs.
 * Each item is the latest entry for its key, so tapping it pre-fills that
 * entry's numbers. An unconfirmed estimate stays unconfirmed when re-logged.
 */
export function recents<T extends RecentSource>(entries: T[], limit = RECENTS_LIMIT): T[] {
  const sorted = [...entries].sort((a, b) => (a.logged_at < b.logged_at ? 1 : a.logged_at > b.logged_at ? -1 : 0));
  const seen = new Set<string>();
  const out: T[] = [];
  for (const e of sorted) {
    const key = recentKey(e);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(e);
    if (out.length >= limit) break;
  }
  return out;
}
