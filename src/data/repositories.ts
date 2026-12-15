import { newId } from '@/db/ids';
import type { BindValue, Db } from '@/db/types';
import type { NewLogEntry } from '@/domain/entries';
import { assertValidMacros, assertValidServings, pickMacros } from '@/domain/macros';
import { planTargetSave } from '@/domain/targets';
import { isDay } from '@/domain/day';
import type { AiEstimate, Day, LogEntry, Macros, SavedFood, TargetSet, WeightEntry } from '@/types/nutrition';

import { notifyDataChanged } from './changes';

const nowIso = () => new Date().toISOString();

const MACRO_COLS = 'kcal, protein_g, carbs_g, fat_g, fiber_g';
const macroValues = (m: Macros): BindValue[] => [m.kcal, m.protein_g, m.carbs_g, m.fat_g, m.fiber_g];

function assertDay(day: Day): void {
  if (!isDay(day)) throw new Error(`Invalid day: ${day}`);
}

// ---------- saved_food ----------

export const foods = {
  async list(db: Db): Promise<SavedFood[]> {
    return db.getAllAsync<SavedFood>('SELECT * FROM saved_food ORDER BY name COLLATE NOCASE', []);
  },

  async get(db: Db, id: string): Promise<SavedFood | null> {
    return db.getFirstAsync<SavedFood>('SELECT * FROM saved_food WHERE id = ?', [id]);
  },

  async create(db: Db, input: { name: string; serving_label?: string | null } & Macros): Promise<SavedFood> {
    const name = input.name.trim();
    if (!name) throw new Error('Name is required');
    assertValidMacros(input);
    const now = nowIso();
    const food: SavedFood = {
      id: newId(),
      name,
      serving_label: input.serving_label?.trim() || null,
      ...pickMacros(input),
      created_at: now,
      updated_at: now,
    };
    await db.runAsync(
      `INSERT INTO saved_food (id, name, serving_label, ${MACRO_COLS}, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [food.id, food.name, food.serving_label, ...macroValues(food), now, now],
    );
    notifyDataChanged('saved_food');
    return food;
  },

  /** Editing a saved food changes only the food. Old log entries keep their own copy. */
  async update(db: Db, id: string, input: { name: string; serving_label?: string | null } & Macros): Promise<void> {
    const name = input.name.trim();
    if (!name) throw new Error('Name is required');
    assertValidMacros(input);
    await db.runAsync(
      `UPDATE saved_food SET name = ?, serving_label = ?, kcal = ?, protein_g = ?, carbs_g = ?, fat_g = ?, fiber_g = ?, updated_at = ?
       WHERE id = ?`,
      [name, input.serving_label?.trim() || null, ...macroValues(input), nowIso(), id],
    );
    notifyDataChanged('saved_food');
  },

  /** Deleting a saved food unlinks its old entries (ON DELETE SET NULL); they keep their copy. */
  async remove(db: Db, id: string): Promise<void> {
    await db.runAsync('DELETE FROM saved_food WHERE id = ?', [id]);
    notifyDataChanged('saved_food');
  },

  /** How often each saved food was logged, for the "frequency" sort. Counted, never stored. */
  async usageCounts(db: Db): Promise<Record<string, number>> {
    const rows = await db.getAllAsync<{ saved_food_id: string; n: number }>(
      'SELECT saved_food_id, COUNT(*) AS n FROM log_entry WHERE saved_food_id IS NOT NULL GROUP BY saved_food_id',
      [],
    );
    return Object.fromEntries(rows.map((r) => [r.saved_food_id, r.n]));
  },
};

// ---------- log_entry ----------

type LogEntryRow = Omit<LogEntry, 'confirmed'> & { confirmed: number };

const toEntry = (r: LogEntryRow): LogEntry => ({ ...r, confirmed: r.confirmed === 1 });

export const entries = {
  async listForDay(db: Db, day: Day): Promise<LogEntry[]> {
    const rows = await db.getAllAsync<LogEntryRow>('SELECT * FROM log_entry WHERE day = ? ORDER BY logged_at', [day]);
    return rows.map(toEntry);
  },

  async listBetween(db: Db, from: Day, to: Day): Promise<LogEntry[]> {
    const rows = await db.getAllAsync<LogEntryRow>(
      'SELECT * FROM log_entry WHERE day BETWEEN ? AND ? ORDER BY day, logged_at',
      [from, to],
    );
    return rows.map(toEntry);
  },

  /** Newest entries by time logged, for Recents (folded in domain/recents). */
  async listRecent(db: Db, limit = 200): Promise<LogEntry[]> {
    const rows = await db.getAllAsync<LogEntryRow>('SELECT * FROM log_entry ORDER BY logged_at DESC LIMIT ?', [limit]);
    return rows.map(toEntry);
  },

  async get(db: Db, id: string): Promise<LogEntry | null> {
    const row = await db.getFirstAsync<LogEntryRow>('SELECT * FROM log_entry WHERE id = ?', [id]);
    return row ? toEntry(row) : null;
  },

  async create(db: Db, input: NewLogEntry): Promise<LogEntry> {
    assertDay(input.day);
    assertValidMacros(input);
    assertValidServings(input.servings);
    const now = nowIso();
    const entry: LogEntry = { ...input, id: newId(), created_at: now, updated_at: now };
    await db.runAsync(
      `INSERT INTO log_entry (id, day, logged_at, slot, name, servings, ${MACRO_COLS},
         saved_food_id, source, confirmed, description, photo_path, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        entry.id, entry.day, entry.logged_at, entry.slot, entry.name, entry.servings, ...macroValues(entry),
        entry.saved_food_id, entry.source, entry.confirmed ? 1 : 0, entry.description, entry.photo_path,
        now, now,
      ],
    );
    notifyDataChanged('log_entry');
    return entry;
  },

  /** Edit an entry: day, slot, name, servings, macros or confirmation. */
  async update(
    db: Db,
    id: string,
    patch: Partial<Pick<LogEntry, 'day' | 'slot' | 'name' | 'servings' | 'confirmed' | 'saved_food_id' | keyof Macros>>,
  ): Promise<void> {
    const current = await entries.get(db, id);
    if (!current) throw new Error(`Entry not found: ${id}`);
    const next = { ...current, ...patch };
    assertDay(next.day);
    assertValidMacros(next);
    assertValidServings(next.servings);
    await db.runAsync(
      `UPDATE log_entry SET day = ?, slot = ?, name = ?, servings = ?, kcal = ?, protein_g = ?, carbs_g = ?, fat_g = ?, fiber_g = ?,
         confirmed = ?, saved_food_id = ?, updated_at = ?
       WHERE id = ?`,
      [next.day, next.slot, next.name.trim(), next.servings, ...macroValues(next), next.confirmed ? 1 : 0, next.saved_food_id, nowIso(), id],
    );
    notifyDataChanged('log_entry');
  },

  async remove(db: Db, id: string): Promise<void> {
    await db.runAsync('DELETE FROM log_entry WHERE id = ?', [id]);
    notifyDataChanged('log_entry');
  },
};

