import { RATE_LIMITS } from "@/constants/http/rate-limits";
import { clientIp } from "@/lib/http/client-ip";
import { enforceRateLimit } from "@/lib/http/enforce-rate-limit";
import { HttpError } from "@/lib/http/http-error";
import { readJson } from "@/lib/http/read-json";
import { fail, ok } from "@/lib/http/respond";
import { PRICES_MAX_GAMES, pricesBodySchema } from "@/schemas/canon/prices";
import type { PriceMap, PriceQuote } from "@/types/canon/price";

const LOOKUP_URL = "https://api.isthereanydeal.com/games/lookup/v1";
const PRICES_URL = "https://api.isthereanydeal.com/games/prices/v3";
/** 60 `{id, query}` pairs from today's catalog (~130 bytes each) fit several times over. */
const BODY_BYTES = 32_768;
/** ITAD throttles aggressively; 60 lookups fired at once reliably earns a 429. */
const LOOKUP_CONCURRENCY = 4;
const RETRY_DELAY_MS = 1200;

const rateLimited = () =>
  new HttpError(
    429,
    "provider_rate_limited",
    "IsThereAnyDeal is rate limiting this key. Wait a minute and try again.",
  );

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A provider deal link, kept only when it is https (it lands in an `href`, SEC-28). */
const httpsOnly = (url: string) =>
  URL.canParse(url) && new URL(url).protocol === "https:" ? url : "";

async function lookupId(title: string, key: string): Promise<string | null> {
  const url = `${LOOKUP_URL}?key=${key}&title=${encodeURIComponent(title)}`;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const response = await fetch(url, { cache: "no-store" });

    // A throttled lookup is not "this game has no price" — reporting it as such
    // turns a fixable rate limit into a silent empty result. Retry once, then
    // surface it so the caller can tell the user what actually happened.
    if (response.status === 429) {
      if (attempt === 0) {
        await sleep(RETRY_DELAY_MS);
        continue;
      }
      throw rateLimited();
    }

    if (!response.ok) return null;
    const payload: unknown = await response.json();
    const game = (payload as { game?: { id?: unknown } }).game;
    return typeof game?.id === "string" ? game.id : null;
  }
  return null;
}

/** Resolve `items` through `worker`, at most `LOOKUP_CONCURRENCY` in flight. */
async function mapLimited<In, Out>(
  items: readonly In[],
  worker: (item: In) => Promise<Out>,
): Promise<Out[]> {
  const results: Out[] = new Array<Out>(items.length);
  let cursor = 0;
  // Once one runner throws (an ITAD 429), the others stop taking items instead of spending more.
  let aborted = false;

  const runners = Array.from({ length: Math.min(LOOKUP_CONCURRENCY, items.length) }, async () => {
    while (!aborted && cursor < items.length) {
      const index = cursor;
      cursor += 1;
      const item = items[index];
      try {
        if (item !== undefined) results[index] = await worker(item);
      } catch (error) {
        aborted = true;
        throw error;
      }
    }
  });

  await Promise.all(runners);
  return results;
}

function readQuote(entry: unknown): { id: string; quote: PriceQuote } | null {
  if (entry === null || typeof entry !== "object") return null;
  const { id, deals } = entry as { id?: unknown; deals?: unknown };
  if (typeof id !== "string" || !Array.isArray(deals) || deals[0] === undefined) return null;

  const deal = deals[0] as {
    shop?: { name?: unknown };
    price?: { amount?: unknown; currency?: unknown };
    cut?: unknown;
    url?: unknown;
  };
  const amount = deal.price?.amount;
  if (typeof amount !== "number") return null;

  return {
    id,
    quote: {
      amount,
      currency: typeof deal.price?.currency === "string" ? deal.price.currency : "USD",
      shop: typeof deal.shop?.name === "string" ? deal.shop.name : "Unknown",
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

  const response = await fetch(`${PRICES_URL}?key=${key}&country=US&capacity=1`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify([...byItadId.keys()]),
    cache: "no-store",
  });
  if (response.status === 429) throw rateLimited();
  if (!response.ok) {
    throw new HttpError(
      502,
      "provider_unavailable",
      `IsThereAnyDeal responded ${response.status}.`,
    );
  }

  const payload: unknown = await response.json();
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
