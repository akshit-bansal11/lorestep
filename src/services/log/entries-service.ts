import { and, desc, eq, gt, isNotNull, isNull, or, type SQL, sql } from "drizzle-orm";

import { PG_CHECK_VIOLATION, PG_UNIQUE_VIOLATION } from "@/constants/db/pg";
import { ENTRY_LIMITS } from "@/constants/log/entries";
import { ARCHIVED_FILTER } from "@/constants/log/statuses";
import { db } from "@/lib/db/client";
import { pgConstraint, pgErrorCode } from "@/lib/db/pg-error-code";
import { entries, games } from "@/lib/db/schema";
import { statusDatesInsert, statusDatesSet } from "@/lib/db/status-dates";
import { HttpError } from "@/lib/http/http-error";
import { ENTRY_COLUMNS, toEntry } from "@/mappers/log/entry-mapper";
import { toCanonical } from "@/mappers/log/status-mapper";
import type {
  DeletedEntry,
  Entry,
  EntryCreate,
  EntryListQuery,
  EntryPage,
  EntryPatch,
  GameEntryInput,
} from "@/types/log/entry";
import { decodeCursor, encodeCursor } from "@/utils/log/entry-cursor";
import { cleanTitle, normTitle } from "@/utils/log/norm-title";
import { truncate } from "@/utils/truncate";

/*
 * Every query names `user_id` in the same WHERE as the record id (SEC-01/02), so a foreign id reads
 * exactly like a missing one and the route answers 404. Deletes are soft (D-16): `deleted_at` is
 * set and the row stays as a sync tombstone until the purge cron.
 */

/** The caller's live row `id`. */
const ownLive = (userId: string, id: string) =>
  and(eq(entries.id, id), eq(entries.userId, userId), isNull(entries.deletedAt));

/** A unique or CHECK violation is the client's doing (DB-23: no read-then-write); anything else is not. */
function rethrowAsClientError(error: unknown): never {
  const code = pgErrorCode(error);
  if (code === PG_UNIQUE_VIOLATION) {
    throw new HttpError(409, "duplicate", "This title is already in your library.");
  }
  if (code === PG_CHECK_VIOLATION) {
    const message =
      pgConstraint(error) === "entries_shelf_game_only"
        ? "Only games have a shelf, device or storefront."
        : "One of these values is not allowed.";
    throw new HttpError(400, "invalid_body", message);
  }
  throw error;
}

/** 409 `archived`: the title is not missing, it is hidden in the archive. */
const archivedError = () =>
  new HttpError(
    409,
    "archived",
    "It's in your archive. Open it from the Archived filter to unarchive it.",
  );

/** Whether one of the caller's archived entries holds the game or external id a write collided on. */
async function archivedHolds(
  userId: string,
  ext: { source: string; id: string } | null | undefined,
  gameId: string | null | undefined,
): Promise<boolean> {
  const holder = or(
    gameId == null ? undefined : eq(entries.gameId, gameId),
    ext == null ? undefined : and(eq(entries.extSource, ext.source), eq(entries.extId, ext.id)),
  );
  if (holder === undefined) return false;
  const [row] = await db()
    .select({ id: entries.id })
    .from(entries)
    .where(
      and(
        eq(entries.userId, userId),
        isNull(entries.deletedAt),
        isNotNull(entries.archivedAt),
        holder,
      ),
    )
    .limit(1);
  return row !== undefined;
}

const iso = (value: Date | null | undefined) => value?.toISOString() ?? null;

/** Newest-updated first, keyset-paginated on `(updated_at, id)` (the `entries_sync_idx` order). */
export async function listEntries(userId: string, query: EntryListQuery): Promise<EntryPage> {
  const where: SQL[] = [eq(entries.userId, userId), isNull(entries.deletedAt)];
  if (query.kind !== undefined) where.push(eq(entries.kind, query.kind));
  // Live entries by default; the "archived" filter swaps to the archive. Never mixed.
  where.push(
    query.status === ARCHIVED_FILTER ? isNotNull(entries.archivedAt) : isNull(entries.archivedAt),
  );
  if (query.status !== undefined && query.status !== ARCHIVED_FILTER) {
    where.push(eq(entries.status, query.status));
  }
  if (query.q !== undefined) {
    const norm = normTitle(query.q);
    where.push(
      norm === ""
        ? sql`strpos(lower(${entries.title}), lower(${query.q})) > 0`
        : sql`strpos(${entries.titleNorm}, ${norm}) > 0`,
    );
  }
  if (query.cursor !== undefined) {
    const cursor = decodeCursor(query.cursor);
    if (cursor === null) throw new HttpError(400, "invalid_cursor", "Start the list again.");
    where.push(
      sql`(${entries.updatedAt}, ${entries.id}) < (${cursor.at}::timestamptz, ${cursor.id}::uuid)`,
    );
  }

  const rows = await db()
    .select({ ...ENTRY_COLUMNS, cursorAt: sql<string>`${entries.updatedAt}::text` })
    .from(entries)
    .where(and(...where))
    .orderBy(desc(entries.updatedAt), desc(entries.id))
    .limit(query.limit + 1);

  const page = rows.slice(0, query.limit);
  const last = page.at(-1);
  return {
    items: page.map((row) => toEntry(row)),
    nextCursor:
      rows.length > query.limit && last !== undefined
        ? encodeCursor({ at: last.cursorAt, id: last.id })
        : null,
  };
}

