import type {
  CanonicalState,
  CanonicalStatus,
  ExtensionStatus,
  LibraryStatus,
} from "@/types/log/status";

/** Mirrors the `entries_status_check` and `entries_shelf_check` constraints. */
export const CANONICAL_STATUSES = [
  "planned",
  "in_progress",
  "completed",
  "on_hold",
  "dropped",
] as const;
export const SHELVES = ["own", "wishlist", "trash"] as const;

/** `STATUSES` (constants/canon/statuses.ts) plus `planned` and `on_hold`. */
export const LIBRARY_STATUSES = [
  "playing",
  "completed",
  "own",
  "backlogged",
  "wishlist",
  "dropped",
  "trash",
  "planned",
  "on_hold",
] as const;

export const EXTENSION_STATUSES = ["watching", "plan", "hold", "completed", "dropped"] as const;

/** PLAN.md section 3, read right to left. */
export const LIBRARY_TO_CANONICAL: Record<LibraryStatus, CanonicalState> = {
  playing: { status: "in_progress", shelf: null },
  planned: { status: "planned", shelf: null },
  completed: { status: "completed", shelf: null },
  on_hold: { status: "on_hold", shelf: null },
  dropped: { status: "dropped", shelf: null },
  backlogged: { status: "planned", shelf: "own" },
  wishlist: { status: "planned", shelf: "wishlist" },
  own: { status: null, shelf: "own" },
  trash: { status: "dropped", shelf: "trash" },
};

/** The library id of a canonical status with no shelf. */
export const CANONICAL_TO_LIBRARY: Record<CanonicalStatus, LibraryStatus> = {
  planned: "planned",
  in_progress: "playing",
  completed: "completed",
  on_hold: "on_hold",
  dropped: "dropped",
};

/** The extension keeps its own ids and maps at the sync boundary only. */
export const EXTENSION_TO_CANONICAL: Record<ExtensionStatus, CanonicalStatus> = {
  watching: "in_progress",
  plan: "planned",
  hold: "on_hold",
  completed: "completed",
  dropped: "dropped",
};

export const CANONICAL_TO_EXTENSION: Record<CanonicalStatus, ExtensionStatus> = {
  in_progress: "watching",
  planned: "plan",
  on_hold: "hold",
  completed: "completed",
  dropped: "dropped",
};

/** The library's status filter value that lists archived entries instead of live ones. */
export const ARCHIVED_FILTER = "archived";
