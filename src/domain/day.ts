import type { Day } from '@/types/nutrition';

/** A new logical day starts at this local hour. Entries before it belong to the previous day. */
export const DAY_START_HOUR = 4;

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isDay(value: string): value is Day {
  const m = DAY_RE.exec(value);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return formatUtc(d) === value;
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function formatUtc(d: Date): Day {
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** Parse a Day to a UTC-midnight Date. Day arithmetic happens in UTC so DST never shifts it. */
function parseDay(day: Day): Date {
  const m = DAY_RE.exec(day);
  if (!m || !isDay(day)) throw new Error(`Invalid day: ${day}`);
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
}

/** Calendar date of a moment in the phone's local time, ignoring the 04:00 rule. */
export function calendarDay(at: Date): Day {
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;
}

/**
 * The logical day a moment belongs to: before 04:00 local time counts as the
 * previous day, so a late snack at 01:30 lands on the evening it belongs to.
 */
export function logicalDay(at: Date): Day {
  const cal = calendarDay(at);
  return at.getHours() < DAY_START_HOUR ? addDays(cal, -1) : cal;
}

export function addDays(day: Day, n: number): Day {
  const d = parseDay(day);
  d.setUTCDate(d.getUTCDate() + n);
  return formatUtc(d);
}

/** Whole days from `from` to `to` (positive when `to` is later). */
export function daysBetween(from: Day, to: Day): number {
  return Math.round((parseDay(to).getTime() - parseDay(from).getTime()) / 86_400_000);
}

/** 0 = Sunday … 6 = Saturday. */
export function weekday(day: Day): number {
  return parseDay(day).getUTCDay();
}

/** Weeks run Sunday to Saturday. Returns the Sunday on or before `day`. */
export function weekStart(day: Day): Day {
  return addDays(day, -weekday(day));
}

/** Inclusive list of days from `from` to `to`. Empty when `to` is before `from`. */
export function dayRange(from: Day, to: Day): Day[] {
  const n = daysBetween(from, to);
  const out: Day[] = [];
  for (let i = 0; i <= n; i++) out.push(addDays(from, i));
  return out;
}
