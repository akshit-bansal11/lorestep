import { and, eq, isNull } from "drizzle-orm";

import { EXT_SOURCES } from "@/constants/log/entries";
import { db } from "@/lib/db/client";
import { entries } from "@/lib/db/schema";
import { getAltTitles } from "@/lib/metadata/alt-titles/fetch-alt-titles";
import type { DuplicateRequest } from "@/schemas/log/duplicate";
import type { DuplicateMatch, ExistingEntry } from "@/types/log/duplicate";
import { findDuplicates } from "@/utils/log/find-duplicates";
import { isMediaKind } from "@/utils/log/media-kind";

/**
 * The caller's own live entries (archived ones included, marked) that look like `input`. Reads only `userId`'s rows (the per-user
 * cap of 5000 bounds the load). A failing provider lookup only drops the alt-title rule.
 */
export async function findDuplicatesFor(
  userId: string,
  input: DuplicateRequest,
): Promise<DuplicateMatch[]> {
  const ext = input.ext ?? null;
  const [rows, altTitles] = await Promise.all([
    db()
      .select({
        id: entries.id,
        kind: entries.kind,
        title: entries.title,
        extSource: entries.extSource,
        extId: entries.extId,
        gameId: entries.gameId,
        archivedAt: entries.archivedAt,
      })
      .from(entries)
      .where(and(eq(entries.userId, userId), isNull(entries.deletedAt))),
    getAltTitles({ kind: input.kind, ext }),
  ]);

  const existing = rows.flatMap((row): ExistingEntry[] =>
    isMediaKind(row.kind)
      ? [
          {
            id: row.id,
            kind: row.kind,
            title: row.title,
            extSource: EXT_SOURCES.find((source) => source === row.extSource) ?? null,
            extId: row.extId,
            gameId: row.gameId,
            archived: row.archivedAt != null,
          },
        ]
      : [],
  );

  return findDuplicates(
    { kind: input.kind, title: input.title, ext, gameId: input.gameId ?? null, altTitles },
    existing,
  );
}
