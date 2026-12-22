// Import-free: scripts/match-order-ids.mjs loads this file through Node's type stripping.

/** Poster URL per ref key; null means the provider has no poster for the record. */
export type StoredPosters = Record<string, string | null>;

/**
 * The next stored file. `looked` holds only the lookups that answered: a key missing from it failed,
 * so its old value is kept and it is reported. A null answer never replaces a stored URL.
 */
export function mergePosters(
  previous: Readonly<StoredPosters>,
  keys: readonly string[],
  looked: ReadonlyMap<string, string | null>,
): { posters: StoredPosters; failed: string[] } {
  const posters: StoredPosters = {};
  const failed: string[] = [];
  for (const key of [...new Set(keys)].sort()) {
    const next = looked.get(key);
    if (next === undefined) failed.push(key);
    const value = next ?? previous[key] ?? next;
    if (value !== undefined) posters[key] = value;
  }
  return { posters, failed };
}
