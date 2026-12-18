import { PLATFORM_LABELS } from "@/constants/labels";
import type { Game } from "@/types/library";
import type { SortColumn, SortState } from "@/types/library/browse";

const TITLE_COLLATOR = new Intl.Collator(undefined, {
  sensitivity: "base",
  numeric: true,
});

function compareNullableNumber(a: number | null, b: number | null, sign: number): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return (a - b) * sign;
}

function comparePrimary(a: Game, b: Game, sort: SortState): number {
  const sign = sort.direction === "asc" ? 1 : -1;
  switch (sort.column) {
    case "title":
      return TITLE_COLLATOR.compare(a.title, b.title) * sign;
    case "platform":
      return (
        TITLE_COLLATOR.compare(PLATFORM_LABELS[a.platform], PLATFORM_LABELS[b.platform]) * sign
      );
    case "rating":
      return compareNullableNumber(a.rating, b.rating, sign);
    case "size":
      return compareNullableNumber(a.sizeBytes, b.sizeBytes, sign);
    case "installed": {
      const aRank = a.installDir !== null ? 0 : 1;
      const bRank = b.installDir !== null ? 0 : 1;
      return (aRank - bRank) * sign;
    }
  }
}

export function sortByColumn(games: readonly Game[], sort: SortState): Game[] {
  return [...games].sort((a, b) => {
    const primary = comparePrimary(a, b, sort);
    if (primary !== 0) return primary;
    const byTitle = TITLE_COLLATOR.compare(a.title, b.title);
    if (byTitle !== 0) return byTitle;
    return a.id - b.id;
  });
}

export function nextSort(sort: SortState, column: SortColumn): SortState {
  if (sort.column === column) {
    return { column, direction: sort.direction === "asc" ? "desc" : "asc" };
  }
  const direction = column === "rating" || column === "size" ? "desc" : "asc";
  return { column, direction };
}
