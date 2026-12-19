import { SORT_OPTIONS } from "@/constants/sort-options";
import type { SortState } from "@/types/library/browse";

/** A sort as a <select> value, e.g. "rating:desc". */
export function sortKey(sort: SortState): string {
  return `${sort.column}:${sort.direction}`;
}

/** The sort a <select> value names, or null for an unknown value. */
export function sortFromKey(key: string): SortState | null {
  return SORT_OPTIONS.find((option) => sortKey(option.sort) === key)?.sort ?? null;
}
