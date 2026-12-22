import { NEGATIVE_CACHE_TTL_MS, RATE_LIMITS } from "@/constants/http/rate-limits";
import { CODEX_PRICES_CACHE_TTL_MS } from "@/constants/sync/codex";
import { listPriceQueries } from "@/lib/db/queries";
import { clientIp } from "@/lib/http/client-ip";
import { enforceRateLimit } from "@/lib/http/enforce-rate-limit";
import { HttpError } from "@/lib/http/http-error";
import { requireBudget, requireShare } from "@/lib/http/outbound-budget";
import { readJson } from "@/lib/http/read-json";
import { fail, ok } from "@/lib/http/respond";
import { createTtlCache } from "@/lib/metadata/cache";
import { fetchItadPrices, httpsOnly, lookupId, mapLimited } from "@/lib/providers/itad";
import { PRICES_MAX_GAMES, pricesBodySchema } from "@/schemas/canon/prices";
import type { PriceMap, PriceQuote } from "@/types/canon/price";

/** Above the catalog's size, so one pass over every game does not evict its own start. */
const QUOTE_CACHE_ENTRIES = 2000;
const quotes = createTtlCache<PriceQuote>(CODEX_PRICES_CACHE_TTL_MS, QUOTE_CACHE_ENTRIES);
/** Ids with no catalog row or no ITAD listing. */
const misses = createTtlCache<true>(NEGATIVE_CACHE_TTL_MS);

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
    const ids = [...new Set(body.data.games.map((game) => game.id))];
    return ok({ prices: await priceGames(ids, key, ip) });
  } catch (error) {
    if (error instanceof HttpError) return fail(error, request);
    console.error("Price lookup failed", error instanceof Error ? error.name : typeof error);
    return fail(new HttpError(502, "provider_unavailable", "Price lookup failed."));
  }
}

/** Cached per id. The search title comes from the catalog; the caller's `query` is ignored. */
async function priceGames(ids: readonly string[], key: string, ip: string): Promise<PriceMap> {
  const prices: PriceMap = {};
  const uncached = ids.filter((id) => {
    const hit = quotes.get(id);
    if (hit !== undefined) prices[id] = hit;
    return hit === undefined && misses.get(id) === undefined;
  });
  if (uncached.length === 0) return prices;

  const games = await listPriceQueries(uncached);
  if (games.length > 0) {
    // One lookup per game, then one price call.
    await requireShare("itad", ip, games.length + 1);
    await requireBudget("itad", "IsThereAnyDeal", games.length + 1);
    for (const [id, quote] of await fetchQuotes(games, key)) {
      quotes.set(id, quote);
      prices[id] = quote;
    }
  }
  for (const id of uncached) if (prices[id] === undefined) misses.set(id, true);
  return prices;
}

async function fetchQuotes(
  games: readonly { id: string; query: string }[],
  key: string,
): Promise<Map<string, PriceQuote>> {
  const looked = await mapLimited(games, async (game) => ({
    game,
    itadId: await lookupId(game.query, key),
  }));
  const byItadId = new Map<string, string[]>();
  for (const { game, itadId } of looked) {
    if (itadId !== null) byItadId.set(itadId, [...(byItadId.get(itadId) ?? []), game.id]);
  }
  const found = new Map<string, PriceQuote>();
  if (byItadId.size === 0) return found;

  const payload = await fetchItadPrices([...byItadId.keys()], key);
  if (Array.isArray(payload)) {
    for (const entry of payload) {
      const read = readQuote(entry);
      if (read === null) continue;
      for (const id of byItadId.get(read.id) ?? []) found.set(id, read.quote);
    }
  }
  return found;
}
