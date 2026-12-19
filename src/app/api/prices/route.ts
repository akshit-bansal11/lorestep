import { RATE_LIMITS } from "@/constants/http/rate-limits";
import { clientIp } from "@/lib/http/client-ip";
import { enforceRateLimit } from "@/lib/http/enforce-rate-limit";
import { HttpError } from "@/lib/http/http-error";
import { readJson } from "@/lib/http/read-json";
import { fail, ok } from "@/lib/http/respond";
import { fetchItadPrices, httpsOnly, lookupId, mapLimited } from "@/lib/providers/itad";
import { PRICES_MAX_GAMES, pricesBodySchema } from "@/schemas/canon/prices";
import type { PriceMap, PriceQuote } from "@/types/canon/price";

/** 60 `{id, query}` pairs from today's catalog (~130 bytes each) fit several times over. */
const BODY_BYTES = 32_768;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

function readQuote(entry: unknown): { id: string; quote: PriceQuote } | null {
  if (!isRecord(entry)) return null;
  const { id, deals } = entry;
  if (typeof id !== "string" || !Array.isArray(deals)) return null;

  const deal = deals[0];
  if (!isRecord(deal)) return null;
  const price = isRecord(deal.price) ? deal.price : null;
  const shop = isRecord(deal.shop) ? deal.shop : null;
  const amount = price?.amount;
  if (typeof amount !== "number") return null;

  return {
    id,
    quote: {
      amount,
      currency: typeof price?.currency === "string" ? price.currency : "USD",
      shop: typeof shop?.name === "string" ? shop.name : "Unknown",
      cut: typeof deal.cut === "number" ? deal.cut : 0,
      url: typeof deal.url === "string" ? httpsOnly(deal.url) : "",
    },
  };
}

/** Current best price per game from IsThereAnyDeal. Public, so IP-limited (it spends the ITAD key). */
export async function POST(request: Request) {
  try {
    const ip = clientIp(request.headers);
    if (ip === null) {
      throw new HttpError(403, "ip_unresolved", "This request could not be attributed.");
    }
    await enforceRateLimit(`prices:${ip}`, RATE_LIMITS.prices);

    const key = process.env.ITAD_API_KEY;
    if (key === undefined || key === "") {
      throw new HttpError(
        501,
        "not_configured",
        "ITAD_API_KEY is not set. Add it to .env.local and restart the dev server.",
      );
    }

    const body = pricesBodySchema.safeParse(await readJson(request, BODY_BYTES));
    if (!body.success) {
      throw new HttpError(
        400,
        "invalid_body",
        `Expected { games: [{ id, query }] } with 1-${PRICES_MAX_GAMES} entries.`,
      );
    }
    return ok({ prices: await priceGames(body.data.games, key) });
  } catch (error) {
    if (error instanceof HttpError) return fail(error);
    console.error("Price lookup failed", error instanceof Error ? error.name : typeof error);
    return fail(new HttpError(502, "provider_unavailable", "Price lookup failed."));
  }
}

async function priceGames(
  games: readonly { id: string; query: string }[],
  key: string,
): Promise<PriceMap> {
  const looked = await mapLimited(games, async (game) => ({
    game,
    itadId: await lookupId(game.query, key),
  }));
  const byItadId = new Map<string, string>();
  for (const { game, itadId } of looked) {
    if (itadId !== null && !byItadId.has(itadId)) byItadId.set(itadId, game.id);
  }
  if (byItadId.size === 0) return {};

  const payload = await fetchItadPrices([...byItadId.keys()], key);
  const prices: PriceMap = {};
  if (Array.isArray(payload)) {
    for (const entry of payload) {
      const read = readQuote(entry);
      const gameId = read === null ? undefined : byItadId.get(read.id);
      if (read !== null && gameId !== undefined) prices[gameId] = read.quote;
    }
  }
  return prices;
}
