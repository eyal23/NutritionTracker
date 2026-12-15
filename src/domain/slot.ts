import type { Slot } from '@/types/nutrition';

import { DAY_START_HOUR } from './day';

const BREAKFAST_FROM = DAY_START_HOUR * 60; // 04:00
const LUNCH_FROM = 11 * 60 + 30; // 11:30
const DINNER_FROM = 17 * 60; // 17:00, until 04:00

/**
 * Best-effort default slot from the local time of logging. Always changeable
 * before saving. Snack, pre-workout and post-workout are never guessed.
 */
export function guessSlot(at: Date): Slot {
  const minutes = at.getHours() * 60 + at.getMinutes();
  if (minutes >= BREAKFAST_FROM && minutes < LUNCH_FROM) return 'breakfast';
  if (minutes >= LUNCH_FROM && minutes < DINNER_FROM) return 'lunch';
  return 'dinner';
}
