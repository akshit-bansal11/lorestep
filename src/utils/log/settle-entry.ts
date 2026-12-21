import type { Entry } from "@/types/log/entry";
import type { LocalPatch } from "@/types/log/library";

const PATCH_FIELDS = [
  "status",
  "shelf",
  "rating",
  "notes",
  "progress",
  "device",
  "storefront",
  "startedAt",
  "completedAt",
  "archived",
  "progressTotal",
] as const satisfies readonly (keyof LocalPatch)[];

/** Dates the server fills in itself when a status changes (`updateEntry`). */
const STATUS_DATES: readonly (keyof LocalPatch)[] = ["startedAt", "completedAt"];

/** The fields a save can change: those the patch sets, and the dates that follow a status. */
export function patchedFields(patch: LocalPatch): (keyof LocalPatch)[] {
  return PATCH_FIELDS.filter(
    (field) =>
      patch[field] !== undefined || (patch.status !== undefined && STATUS_DATES.includes(field)),
  );
}

function pickFields(source: Entry, fields: readonly (keyof LocalPatch)[]): Partial<Entry> {
  return Object.fromEntries(fields.map((field) => [field, source[field]]));
}

/**
 * Folds one save's outcome into the current entry. Only the fields this save still owns (no newer
 * save of the same field has started) come from `source`: the server's copy on success, the
 * last confirmed copy on failure. Server-owned fields follow the latest-started save's success.
 */
export function settleEntry(
  current: Entry,
  source: Entry,
  ownedFields: readonly (keyof LocalPatch)[],
  takeServerFields: boolean,
): Entry {
  const server = takeServerFields ? { updatedAt: source.updatedAt, statusAt: source.statusAt } : {};
  return { ...current, ...pickFields(source, ownedFields), ...server };
}
