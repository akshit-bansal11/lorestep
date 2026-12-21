import type { EXT_SOURCES } from "@/constants/log/entries";
import type { MediaKind } from "@/types/metadata/metadata";

export type ExtSource = (typeof EXT_SOURCES)[number];

export type DuplicateReason = "game-id" | "ext" | "title" | "alt-title" | "similar" | "adoptable";

export interface DuplicateCandidate {
  kind: MediaKind;
  title: string;
  ext: { source: ExtSource; id: string } | null;
  gameId: string | null;
  altTitles: readonly string[];
}

export interface ExistingEntry {
  id: string;
  kind: MediaKind;
  title: string;
  extSource: ExtSource | null;
  extId: string | null;
  gameId: string | null;
  archived?: boolean;
}

export interface DuplicateMatch {
  id: string;
  title: string;
  kind: MediaKind;
  reason: DuplicateReason;
  /** Set only when the match is hidden in the archive. */
  archived?: boolean;
}
