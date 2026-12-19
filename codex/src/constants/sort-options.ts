import type { SortOption } from "@/types/library/browse";

export const SORT_LABEL = "Sort";

/** One option per column and direction, so a sort picked from a table header always shows here. */
export const SORT_OPTIONS: readonly SortOption[] = [
  { sort: { column: "title", direction: "asc" }, label: "Title, A to Z" },
  { sort: { column: "title", direction: "desc" }, label: "Title, Z to A" },
  { sort: { column: "platform", direction: "asc" }, label: "Store, A to Z" },
  { sort: { column: "platform", direction: "desc" }, label: "Store, Z to A" },
  { sort: { column: "rating", direction: "desc" }, label: "Rating, highest first" },
  { sort: { column: "rating", direction: "asc" }, label: "Rating, lowest first" },
  { sort: { column: "size", direction: "desc" }, label: "Size, largest first" },
  { sort: { column: "size", direction: "asc" }, label: "Size, smallest first" },
  { sort: { column: "installed", direction: "asc" }, label: "Installed first" },
  { sort: { column: "installed", direction: "desc" }, label: "Not installed first" },
];
