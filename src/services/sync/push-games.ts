import { and, eq, inArray, isNotNull, isNull, lt, or, type SQL, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";

import { PG_UNIQUE_VIOLATION } from "@/constants/db/pg";
import { GAME_INSTALLED_DEVICE, GAME_PUSH_ATTEMPTS } from "@/constants/sync/game-sync";
import { db } from "@/lib/db/client";
import { pgErrorCode } from "@/lib/db/pg-error-code";
import { entries, entryLinks, games, listItems } from "@/lib/db/schema";
import { statusDatesInsert } from "@/lib/db/status-dates";
import { HttpError } from "@/lib/http/http-error";
import { progressSchema } from "@/schemas/log/entry";
import { ensureCapacity } from "@/services/sync/ensure-capacity";
import { planGamePush } from "@/services/sync/plan-game-push";
import { toStatement } from "@/services/sync/push";
import { resolveStoreGames } from "@/services/sync/resolve-store-games";
import type { DbClient } from "@/types/db/db";
import type { GameCandidate, GameLink, GameMark, GameOp } from "@/types/sync/game-sync";
import type { PushOutcome } from "@/types/sync/sync";
import { normTitle } from "@/utils/log/norm-title";
import { storeKey } from "@/utils/sync/store-key";

const ms = (date: Date | null) => date?.getTime() ?? null;

const igdbIdOf = sql<number>`(${games.sources}->>'igdbId')::int`;

/** The caller's links for these store ids (matched on the id, then the pair in memory). */
async function readLinks(
  client: DbClient,
  userId: string,
  marks: readonly GameMark[],
): Promise<GameLink[]> {
  const wanted = new Set(marks.map((mark) => storeKey(mark)));
  const rows = await client
    .select({
      platform: entryLinks.platform,
      platformId: entryLinks.platformId,
      entryId: entryLinks.entryId,
      updatedAt: entryLinks.updatedAt,
    })
    .from(entryLinks)
    .where(
      and(
        eq(entryLinks.userId, userId),
        inArray(entryLinks.platformId, [...new Set(marks.map((mark) => mark.platformId))]),
      ),
    );
  return rows
    .filter((row) => wanted.has(`${row.platform}:${row.platformId}`))
    .map((row) => ({ ...row, updatedAt: row.updatedAt.getTime() }));
}

/** The links of these entries, whatever store id they are for. */
async function readEntryLinks(
  client: DbClient,
  userId: string,
  entryIds: readonly string[],
): Promise<GameLink[]> {
  if (entryIds.length === 0) return [];
  const rows = await client
    .select({
      platform: entryLinks.platform,
      platformId: entryLinks.platformId,
      entryId: entryLinks.entryId,
      updatedAt: entryLinks.updatedAt,
    })
    .from(entryLinks)
    .where(and(eq(entryLinks.userId, userId), inArray(entryLinks.entryId, [...entryIds])));
  return rows.map((row) => ({ ...row, updatedAt: row.updatedAt.getTime() }));
}

/** The ids of the live linked entries that already hold a catalog `game_id`. */
async function readSettledEntries(
  client: DbClient,
  userId: string,
  links: readonly GameLink[],
): Promise<Set<string>> {
  if (links.length === 0) return new Set();
  const rows = await client
    .select({ id: entries.id })
    .from(entries)
    .where(
      and(
        eq(entries.userId, userId),
        isNull(entries.deletedAt),
        isNotNull(entries.gameId),
        inArray(entries.id, [...new Set(links.map((link) => link.entryId))]),
      ),
    );
  return new Set(rows.map((row) => row.id));
}

/**
 * Catalog `game_id` per store key for the marks that still need one: no link, a link to an entry
 * that is deleted, or a link to an entry without a `game_id` (so a later push can set it or
 * merge). IGDB `external_games` is asked once for the whole push, never inside a transaction, then
 * the catalog game carrying that IGDB id. Anything unresolved is absent and falls through to the
 * link and the title match.
 */
async function resolveGameIds(
  client: DbClient,
  userId: string,
  marks: readonly GameMark[],
  links: readonly GameLink[],
): Promise<Map<string, string>> {
  const settled = await readSettledEntries(client, userId, links);
  const settledKeys = new Set(
    links
      .filter((link) => settled.has(link.entryId))
      .map((link) => `${link.platform}:${link.platformId}`),
  );
  const unsettled = marks.filter(
    (mark) => mark.removed !== true && !settledKeys.has(storeKey(mark)),
  );
  // A failed lookup reads as "unresolved": the push still works, by link and title.
  const { games: resolved } = await resolveStoreGames(unsettled);
  const igdbIds = [...new Set([...resolved.values()].map((game) => game.igdbId))];
  const gameIds = new Map<string, string>();
  if (igdbIds.length === 0) return gameIds;

  const catalog = await client
    .select({ id: games.id, igdbId: igdbIdOf })
    .from(games)
    .where(inArray(igdbIdOf, igdbIds))
    .orderBy(games.id);
  const byIgdb = new Map<number, string>();
  for (const row of catalog) if (!byIgdb.has(row.igdbId)) byIgdb.set(row.igdbId, row.id);
  for (const [key, game] of resolved) {
    const id = byIgdb.get(game.igdbId);
    if (id !== undefined) gameIds.set(key, id);
  }
  return gameIds;
}

/** The caller's live game entries these marks could land on. */
async function readCandidates(
  client: DbClient,
  userId: string,
  marks: readonly GameMark[],
  links: readonly GameLink[],
  gameIds: ReadonlyMap<string, string>,
): Promise<GameCandidate[]> {
  const reach: SQL[] = [];
  const entryIds = [...new Set(links.map((link) => link.entryId))];
  if (entryIds.length > 0) reach.push(inArray(entries.id, entryIds));
  const ids = [...new Set(gameIds.values())];
  if (ids.length > 0) reach.push(inArray(entries.gameId, ids));
  const norms = [...new Set(marks.map((mark) => normTitle(mark.title)))].filter(Boolean);
  if (norms.length > 0) reach.push(inArray(entries.titleNorm, norms));
  if (reach.length === 0) return [];

  const rows = await client
    .select({
      id: entries.id,
      titleNorm: entries.titleNorm,
      gameId: entries.gameId,
      createdAt: entries.createdAt,
      status: entries.status,
      statusAt: entries.statusAt,
      rating: entries.rating,
      ratingAt: entries.ratingAt,
      progress: entries.progress,
      playMinutesAt: entries.playMinutesAt,
      notes: entries.notes,
      shelf: entries.shelf,
      extSource: entries.extSource,
      extId: entries.extId,
      imageUrl: entries.imageUrl,
      startedAt: entries.startedAt,
      completedAt: entries.completedAt,
      repeatCount: entries.repeatCount,
      device: entries.device,
      storefront: entries.storefront,
    })
    .from(entries)
    .where(
      and(
        eq(entries.userId, userId),
        eq(entries.kind, "game"),
        isNull(entries.deletedAt),
        or(...reach),
      ),
    );
  return rows.map(
    ({
      progress,
      createdAt,
      statusAt,
      ratingAt,
      playMinutesAt,
      startedAt,
      completedAt,
      ...row
    }) => {
      const parsed = progressSchema.safeParse(progress);
      return {
        ...row,
        createdAt: createdAt.getTime(),
        statusAt: ms(statusAt),
        ratingAt: ms(ratingAt),
        playMinutes: parsed.success ? (parsed.data.playMinutes ?? null) : null,
        playMinutesAt: ms(playMinutesAt),
        startedAt: ms(startedAt),
        completedAt: ms(completedAt),
      };
    },
  );
}

/** One statement per planned write, every one scoped to the caller's `user_id`. */
function toGameStatement(client: DbClient, userId: string, op: GameOp, now: Date): BatchItem<"pg"> {
  const own = (id: string) =>
    and(eq(entries.id, id), eq(entries.userId, userId), isNull(entries.deletedAt));
  switch (op.type) {
    case "createGame":
      return client.insert(entries).values({
        id: op.id,
        userId,
        kind: "game",
        title: op.title,
        titleNorm: op.titleNorm,
        status: op.status,
        statusAt: op.statusAt === null ? null : new Date(op.statusAt),
        ...statusDatesInsert(op.status, new Date(op.statusAt ?? now.getTime())),
        shelf: "own",
        rating: op.rating,
        ratingAt: op.ratingAt === null ? null : new Date(op.ratingAt),
        progress: op.playMinutes === null ? {} : { playMinutes: op.playMinutes },
        playMinutesAt: op.playMinutesAt === null ? null : new Date(op.playMinutesAt),
        device: op.device,
        storefront: op.storefront,
        gameId: op.gameId,
      });
    case "rating": {
      const at = new Date(op.at);
      return client
        .update(entries)
        .set({ rating: op.rating, ratingAt: at, updatedAt: now })
        .where(and(own(op.id), or(isNull(entries.ratingAt), lt(entries.ratingAt, at))));
    }
    case "playMinutes": {
      const at = new Date(op.at);
      return client
        .update(entries)
        .set({
          progress: sql`jsonb_set("entries"."progress", '{playMinutes}', to_jsonb(${op.minutes}::integer))`,
          playMinutesAt: at,
          updatedAt: now,
        })
        .where(and(own(op.id), or(isNull(entries.playMinutesAt), lt(entries.playMinutesAt, at))));
    }
    case "installed":
      return client
        .update(entries)
        .set({ device: GAME_INSTALLED_DEVICE, updatedAt: now })
        .where(and(own(op.id), isNull(entries.device)));
    case "gameId":
      return client
        .update(entries)
        .set({ gameId: op.gameId, updatedAt: now })
        .where(and(own(op.id), isNull(entries.gameId)));
    case "mergeFields":
      // The kept entry's gaps filled from the dropped one; a re-read of both ran in this push.
      return client
        .update(entries)
        .set({
          extSource: op.extSource,
          extId: op.extId,
          imageUrl: op.imageUrl,
          shelf: op.shelf,
          device: op.device,
          storefront: op.storefront,
          notes: op.notes,
          repeatCount: op.repeatCount,
          startedAt: op.startedAt === null ? null : new Date(op.startedAt),
          completedAt: op.completedAt === null ? null : new Date(op.completedAt),
          updatedAt: now,
        })
        .where(own(op.id));
    case "repointList":
      // List items match an entry by external id: follow the kept entry's, unless that list has it.
      return client
        .update(listItems)
        .set({ extSource: op.toSource, extId: op.toId })
        .where(
          and(
            eq(listItems.userId, userId),
            eq(listItems.extSource, op.fromSource),
            eq(listItems.extId, op.fromId),
            sql`NOT EXISTS (SELECT 1 FROM list_items x WHERE x.list_id = list_items.list_id AND x.ext_source = ${op.toSource} AND x.ext_id = ${op.toId})`,
          ),
        );
    case "drop":
      return client.update(entries).set({ deletedAt: now, updatedAt: now }).where(own(op.id));
    case "relink":
      return client
        .update(entryLinks)
        .set({ entryId: op.to, updatedAt: now })
        .where(and(eq(entryLinks.userId, userId), eq(entryLinks.entryId, op.from)));
    case "unlink":
      return client
        .delete(entryLinks)
        .where(
          and(
            eq(entryLinks.userId, userId),
            eq(entryLinks.platform, op.platform),
            eq(entryLinks.platformId, op.platformId),
            eq(entryLinks.entryId, op.entryId),
          ),
        );
    case "trash":
      // After the unlink in the same batch: only an entry with no link left moves to the trash.
      return client
        .update(entries)
        .set({ shelf: "trash", updatedAt: now })
        .where(
          and(
            own(op.id),
            sql`NOT EXISTS (SELECT 1 FROM entry_links WHERE entry_id = ${op.id}::uuid AND user_id = ${userId}::uuid)`,
          ),
        );
    case "untrash":
      return client
        .update(entries)
        .set({ shelf: "own", updatedAt: now })
        .where(and(own(op.id), eq(entries.shelf, "trash")));
    default:
      return toStatement(client, userId, op, now);
  }
}

/**
 * Game marks of a Codex push. IGDB is asked once (before any write), then: owner-scoped reads, the
 * pure plan, and every write of the push in one `db.batch`, so a mark is all or nothing. Two
 * devices pushing the same new game race on the link's primary key or the `game_id` unique index;
 * the loser's batch rolls back whole and the push is planned again from the winner's state.
 */
export async function pushGameMarks(
  userId: string,
  marks: readonly GameMark[],
): Promise<PushOutcome> {
  const client = db();
  let links = await readLinks(client, userId, marks);
  const gameIds = await resolveGameIds(client, userId, marks, links);

  for (let attempt = 1; ; attempt += 1) {
    const candidates = await readCandidates(client, userId, marks, links, gameIds);
    // A title match already linked to another id of the same store is another edition.
    const known = new Set(links.map((link) => `${link.platform}:${link.platformId}`));
    const candidateLinks = (
      await readEntryLinks(
        client,
        userId,
        candidates.map((candidate) => candidate.id),
      )
    ).filter((link) => !known.has(`${link.platform}:${link.platformId}`));
    const plan = planGamePush(
      marks,
      [...links, ...candidateLinks],
      candidates,
      gameIds,
      Date.now(),
      () => crypto.randomUUID(),
    );
    try {
      await ensureCapacity(client, userId, plan.creates);
      const now = new Date();
      const [first, ...rest] = plan.ops.map((op) => toGameStatement(client, userId, op, now));
      if (first !== undefined) await client.batch([first, ...rest]);
      return { applied: plan.applied, skipped: plan.skipped, results: plan.results };
    } catch (error) {
      if (pgErrorCode(error) !== PG_UNIQUE_VIOLATION) throw error;
      if (attempt >= GAME_PUSH_ATTEMPTS) {
        throw new HttpError(
          409,
          "conflict",
          "Another device is pushing the same games. Try again.",
        );
      }
      links = await readLinks(client, userId, marks);
    }
  }
}
