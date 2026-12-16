import { KIND_NAMES } from "@/constants/log/copy";
import type { SearchResult } from "@/types/metadata/metadata";

/** "Movie · 2021": the secondary line under a search result. */
export function describeResult(result: SearchResult): string {
  return [KIND_NAMES[result.type], result.year].filter(Boolean).join(" · ");
}
