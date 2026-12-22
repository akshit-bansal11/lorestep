import { sql } from "drizzle-orm";

import { RATE_LIMITS } from "@/constants/http/rate-limits";
import { db } from "@/lib/db/client";
import { clientIp } from "@/lib/http/client-ip";
import { enforceRateLimit } from "@/lib/http/enforce-rate-limit";
import { HttpError } from "@/lib/http/http-error";
import { fail, ok } from "@/lib/http/respond";

/** 200 when the database answers `select 1`, else 503. Public, IP-limited, and says nothing else. */
export async function GET(request: Request) {
  try {
    const ip = clientIp(request.headers);
    if (ip === null) {
      throw new HttpError(403, "ip_unresolved", "This request could not be attributed.");
    }
    await enforceRateLimit(`health:${ip}`, RATE_LIMITS.health);
    try {
      await db().execute(sql`select 1`);
    } catch {
      throw new HttpError(503, "unavailable", "Unavailable.");
    }
    return ok({ status: "ok" });
  } catch (error) {
    return fail(error, request);
  }
}
