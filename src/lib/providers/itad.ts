import { FETCH_TIMEOUT_MS } from "@/constants/metadata/metadata";
import { HttpError } from "@/lib/http/http-error";

const LOOKUP_URL = "https://api.isthereanydeal.com/games/lookup/v1";
const PRICES_URL = "https://api.isthereanydeal.com/games/prices/v3";
/** ITAD throttles aggressively; 60 lookups fired at once reliably earns a 429. */
const LOOKUP_CONCURRENCY = 4;
const RETRY_DELAY_MS = 1200;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const rateLimited = (response: Response) =>
  new HttpError(
    429,
    "provider_rate_limited",
    "IsThereAnyDeal is rate limiting this key. Wait a minute and try again.",
    { "Retry-After": response.headers.get("retry-after") ?? "60" },
  );

const unreachable = () =>
  new HttpError(503, "provider_unavailable", "IsThereAnyDeal did not answer.", {
    "Retry-After": "60",
  });

/** One ITAD call with a timeout; a network error or timeout is a 503. */
async function send(url: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(url, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
  } catch {
    throw unreachable();
  }
}

/** The body as JSON; a read that times out or is cut short is the same 503. */
const body = (response: Response): Promise<unknown> =>
  response.json().catch(() => {
    throw unreachable();
  });

const unavailable = (status: number) =>
  new HttpError(502, "provider_unavailable", `IsThereAnyDeal responded ${status}.`);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A provider deal link, kept only when it is https (it lands in an `href`, SEC-28). */
export const httpsOnly = (url: string) =>
  URL.canParse(url) && new URL(url).protocol === "https:" ? url : "";

/**
 * Look up an ITAD game UUID by title. Retries once on 429, then throws `HttpError(429)`. A 5xx throws
 * `HttpError(502)` without a retry; any other non-ok status is `null`.
 */
export async function lookupId(title: string, key: string): Promise<string | null> {
  const url = `${LOOKUP_URL}?key=${key}&title=${encodeURIComponent(title)}`;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const response = await send(url);

    // A throttled lookup is not "this game has no price" — reporting it as such
    // turns a fixable rate limit into a silent empty result. Retry once, then
    // surface it so the caller can tell the user what actually happened.
    if (response.status === 429) {
      if (attempt === 0) {
        await sleep(RETRY_DELAY_MS);
        continue;
      }
      throw rateLimited(response);
    }

    if (response.status >= 500) throw unavailable(response.status);
    if (!response.ok) return null;
    const payload = await body(response);
    const game = isRecord(payload) && isRecord(payload.game) ? payload.game : null;
    return game !== null && typeof game.id === "string" ? game.id : null;
  }
  return null;
}

/** Resolve `items` through `worker`, at most `LOOKUP_CONCURRENCY` in flight. */
export async function mapLimited<In, Out>(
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

/** Fetch raw ITAD `/games/prices/v3` JSON for the given ITAD game IDs. */
export async function fetchItadPrices(
  itadIds: readonly string[],
  key: string,
  country = "US",
  capacity = 1,
): Promise<unknown> {
  const params = `key=${key}&country=${encodeURIComponent(country)}&capacity=${capacity}`;
  const response = await send(`${PRICES_URL}?${params}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(itadIds),
  });
  if (response.status === 429) throw rateLimited(response);
  if (!response.ok) throw unavailable(response.status);
  return body(response);
}
