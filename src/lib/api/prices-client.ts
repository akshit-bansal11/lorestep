import { apiRequest } from "@/lib/api/api-request";
import { pricesResponseSchema } from "@/schemas/canon/prices";
import type { ApiResult } from "@/types/api/api";
import type { Game } from "@/types/canon/canon";
import type { PriceMap } from "@/types/canon/price";

/** Prices for up to 60 games, keyed by catalog id; games with no listing are absent. */
export async function fetchPrices(
  games: readonly Pick<Game, "id" | "query">[],
): Promise<ApiResult<PriceMap>> {
  const result = await apiRequest("/api/prices", pricesResponseSchema, {
    method: "POST",
    json: { games: games.map((game) => ({ id: game.id, query: game.query })) },
  });
  return result.ok ? { ok: true, data: result.data.data.prices } : result;
}
