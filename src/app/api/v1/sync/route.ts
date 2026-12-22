import { RATE_LIMITS } from "@/constants/http/rate-limits";
import { SYNC_KINDS } from "@/constants/sync/sync";
import { requireBearerUser } from "@/lib/auth/require-bearer-user";
import { requireCodexClient } from "@/lib/auth/require-codex-client";
import { enforceRateLimit } from "@/lib/http/enforce-rate-limit";
import { HttpError } from "@/lib/http/http-error";
import { fail, ok } from "@/lib/http/respond";
import { syncPullQuerySchema } from "@/schemas/sync/pull";
import { pullChanges } from "@/services/sync/pull";

/**
 * Extension and Codex pull: `?since&limit&kinds`, changes after the cursor, tombstones included.
 * The extension only ever sees its streaming kinds: asking for games is 403 and no `kinds` means
 * those kinds. Codex sends `kinds=game`.
 */
export async function GET(request: Request) {
  try {
    const user = await requireBearerUser(request);
    const { userId } = user;
    await enforceRateLimit(`sync-pull:${userId}`, RATE_LIMITS.syncPull);
    const query = syncPullQuerySchema.safeParse(
      Object.fromEntries(new URL(request.url).searchParams),
    );
    if (!query.success) {
      throw new HttpError(400, "invalid_query", "Check the since, limit and kinds parameters.");
    }
    if (query.data.kinds?.includes("game") === true) requireCodexClient(user);
    const kinds = query.data.kinds ?? (user.client === "codex" ? undefined : [...SYNC_KINDS]);
    return ok(await pullChanges(userId, { ...query.data, kinds }));
  } catch (error) {
    return fail(error, request);
  }
}
