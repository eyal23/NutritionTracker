import { NUTRIENTS, type Macros } from '@/types/nutrition';

export const ZERO_MACROS: Macros = { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0 };

export function pickMacros(source: Macros): Macros {
  return {
    kcal: source.kcal,
    protein_g: source.protein_g,
    carbs_g: source.carbs_g,
    fat_g: source.fat_g,
    fiber_g: source.fiber_g,
  };
}

export function addMacros(a: Macros, b: Macros): Macros {
  const out = { ...ZERO_MACROS };
  for (const n of NUTRIENTS) out[n] = a[n] + b[n];
  return out;
}

export function scaleMacros(m: Macros, factor: number): Macros {
  const out = { ...ZERO_MACROS };
  for (const n of NUTRIENTS) out[n] = m[n] * factor;
  return out;
}

export function sumMacros(list: Macros[]): Macros {
  return list.reduce(addMacros, ZERO_MACROS);
}

/** Throws when any value is missing, negative or not a finite number. */
export function assertValidMacros(m: Macros): void {
  for (const n of NUTRIENTS) {
    const v = m[n];
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) {
      throw new Error(`Invalid ${n}: ${String(v)}`);
    }
  }
}

export function assertValidServings(servings: number): void {
  if (typeof servings !== 'number' || !Number.isFinite(servings) || servings <= 0) {
    throw new Error(`Invalid servings: ${String(servings)}`);
  }
}
