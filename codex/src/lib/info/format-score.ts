import { RATING_SOURCES } from "@/constants/info-copy";

/** "91.5 (IGDB)": a score with at most one decimal, and its source when Lorestep named one. */
export function formatScore(value: number, source: string | null, locale?: string): string {
  const text = value.toLocaleString(locale, { maximumFractionDigits: 1 });
  return source === null ? text : `${text} (${RATING_SOURCES[source] ?? source})`;
}