// ---------- ai_estimate ----------

export const estimates = {
  async create(db: Db, input: Omit<AiEstimate, 'id' | 'created_at'>): Promise<AiEstimate> {
    assertValidMacros(input);
    const est: AiEstimate = { ...input, id: newId(), created_at: nowIso() };
    await db.runAsync(
      `INSERT INTO ai_estimate (id, entry_id, ${MACRO_COLS}, assumed_portion, notes, confidence, model, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [est.id, est.entry_id, ...macroValues(est), est.assumed_portion, est.notes, est.confidence, est.model, est.created_at],
    );
    notifyDataChanged('ai_estimate');
    return est;
  },

  async listForEntry(db: Db, entryId: string): Promise<AiEstimate[]> {
    return db.getAllAsync<AiEstimate>('SELECT * FROM ai_estimate WHERE entry_id = ? ORDER BY created_at', [entryId]);
  },
};

// ---------- target_set ----------

export const targets = {
  async list(db: Db): Promise<TargetSet[]> {
    return db.getAllAsync<TargetSet>('SELECT * FROM target_set ORDER BY effective_from', []);
  },

  /**
   * Save targets from the Targets screen. Updates today's set if it exists,
   * otherwise adds a new set from today, so past days keep their targets.
   */
  async save(db: Db, today: Day, macros: Macros): Promise<void> {
    assertDay(today);
    assertValidMacros(macros);
    const plan = planTargetSave(today, await targets.list(db));
    const now = nowIso();
    if (plan.kind === 'update') {
      await db.runAsync(
        'UPDATE target_set SET kcal = ?, protein_g = ?, carbs_g = ?, fat_g = ?, fiber_g = ?, updated_at = ? WHERE id = ?',
        [...macroValues(macros), now, plan.id],
      );
    } else {
      await db.runAsync(
        `INSERT INTO target_set (id, effective_from, ${MACRO_COLS}, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [newId(), plan.effective_from, ...macroValues(macros), now, now],
      );
    }
    notifyDataChanged('target_set');
  },
};

// ---------- weight_entry ----------

export const weights = {
  async list(db: Db): Promise<WeightEntry[]> {
    return db.getAllAsync<WeightEntry>('SELECT * FROM weight_entry ORDER BY day', []);
  },

  /** One point per day: saving again on the same day replaces it. */
  async upsert(db: Db, day: Day, kg: number): Promise<void> {
    assertDay(day);
    if (!(kg > 0) || !Number.isFinite(kg)) throw new Error(`Invalid weight: ${kg}`);
    const now = nowIso();
    await db.runAsync(
      `INSERT INTO weight_entry (day, kg, created_at, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(day) DO UPDATE SET kg = excluded.kg, updated_at = excluded.updated_at`,
      [day, kg, now, now],
    );
    notifyDataChanged('weight_entry');
  },

  async remove(db: Db, day: Day): Promise<void> {
    await db.runAsync('DELETE FROM weight_entry WHERE day = ?', [day]);
    notifyDataChanged('weight_entry');
  },
};

// ---------- whole database ----------

export interface DataCounts {
  entries: number;
  foods: number;
  targetSets: number;
  weights: number;
  firstDay: Day | null;
  lastDay: Day | null;
}

/** Row counts, shown before a restore so you can see what the file holds. */
export async function countData(db: Db): Promise<DataCounts> {
  const row = await db.getFirstAsync<{
    entries: number; foods: number; targetSets: number; weights: number; firstDay: Day | null; lastDay: Day | null;
  }>(
    `SELECT (SELECT COUNT(*) FROM log_entry) AS entries,
            (SELECT COUNT(*) FROM saved_food) AS foods,
            (SELECT COUNT(*) FROM target_set) AS targetSets,
            (SELECT COUNT(*) FROM weight_entry) AS weights,
            (SELECT MIN(day) FROM log_entry) AS firstDay,
            (SELECT MAX(day) FROM log_entry) AS lastDay`,
    [],
  );
  return row ?? { entries: 0, foods: 0, targetSets: 0, weights: 0, firstDay: null, lastDay: null };
}
