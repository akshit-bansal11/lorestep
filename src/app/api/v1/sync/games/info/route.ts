import { RATE_LIMITS } from "@/constants/http/rate-limits";
import { requireBearerUser } from "@/lib/auth/require-bearer-user";
import { requireCodexClient } from "@/lib/auth/require-codex-client";
import { enforceRateLimit } from "@/lib/http/enforce-rate-limit";
import { fail, ok } from "@/lib/http/respond";
import { codexGameInfo } from "@/services/sync/codex-game-info";
import { parseGameKeys } from "@/utils/sync/parse-game-keys";

/** Codex only: `?games=steam:620,gog:123` (1 to 50), unknown or unparseable keys omitted. */
export async function GET(request: Request) {
  try {
    const user = await requireBearerUser(request);
    requireCodexClient(user);
    await enforceRateLimit(`codex-info:${user.userId}`, RATE_LIMITS.codexInfo);
    const keys = parseGameKeys(new URL(request.url).searchParams.get("games"));
    return ok({ items: keys.length === 0 ? [] : await codexGameInfo(keys, user.userId) });
  } catch (error) {
    return fail(error, request);
  }
}
