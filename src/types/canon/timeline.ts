import type { MediaKind } from "@/types/metadata/metadata";

/** One labelled fact on a row: keyed by field so a repeated text never collides. */
export type TimelineBit = readonly [field: string, text: string];

/** What the "+" on a row logs. `kind: null` means the reader picks from `kindChoices`. */
export interface TimelineLogTarget {
  title: string;
  year: number | null;
  kind: MediaKind | null;
  kindChoices: readonly MediaKind[];
  gameId: string | null;
}

export interface TimelineRow {
  id: string;
  kind: "title" | "marker";
  title: string;
  bits: TimelineBit[];
  note: string;
  /** A written line, kept out of the title card. */
  noteOnly?: boolean;
  /** Read out after the title, where another row has the same one (" (1975)"). */
  nameSuffix?: string;
  log: TimelineLogTarget | null;
  /** Extra ids that must land on this row (parts merged into it). */
  anchors?: string[];
  /** The id this row stands for, when its own id is a second listing of it. */
  sourceId?: string;
}

export interface TimelineBlock {
  id: string;
  title: string | null;
  blurb: string;
  /** Collapsed in a dropdown after the main run (screen "side" groups). */
  collapsed: boolean;
  /** Numbering restarts at 1 in this block (screen side groups, every game storyline). */
  restart: boolean;
  rows: TimelineRow[];
}
