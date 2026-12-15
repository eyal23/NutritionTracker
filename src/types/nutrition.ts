/**
 * Core domain types, matching the agreed data model (see the architecture page).
 *
 * Macros are always per ONE serving. A log entry keeps its own copy, so editing
 * a saved food or a target never changes an old day.
 */

/** A logical day as YYYY-MM-DD. Days start at 04:00 local time (see domain/day.ts). */
export type Day = string;

/** ISO 8601 timestamp, e.g. "2026-12-15T08:30:00.000Z". */
export type Timestamp = string;

export const NUTRIENTS = ['kcal', 'protein_g', 'carbs_g', 'fat_g', 'fiber_g'] as const;
export type Nutrient = (typeof NUTRIENTS)[number];

export type Macros = Record<Nutrient, number>;

export const SLOTS = ['breakfast', 'lunch', 'dinner', 'snack', 'pre_workout', 'post_workout'] as const;
export type Slot = (typeof SLOTS)[number];

export const ENTRY_SOURCES = ['saved', 'custom_manual', 'custom_ai'] as const;
export type EntrySource = (typeof ENTRY_SOURCES)[number];

export interface SavedFood extends Macros {
  id: string;
  name: string;
  /** What one serving means, e.g. "1 scoop" or "100 g". */
  serving_label: string | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface LogEntry extends Macros {
  id: string;
  /** Logical day, fixed when logged (after-midnight rule applied). */
  day: Day;
  /** Real time of logging, used for Recents and the slot guess. */
  logged_at: Timestamp;
  slot: Slot;
  /** Copied at log time. */
  name: string;
  /** 1 for custom foods. Totals are per-serving macros times servings. */
  servings: number;
  saved_food_id: string | null;
  source: EntrySource;
  /** False while an AI estimate is unconfirmed. */
  confirmed: boolean;
  description: string | null;
  photo_path: string | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export type EstimateConfidence = 'low' | 'medium' | 'high';

export interface AiEstimate extends Macros {
  id: string;
  entry_id: string;
  assumed_portion: string | null;
  notes: string | null;
  confidence: EstimateConfidence | null;
  model: string | null;
  created_at: Timestamp;
}

export interface TargetSet extends Macros {
  id: string;
  /** A day uses the latest set whose effective_from is on or before it. */
  effective_from: Day;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface WeightEntry {
  day: Day;
  kg: number;
  created_at: Timestamp;
  updated_at: Timestamp;
}