export async function getEntry(userId: string, id: string): Promise<Entry | null> {
  const [row] = await db().select(ENTRY_COLUMNS).from(entries).where(ownLive(userId, id)).limit(1);
  return row === undefined ? null : toEntry(row);
}

/**
 * One `INSERT ... SELECT ... WHERE count < cap` statement: the cap and the unique keys are checked
 * by the database, never read first. No row back means the cap was reached (409 `limit`).
 */
export async function createEntry(userId: string, input: EntryCreate): Promise<Entry> {
  const status = input.status ?? null;
  const now = new Date();
  const statusAt = status === null ? null : iso(now);
  const dates = statusDatesInsert(status, now);
  let id: string | undefined;
  try {
    const result = await db().execute<{ id: string }>(sql`
      INSERT INTO entries (user_id, kind, title, title_norm, year, status, status_at, shelf, rating,
        notes, progress, repeat_count, device, storefront, game_id, ext_source, ext_id, image_url,
        started_at, completed_at, rating_at, play_minutes_at)
      SELECT ${userId}::uuid, ${input.kind}, ${input.title}, ${normTitle(input.title)},
        ${input.year ?? null}::smallint, ${status}, ${statusAt}::timestamptz,
        ${input.shelf ?? null}, ${input.rating ?? null}::smallint, ${input.notes ?? ""},
        ${JSON.stringify(input.progress ?? {})}::jsonb, ${input.repeatCount ?? 0}::integer,
        ${input.device ?? null}, ${input.storefront ?? null}, ${input.gameId ?? null},
        ${input.ext?.source ?? null}, ${input.ext?.id ?? null}, ${input.imageUrl ?? null},
        ${iso(input.startedAt === undefined ? dates.startedAt : input.startedAt)}::timestamptz,
        ${iso(input.completedAt === undefined ? dates.completedAt : input.completedAt)}::timestamptz,
        ${input.rating == null ? null : iso(now)}::timestamptz,
        ${input.progress?.playMinutes === undefined ? null : iso(now)}::timestamptz
      WHERE (SELECT count(*) FROM entries WHERE user_id = ${userId} AND deleted_at IS NULL)
        < ${ENTRY_LIMITS.perUser}
      RETURNING id`);
    id = result.rows[0]?.id;
  } catch (error) {
    if (
      pgErrorCode(error) === PG_UNIQUE_VIOLATION &&
      (await archivedHolds(userId, input.ext, input.gameId))
    ) {
      throw archivedError();
    }
    rethrowAsClientError(error);
  }
  if (id === undefined) {
    throw new HttpError(409, "limit", `Your library is full (${ENTRY_LIMITS.perUser} entries).`);
  }
  const entry = await getEntry(userId, id);
  if (entry === null) throw new Error(`Entry ${id} vanished right after insert`);
  return entry;
}

/** `null` when the caller has no live entry with this id. */
export async function updateEntry(
  userId: string,
  id: string,
  patch: EntryPatch,
): Promise<Entry | null> {
  const { title, status, ext, archived, ...rest } = patch;
  const now = new Date();
  const set = {
    // Before `rest`, so a date the caller sends in the same patch wins.
    ...(status === undefined ? {} : statusDatesSet(status, now)),
    ...rest,
    // The sync clocks of rating and play time: a site edit beats any older push.
    ...(rest.rating === undefined ? {} : { ratingAt: now }),
    ...(rest.progress === undefined ? {} : { playMinutesAt: now }),
    ...(title === undefined ? {} : { title, titleNorm: normTitle(title) }),
    ...(status === undefined ? {} : { status, statusAt: now }),
    ...(ext === undefined ? {} : { extSource: ext?.source ?? null, extId: ext?.id ?? null }),
    ...(archived === undefined ? {} : { archivedAt: archived ? now : null }),
    updatedAt: now,
  };
  try {
    const [row] = await db()
      .update(entries)
      .set(set)
      .where(ownLive(userId, id))
      .returning(ENTRY_COLUMNS);
    return row === undefined ? null : toEntry(row);
  } catch (error) {
    rethrowAsClientError(error);
  }
}

