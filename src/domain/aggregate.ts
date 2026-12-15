import { NUTRIENTS, type Day, type Macros, type TargetSet } from '@/types/nutrition';

import { activeTargets } from './targets';
import { weekStart } from './day';
import { pickMacros, sumMacros, scaleMacros, ZERO_MACROS } from './macros';
import { entryTotals } from './entries';

export interface DayTotals {
  day: Day;
  totals: Macros;
  entryCount: number;
}

/** Group entries into per-day totals. Days without entries are not returned. */
export function totalsByDay(entries: (Macros & { day: Day; servings: number })[]): DayTotals[] {
  const map = new Map<Day, DayTotals>();
  for (const e of entries) {
    const row = map.get(e.day) ?? { day: e.day, totals: { ...ZERO_MACROS }, entryCount: 0 };
    row.totals = sumMacros([row.totals, entryTotals(e)]);
    row.entryCount += 1;
    map.set(e.day, row);
  }
  return [...map.values()].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
}

export interface WeekTrend {
  /** Sunday that starts the week. */
  weekStart: Day;
  loggedDays: number;
  /** Average per logged day. Days with nothing logged are left out. */
  avgTotals: Macros;
  /** Average target over the same logged days (days without a target are skipped). Null if none. */
  avgTargets: Macros | null;
}

/** Weekly averages, Sunday to Saturday, over logged days only. */
export function weeklyTrend(days: DayTotals[], targetSets: (Macros & Pick<TargetSet, 'effective_from'>)[]): WeekTrend[] {
  const weeks = new Map<Day, DayTotals[]>();
  for (const d of days) {
    if (d.entryCount === 0) continue;
    const ws = weekStart(d.day);
    const list = weeks.get(ws) ?? [];
    list.push(d);
    weeks.set(ws, list);
  }
  return [...weeks.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([ws, list]) => {
      const targets = list
        .map((d) => activeTargets(d.day, targetSets))
        .filter((t): t is NonNullable<typeof t> => t !== null)
        .map(pickMacros);
      return {
        weekStart: ws,
        loggedDays: list.length,
        avgTotals: scaleMacros(sumMacros(list.map((d) => d.totals)), 1 / list.length),
        avgTargets: targets.length ? scaleMacros(sumMacros(targets), 1 / targets.length) : null,
      };
    });
}

/** Round each nutrient for display: kcal to whole numbers, grams to one decimal. */
export function roundMacros(m: Macros): Macros {
  const out = { ...ZERO_MACROS };
  for (const n of NUTRIENTS) out[n] = n === 'kcal' ? Math.round(m[n]) : Math.round(m[n] * 10) / 10;
  return out;
}
