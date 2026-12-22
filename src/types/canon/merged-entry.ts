import type { ScreenEntry } from "@/types/canon/screen";

/** One row of a screen list: an entry, or a run of consecutive episodes of one show. */
export interface MergedEntry extends ScreenEntry {
  /** Ids of the later parts folded into this row, so links to them still land. */
  absorbed: string[];
  /** Release year, or a range when the parts differ. */
  yearText: string | null;
}

/** The share of a show one row covers. `from`/`to` are null for a whole season. */
export interface EpisodeSpan {
  base: string;
  season: number | null;
  from: number | null;
  to: number | null;
}
