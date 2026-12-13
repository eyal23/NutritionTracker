import AsyncStorage from '@react-native-async-storage/async-storage';

import type { LocalDate, Meal } from '@/types/nutrition';

/**
 * Storage boundary. Screens talk to this interface only, so the backing store
 * (AsyncStorage today, likely SQLite or a synced backend later) can change
 * without touching UI code.
 */
export interface MealRepository {
  listByDate(date: LocalDate): Promise<Meal[]>;
  save(meal: Meal): Promise<void>;
  remove(id: string): Promise<void>;
}

const KEY_PREFIX = 'meals:';

/** Simple local implementation: one AsyncStorage key per day. */
export class AsyncStorageMealRepository implements MealRepository {
  async listByDate(date: LocalDate): Promise<Meal[]> {
    const raw = await AsyncStorage.getItem(KEY_PREFIX + date);
    return raw ? (JSON.parse(raw) as Meal[]) : [];
  }

  async save(meal: Meal): Promise<void> {
    const meals = await this.listByDate(meal.date);
    const next = [...meals.filter((m) => m.id !== meal.id), meal];
    await AsyncStorage.setItem(KEY_PREFIX + meal.date, JSON.stringify(next));
  }

  async remove(id: string): Promise<void> {
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(KEY_PREFIX));
    for (const key of keys) {
      const raw = await AsyncStorage.getItem(key);
      if (!raw) continue;
      const meals = JSON.parse(raw) as Meal[];
      const next = meals.filter((m) => m.id !== id);
      if (next.length !== meals.length) {
        await AsyncStorage.setItem(key, JSON.stringify(next));
        return;
      }
    }
  }
}

export const mealRepository: MealRepository = new AsyncStorageMealRepository();
