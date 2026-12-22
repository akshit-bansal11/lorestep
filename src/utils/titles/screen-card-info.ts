import type { ScreenEntry } from "@/types/canon/screen";
import type { TitleCardInfo, TitleRef } from "@/types/titles/title";

/** A screen row's card inputs. Kept apart from `card-info.ts`, which would pull the id map into the browser. */
export function screenEntryCardInfo(entry: ScreenEntry, ref: TitleRef | null): TitleCardInfo {
  return { title: entry.name, year: entry.year, storyYear: entry.chronologicalYear, note: "", ref };
}
