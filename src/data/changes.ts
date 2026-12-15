import { useEffect, useState } from 'react';

/**
 * Tiny change signal: every write calls notifyDataChanged, and screens re-run
 * their queries through useDataVersion. No global state library.
 */
type Listener = (table: string) => void;

const listeners = new Set<Listener>();
let version = 0;

export function notifyDataChanged(table = '*'): void {
  version++;
  for (const l of listeners) l(table);
}

export function subscribeDataChanged(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** A number that changes after any write. Use it as a dependency to reload a query. */
export function useDataVersion(): number {
  const [v, setV] = useState(version);
  useEffect(() => subscribeDataChanged(() => setV(version)), []);
  return v;
}
