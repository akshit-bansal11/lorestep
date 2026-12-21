import type { ARCHIVED_FILTER } from "@/constants/log/statuses";
import type { Entry } from "@/types/log/entry";
import type { EntryPatchInput } from "@/types/log/entry-input";
import type { CanonicalStatus } from "@/types/log/status";
import type { MediaKind } from "@/types/metadata/metadata";

export type SortKey = "updated" | "title" | "year" | "rating";

export interface LibraryFilters {
  kind: MediaKind;
  /** "" is every live entry; "archived" lists the archive instead. */
  status: CanonicalStatus | typeof ARCHIVED_FILTER | "";
  /** Applied (debounced) search text, "" for none. */
  q: string;
}

/** The editor's form state: every field a string so a half-typed number survives. */
export interface EntryDraft {
  status: string;
  shelf: string;
  rating: string;
  notes: string;
  device: string;
  storefront: string;
  seasons: string;
  episodes: string;
  chapters: string;
  volumes: string;
  playMinutes: string;
}

export type DraftField = keyof EntryDraft;
export type DraftErrors = Partial<Record<DraftField, string>>;

/** The patch fields the editor can change; the rest of an entry is read-only here. */
export type LocalPatch = Pick<
  EntryPatchInput,
  | "status"
  | "shelf"
  | "rating"
  | "notes"
  | "progress"
  | "device"
  | "storefront"
  | "startedAt"
  | "completedAt"
  | "archived"
  | "progressTotal"
>;

export type LibraryView = "cards" | "table";

/** Bookkeeping that lets overlapping saves of one entry settle without overwriting each other. */
export interface SaveTracker {
  counter: number;
  /** `<entryId>:<field>` to the sequence number of the newest save that set it. */
  fieldSeq: Map<string, number>;
  /** Entry id to the sequence number of its newest save. */
  latest: Map<string, number>;
  /**
   * Entry id to the saves still in flight: the entry as they currently leave it, and the copy the
   * server last confirmed, which a failed save rolls back to.
   */
  inFlight: Map<string, { count: number; entry: Entry; confirmed: Entry }>;
}
