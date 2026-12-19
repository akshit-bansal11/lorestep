import { and, count, eq, isNull } from "drizzle-orm";

import { ENTRY_LIMITS } from "@/constants/log/entries";
import { entries } from "@/lib/db/schema";
import { HttpError } from "@/lib/http/http-error";
import type { DbClient } from "@/types/db/db";

/**
 * 409 `limit` when `creates` new entries would pass the per-user cap.
 * ponytail: read-then-write cap; two concurrent pushes can pass it by a few rows.
 */
export async function ensureCapacity(
  client: DbClient,
  userId: string,
  creates: number,
): Promise<void> {
  if (creates === 0) return;
  const [row] = await client
    .select({ live: count() })
    .from(entries)
    .where(and(eq(entries.userId, userId), isNull(entries.deletedAt)));
  if ((row?.live ?? 0) + creates > ENTRY_LIMITS.perUser) {
    throw new HttpError(409, "limit", `Your library is full (${ENTRY_LIMITS.perUser} entries).`);
  }
}
