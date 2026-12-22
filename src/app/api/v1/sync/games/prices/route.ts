import { RATE_LIMITS } from "@/constants/http/rate-limits";
import { requireBearerUser } from "@/lib/auth/require-bearer-user";
import { requireCodexClient } from "@/lib/auth/require-codex-client";
import { enforceRateLimit } from "@/lib/http/enforce-rate-limit";
import { fail, ok } from "@/lib/http/respond";
import { codexGamePrices } from "@/services/sync/codex-game-prices";
import { codexCountry } from "@/utils/sync/codex-country";
import { parseGameKeys } from "@/utils/sync/parse-game-keys";

/** Codex only: `?games=steam:620,gog:123` (1 to 50), prices in the caller's country (default US). */
export async function GET(request: Request) {
  try {
    const user = await requireBearerUser(request);
    requireCodexClient(user);
    await enforceRateLimit(`codex-prices:${user.userId}`, RATE_LIMITS.codexPrices);
    const keys = parseGameKeys(new URL(request.url).searchParams.get("games"));
    const country = codexCountry(request.headers);
    const items = keys.length === 0 ? [] : await codexGamePrices(keys, country, user.userId);
    return ok({ items });
  } catch (error) {
    return fail(error, request);
  }
}
