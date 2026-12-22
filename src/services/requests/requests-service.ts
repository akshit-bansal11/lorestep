import { and, desc, eq, getTableColumns, sql } from "drizzle-orm";

import { REQUEST_LIMITS } from "@/constants/requests/requests";
import { db } from "@/lib/db/client";
import { neonAuthUser, requests } from "@/lib/db/schema";
import type { RequestPage, RequestRow, RequestStatus } from "@/types/requests/request";

type NewRequest = Pick<RequestRow, "userId" | "kind" | "message" | "pagePath">;

export async function createRequest(values: NewRequest): Promise<void> {
  await db().insert(requests).values(values);
}

/**
 * One inbox page, newest first. `after` is the id of the last row already shown; the database
 * compares its own timestamps, so no precision is lost in a round trip through JavaScript. Callers
 * must have checked `isAdmin`.
 */
export async function listRequests(status: RequestStatus, after?: string): Promise<RequestPage> {
  const older =
    after === undefined
      ? undefined
      : sql`(${requests.createdAt}, ${requests.id}) < (SELECT created_at, id FROM requests WHERE id = ${after})`;
  const rows = await db()
    .select({
      ...getTableColumns(requests),
      email: neonAuthUser.email,
      emailVerified: neonAuthUser.emailVerified,
    })
    .from(requests)
    .innerJoin(neonAuthUser, eq(neonAuthUser.id, requests.userId))
    .where(and(eq(requests.status, status), older))
    .orderBy(desc(requests.createdAt), desc(requests.id))
    .limit(REQUEST_LIMITS.pageSize + 1);
  const page = rows.slice(0, REQUEST_LIMITS.pageSize);
  return { rows: page, next: rows.length > page.length ? (page.at(-1)?.id ?? null) : null };
}

/** False when no request has this id. Callers must have checked `isAdmin`. */
export async function setRequestStatus(id: string, status: RequestStatus): Promise<boolean> {
  const changed = await db()
    .update(requests)
    .set({ status })
    .where(eq(requests.id, id))
    .returning({ id: requests.id });
  return changed.length > 0;
}
