import { after } from "next/server";

import { RATE_LIMITS } from "@/constants/http/rate-limits";
import { ENRICH_BATCH_SIZE } from "@/constants/metadata/enrich";
import { SYNC_LIMITS } from "@/constants/sync/sync";
import { requireBearerUser } from "@/lib/auth/require-bearer-user";
import { requireCodexClient } from "@/lib/auth/require-codex-client";
import { enforceRateLimit } from "@/lib/http/enforce-rate-limit";
import { HttpError } from "@/lib/http/http-error";
import { takeBudget } from "@/lib/http/outbound-budget";
import { readJson } from "@/lib/http/read-json";
import { fail, ok } from "@/lib/http/respond";
import { syncPushSchema } from "@/schemas/sync/push";
import { enrichEntries } from "@/services/metadata/enrich-entries";
import { pushAll } from "@/services/sync/push-all";

/**
 * Extension and Codex push: up to 200 marks, applied in order, last write wins, safe to resend.
 * A game mark from the extension is 403. After the response, the caller's new entries get their
 * year and poster looked up.
 */
export async function POST(request: Request) {
  try {
    const user = await requireBearerUser(request);
    const { userId } = user;
    await enforceRateLimit(`sync-push:${userId}`, RATE_LIMITS.syncPush);
    const body = syncPushSchema.safeParse(await readJson(request, SYNC_LIMITS.pushBytes));
    if (!body.success) {
      throw new HttpError(
        400,
        "invalid_body",
        "Check each mark's kind, platform, id, title and fields.",
      );
    }
    if (body.data.marks.some((mark) => mark.kind === "game")) requireCodexClient(user);
    const outcome = await pushAll(userId, body.data.marks);
    if (outcome.applied > 0) {
      after(async () => {
        try {
          // Over budget, the daily sweep picks these entries up.
          if (!(await takeBudget("tmdb", ENRICH_BATCH_SIZE)).allowed) return;
          await enrichEntries(userId);
        } catch (error) {
          console.error("Metadata enrichment after push failed", error);
        }
      });
    }
    return ok(outcome);
  } catch (error) {
    return fail(error, request);
  }
}
