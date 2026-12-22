import type { ScreenEntry } from "@/types/canon/screen";

/** Years before this fold into one section; each would hold a row or two. */
export const FOLD_BEFORE = 1980;

/** The first year the story year names ("1260 BC–1896" starts at -1260), else the release year. */
export function sortYear(entry: Pick<ScreenEntry, "chronologicalYear" | "year">): number | null {
  const [, digits, bc] = /(\d{3,4})(\s*BC)?/.exec(entry.chronologicalYear ?? "") ?? [];
  if (digits === undefined) return entry.year;
  return bc === undefined ? Number(digits) : -Number(digits);
}

/** A story year as a row fact. Text that is not a year ("Outside the Sacred Timeline") stays bare. */
export function setIn(storyYear: string): string {
  return /^(\d|TA )/.test(storyYear) ? `Set in ${storyYear}` : storyYear;
}
