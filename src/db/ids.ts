import { randomUUID } from 'expo-crypto';

/** Random UUID for every row, so a later backup or sync never needs an id rewrite. */
export function newId(): string {
  return randomUUID();
}