/** Soft delete. `false` when the caller has no live entry with this id. */
export async function deleteEntry(userId: string, id: string): Promise<boolean> {
  const now = new Date();
  const rows = await db()
    .update(entries)
    .set({ deletedAt: now, updatedAt: now })
    .where(ownLive(userId, id))
    .returning({ id: entries.id });
  return rows.length > 0;
}

/**
 * The games table's status, device and storefront for one catalog game, replaced whole. An existing
 * live row is updated (uncapped); otherwise the row is created through `createEntry`, so the
 * per-user cap (DB-24) applies and answers 409 `limit`. All three cleared = soft delete (`null`).
 * 404 when the game is not in the catalog.
 */
export async function setGameEntry(
  userId: string,
  gameId: string,
  input: GameEntryInput,
): Promise<Entry | null> {
  const [game] = await db()
    .select({ title: games.title })
    .from(games)
    .where(eq(games.id, gameId))
    .limit(1);
  if (game === undefined) throw new HttpError(404, "not_found", "That game is not in the catalog.");

  const now = new Date();
  const device = input.device ?? null;
  const storefront = input.storefront ?? null;
  const ownGame = and(
    eq(entries.userId, userId),
    eq(entries.gameId, gameId),
    isNull(entries.deletedAt),
  );

  if (input.status === null && device === null && storefront === null) {
    await db().update(entries).set({ deletedAt: now, updatedAt: now }).where(ownGame);
    return null;
  }

  const state = input.status === null ? { status: null, shelf: null } : toCanonical(input.status);
  const [row] = await db()
    .update(entries)
    .set({
      ...state,
      statusAt: now,
      ...statusDatesSet(state.status, now),
      device,
      storefront,
      updatedAt: now,
    })
    .where(ownGame)
    .returning(ENTRY_COLUMNS);
  if (row !== undefined) return toEntry(row);

  // A concurrent create of the same game loses on the unique index: 409 `duplicate`.
  return createEntry(userId, {
    kind: "game",
    gameId,
    title: truncate(cleanTitle(game.title), ENTRY_LIMITS.title) || gameId,
    ...state,
    device,
    storefront,
  });
}

/**
 * Undoes a soft delete: clears `deleted_at` on the caller's own tombstone while it is still inside
 * the purge window. The row keeps its id, links and list memberships. `null` when there is no such
 * tombstone (never deleted, purged, or not the caller's); 409 `limit` at the per-user cap; 409
 * `duplicate` when a live entry took the title meanwhile (unique index).
 */
export async function restoreEntry(userId: string, id: string): Promise<Entry | null> {
  const cutoff = new Date(Date.now() - ENTRY_LIMITS.restoreWindowDays * 86_400_000);
  const tombstone = and(
    eq(entries.id, id),
    eq(entries.userId, userId),
    gt(entries.deletedAt, cutoff),
  );
  try {
    const rows = await db()
      .update(entries)
      .set({ deletedAt: null, updatedAt: new Date() })
      .where(
        and(
          tombstone,
          sql`(SELECT count(*) FROM entries WHERE user_id = ${userId} AND deleted_at IS NULL)
            < ${ENTRY_LIMITS.perUser}`,
        ),
      )
      .returning({ id: entries.id });
    if (rows.length === 0) {
      const [exists] = await db().select({ id: entries.id }).from(entries).where(tombstone);
      if (exists === undefined) return null;
      throw new HttpError(409, "limit", `Your library is full (${ENTRY_LIMITS.perUser} entries).`);
    }
  } catch (error) {
    if (error instanceof HttpError) throw error;
    if (pgErrorCode(error) === PG_UNIQUE_VIOLATION) {
      const [held] = await db()
        .select({ source: entries.extSource, extId: entries.extId, gameId: entries.gameId })
        .from(entries)
        .where(tombstone);
      const ext =
        held?.source != null && held.extId != null ? { source: held.source, id: held.extId } : null;
      if (await archivedHolds(userId, ext, held?.gameId)) throw archivedError();
    }
    rethrowAsClientError(error);
  }
  return getEntry(userId, id);
}

/**
 * The caller's tombstones that `restoreEntry` can still bring back, latest delete first.
 * ponytail: one capped page, no cursor; add keyset pagination if anyone deletes more than that
 * inside the window.
 */
export async function listDeletedEntries(userId: string): Promise<DeletedEntry[]> {
  const cutoff = new Date(Date.now() - ENTRY_LIMITS.restoreWindowDays * 86_400_000);
  const rows = await db()
    .select({
      id: entries.id,
      kind: entries.kind,
      title: entries.title,
      deletedAt: entries.deletedAt,
    })
    .from(entries)
    .where(and(eq(entries.userId, userId), gt(entries.deletedAt, cutoff)))
    .orderBy(desc(entries.deletedAt))
    .limit(ENTRY_LIMITS.pageMax);
  return rows.map((row) => ({ ...row, deletedAt: iso(row.deletedAt) ?? "" }));
}
