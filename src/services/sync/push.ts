import { and, eq, inArray, isNull, lt, or, type SQL, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";

import { SYNC_KINDS } from "@/constants/sync/sync";
import { db } from "@/lib/db/client";
import { KEEP } from "@/lib/db/keep";
import { entries, entryLinks } from "@/lib/db/schema";
import { statusDatesInsert, statusDatesSet } from "@/lib/db/status-dates";
import { ensureCapacity } from "@/services/sync/ensure-capacity";
import { planPush } from "@/services/sync/plan-push";
import type { DbClient } from "@/types/db/db";
import type { PushOutcome, SyncCandidate, SyncMark, SyncOp } from "@/types/sync/sync";
import { normTitle } from "@/utils/log/norm-title";

/** The caller's links for these platform ids and the live entries they or the titles could hit. */
async function readState(client: DbClient, userId: string, marks: readonly SyncMark[]) {
  const platformIds = [...new Set(marks.map((mark) => mark.platformId))];
  const links = await client
    .select({
      platform: entryLinks.platform,
      platformId: entryLinks.platformId,
      entryId: entryLinks.entryId,
    })
    .from(entryLinks)
    .where(and(eq(entryLinks.userId, userId), inArray(entryLinks.platformId, platformIds)));

  const norms = [...new Set(marks.map((mark) => normTitle(mark.title)))].filter(Boolean);
  const reach: SQL[] = [];
  if (links.length > 0) reach.push(inArray(entries.id, [...new Set(links.map((l) => l.entryId))]));
  if (norms.length > 0) {
    const byTitle = and(inArray(entries.titleNorm, norms), inArray(entries.kind, [...SYNC_KINDS]));
    if (byTitle !== undefined) reach.push(byTitle);
  }
  if (reach.length === 0) return { links, candidates: [] };

  const rows = await client
    .select({
      id: entries.id,
      kind: entries.kind,
      titleNorm: entries.titleNorm,
      year: entries.year,
      status: entries.status,
      statusAt: entries.statusAt,
      keep: KEEP,
    })
    .from(entries)
    .where(and(eq(entries.userId, userId), isNull(entries.deletedAt), or(...reach)));
  const candidates: SyncCandidate[] = rows.map((row) => ({
    ...row,
    statusAt: row.statusAt?.getTime() ?? null,
  }));
  return { links, candidates };
}

/** One statement per planned write, every one scoped to the caller's `user_id`. */
export function toStatement(
  client: DbClient,
  userId: string,
  op: SyncOp,
  now: Date,
): BatchItem<"pg"> {
  switch (op.type) {
    case "create":
      return client.insert(entries).values({
        id: op.id,
        userId,
        kind: op.kind,
        title: op.title,
        titleNorm: op.titleNorm,
        year: op.year,
        status: op.status,
        statusAt: new Date(op.statusAt),
        ...statusDatesInsert(op.status, new Date(op.statusAt)),
      });
    case "status": {
      const at = new Date(op.statusAt);
      return client
        .update(entries)
        .set({
          status: op.status,
          statusAt: at,
          ...statusDatesSet(op.status, at),
          updatedAt: now,
          ...(op.remove ? { deletedAt: now } : {}),
        })
        .where(
          and(
            eq(entries.id, op.id),
            eq(entries.userId, userId),
            isNull(entries.deletedAt),
            // LWW again in the statement, so a concurrent newer write is never overwritten.
            or(isNull(entries.statusAt), lt(entries.statusAt, at)),
          ),
        );
    }
    case "link": {
      const stamp = op.at === undefined ? now : new Date(op.at);
      const insert = client.insert(entryLinks).values({
        userId,
        platform: op.platform,
        platformId: op.platformId,
        entryId: op.entryId,
        url: op.url,
        updatedAt: stamp,
      });
      // A fresh link is a plain insert: a device that linked the same store id first makes this
      // one a unique violation, and the push is planned again from the new state.
      if (op.fresh === true) return insert;
      return insert.onConflictDoUpdate({
        target: [entryLinks.userId, entryLinks.platform, entryLinks.platformId],
        set: {
          entryId: op.entryId,
          url: sql`coalesce(excluded.url, ${entryLinks.url})`,
          updatedAt: stamp,
        },
      });
    }
    case "touch":
      return client
        .update(entries)
        .set({ updatedAt: now })
        .where(and(eq(entries.id, op.id), eq(entries.userId, userId)));
  }
}

/**
 * POST /api/v1/sync/push: two owner-scoped reads, the pure plan, then every write in one
 * `db.batch` (one transaction on neon-http). 409 `limit` when the new entries would pass the cap.
 */
export async function pushMarks(userId: string, marks: readonly SyncMark[]): Promise<PushOutcome> {
  const client = db();
  const { links, candidates } = await readState(client, userId, marks);
  const plan = planPush(marks, links, candidates, Date.now(), () => crypto.randomUUID());

  await ensureCapacity(client, userId, plan.creates);

  const now = new Date();
  const [first, ...rest] = plan.ops.map((op) => toStatement(client, userId, op, now));
  if (first !== undefined) await client.batch([first, ...rest]);
  return { applied: plan.applied, skipped: plan.skipped, results: plan.results };
}
