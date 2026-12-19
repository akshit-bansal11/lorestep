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
] as const satisfies readonly (keyof LocalPatch)[];

/** The fields a patch actually sets. */
export function patchedFields(patch: LocalPatch): (keyof LocalPatch)[] {
  return PATCH_FIELDS.filter((field) => patch[field] !== undefined);
}

function pickFields(source: Entry, fields: readonly (keyof LocalPatch)[]): Partial<Entry> {
  return Object.fromEntries(fields.map((field) => [field, source[field]]));
}

/**
 * Folds one save's outcome into the current entry. Only the fields this save still owns (no newer
 * save of the same field has started) come from `source`: the server's copy on success, the
 * pre-save copy on failure. Server-owned fields follow the latest-started save's success.
 */
export function settleEntry(
  current: Entry,
  source: Entry,
  ownedFields: readonly (keyof LocalPatch)[],
  takeServerFields: boolean,
): Entry {
  const server = takeServerFields
    ? { updatedAt: source.updatedAt, statusAt: source.statusAt }
    : {};
  return { ...current, ...pickFields(source, ownedFields), ...server };
}
