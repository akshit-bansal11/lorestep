import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { db } from "@/lib/db/client";
import { createRequest, listRequests } from "@/services/requests/requests-service";

/**
 * The inbox join against real Postgres and Neon Auth's own user table, which a mock cannot prove.
 * Runs only where DATABASE_URL is set: the browser-test job in CI.
 */
describe.skipIf(!process.env.DATABASE_URL)("request inbox on Postgres", () => {
  const userId = crypto.randomUUID();
  const email = `inbox-${userId}@example.com`;

  beforeAll(async () => {
    await db().execute(sql`
      INSERT INTO neon_auth."user" (id, name, email, "emailVerified", "createdAt", "updatedAt")
      VALUES (${userId}::uuid, 'Inbox test', ${email}, false, now(), now())`);
  });

  // The request goes with its sender: the foreign key cascades.
  afterAll(async () => {
    await db().execute(sql`DELETE FROM neon_auth."user" WHERE id = ${userId}::uuid`);
  });

  it("returns a request with its sender's email and verified flag", async () => {
    await createRequest({ userId, kind: "other", message: "Database test.", pagePath: "/games" });
    const { rows } = await listRequests("open");
    expect(rows.find((row) => row.userId === userId)).toMatchObject({
      email,
      emailVerified: false,
    });
  });
});
