/** What a screen entry is, where the source says. Marvel's chronology never
 *  distinguishes film from series, so `null` means unknown rather than "other". */
export type ScreenType = "tv" | "movie" | "animated" | "special" | "ova";

/**
 * Chronologies interleave two kinds of row. A `title` is a thing you watch. A
 * `marker` places a run of episodes against the films around it — "AoS S1 Ep
 * 1–7 · Before Thor: The Dark World" — and carries the ordering's reasoning
 * rather than being watchable itself.
 */
export type ScreenEntryKind = "title" | "marker";

/** A named block within a chronology: a phase, an era, a saga. */
export interface ScreenGroup {
  id: string;
  name: string;
  blurb: string;
  /** A spin-off, separate continuity or other setting. Shown after the main
   *  line, collapsed in a dropdown. Absent on rows seeded before it existed. */
  side?: boolean;
}

export interface ScreenEntry {
  id: string;
  order: number;
  /** Matches a `ScreenGroup.id`, or null where the chronology is one flat run. */
  group: string | null;
  kind: ScreenEntryKind;
  name: string;
  type: ScreenType | null;
  year: number | null;
  /** In-universe date where the source gives one, e.g. "132 BBY". */
  chronologicalYear: string | null;
  seasons: number | null;
  episodes: number | null;
  /** Source-specific continuity label, e.g. Marvel's "fox" / "sony" / "pre". */
  tag: string | null;
  note: string;
  /** The universe this row belongs to ("mcu", "netflix", "dceu", "arrowverse"...); the filter chips select by it. */
  continuity: string;
  /** Position within its continuity, from 1. */
  storyOrder: number;
  /** On the main story line (true), skippable (false), or not yet judged (null). */
  recommended: boolean | null;
  /** One line on why the row is in, or why it is optional. */
  impact: string | null;
  /** Set when a season is split over several rows; `episodeRange` then names this row's share, e.g. "1-4". */
  season?: number;
  episodeRange?: string;
}

export interface ScreenFranchise {
  id: string;
  order: number;
  title: string;
  description: string;
  /** Which merge source this came from. Kept because the two disagree about
   *  scope — the MCU watch order is the Disney canon, the Marvel chronology
   *  spans studios — and a reader deserves to know which they are looking at. */
  source: string;
  groups: ScreenGroup[];
  entries: ScreenEntry[];
}
