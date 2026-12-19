import { CODEX_PRICES_CACHE_TTL_MS } from "@/constants/sync/codex";
import { createTtlCache } from "@/lib/metadata/cache";
import { fetchItadPrices, httpsOnly, lookupId, mapLimited } from "@/lib/providers/itad";
import { resolveStoreGames } from "@/services/sync/resolve-store-games";
import type { CodexGamePrice, StoreKey } from "@/types/sync/store-game";
import { storeKey } from "@/utils/sync/store-key";

const priceCache = createTtlCache<CodexGamePrice>(CODEX_PRICES_CACHE_TTL_MS);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const finiteNonNegative = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined;

const nonEmptyString = (value: unknown): string | undefined =>
  typeof value === "string" && value.trim() !== "" ? value : undefined;

const normalizeCountry = (country: string): string => {
  const upper = country.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(upper) ? upper : "US";
};

const cacheKey = (country: string, keyStr: string): string => `${country}:${keyStr}`;

function pickCheapestDeal(deals: unknown): Record<string, unknown> | null {
  if (!Array.isArray(deals)) return null;

  let best: Record<string, unknown> | null = null;
  let bestAmount = Number.POSITIVE_INFINITY;

  for (const deal of deals) {
    if (!isRecord(deal)) continue;
    if (best === null) best = deal;

    const amount = isRecord(deal.price) ? finiteNonNegative(deal.price.amount) : undefined;
    if (amount !== undefined && amount < bestAmount) {
      bestAmount = amount;
      best = deal;
    }
  }
  return best;
}

/**
 * Pure: map one ITAD `/games/prices/v3` row into `CodexGamePrice`.
 * Omits any field ITAD did not return (never invents currency, prices, or `releasePrice`).
 * Keeps `url` only when it is `https`.
 */
export function mapItadPriceEntry(
  key: string,
  entry: unknown,
  updatedAt: string,
): CodexGamePrice | null {
  if (!isRecord(entry)) return null;

  const bestDeal = pickCheapestDeal(entry.deals);
  const priceObj = bestDeal !== null && isRecord(bestDeal.price) ? bestDeal.price : null;
  const regularObj = bestDeal !== null && isRecord(bestDeal.regular) ? bestDeal.regular : null;
  const historyAll =
    isRecord(entry.historyLow) && isRecord(entry.historyLow.all) ? entry.historyLow.all : null;

  const current = priceObj !== null ? finiteNonNegative(priceObj.amount) : undefined;
  const regular = regularObj !== null ? finiteNonNegative(regularObj.amount) : undefined;
  const historicLow = historyAll !== null ? finiteNonNegative(historyAll.amount) : undefined;
  if (current === undefined && regular === undefined && historicLow === undefined) return null;

  const currency =
    (priceObj !== null ? nonEmptyString(priceObj.currency) : undefined) ??
    (regularObj !== null ? nonEmptyString(regularObj.currency) : undefined) ??
    (historyAll !== null ? nonEmptyString(historyAll.currency) : undefined);
  if (currency === undefined) return null;

  const url =
    bestDeal !== null && typeof bestDeal.url === "string" ? httpsOnly(bestDeal.url) : "";

  const mapped: CodexGamePrice = { key, currency, updatedAt };
  if (current !== undefined) mapped.current = current;
  if (regular !== undefined) mapped.regular = regular;
  if (historicLow !== undefined) mapped.historicLow = historicLow;
  if (url !== "") mapped.url = url;
  return mapped;
}

/**
 * Fetch Codex game prices from IsThereAnyDeal, cached >= 6h per game and country.
 * Missing config, unknown keys, and provider failures are omitted with a warning; never throws.
 */
export async function codexGamePrices(
  keys: readonly StoreKey[],
  country: string,
): Promise<CodexGamePrice[]> {
  const region = normalizeCountry(country);
  const ordered: string[] = [];
  const seen = new Set<string>();
  const results = new Map<string, CodexGamePrice>();
  const uncached: StoreKey[] = [];

  for (const key of keys) {
    const keyStr = storeKey(key);
    if (seen.has(keyStr)) continue;
    seen.add(keyStr);
    ordered.push(keyStr);

    const cached = priceCache.get(cacheKey(region, keyStr));
    if (cached !== undefined) results.set(keyStr, cached);
    else uncached.push(key);
  }

  if (uncached.length > 0) {
    const itadKey = process.env.ITAD_API_KEY;
    if (itadKey === undefined || itadKey === "") {
      console.warn("codexGamePrices: ITAD_API_KEY is not configured");
    } else {
      try {
        const resolved = await resolveStoreGames(uncached);
        const lookupTargets: { keyStr: string; title: string }[] = [];
        for (const key of uncached) {
          const keyStr = storeKey(key);
          const game = resolved.get(keyStr);
          if (game !== undefined) lookupTargets.push({ keyStr, title: game.title });
        }

        const looked = await mapLimited(lookupTargets, async ({ keyStr, title }) => ({
          keyStr,
          itadId: await lookupId(title, itadKey),
        }));

        const keysByItadId = new Map<string, string[]>();
        for (const { keyStr, itadId } of looked) {
          if (itadId === null) continue;
          const group = keysByItadId.get(itadId);
          if (group === undefined) keysByItadId.set(itadId, [keyStr]);
          else group.push(keyStr);
        }

        if (keysByItadId.size > 0) {
          const payload = await fetchItadPrices([...keysByItadId.keys()], itadKey, region);
          const updatedAt = new Date().toISOString();
          if (Array.isArray(payload)) {
            for (const entry of payload) {
              if (!isRecord(entry) || typeof entry.id !== "string") continue;
              const matchedKeys = keysByItadId.get(entry.id);
              if (matchedKeys === undefined) continue;
              for (const keyStr of matchedKeys) {
                const mapped = mapItadPriceEntry(keyStr, entry, updatedAt);
                if (mapped === null) continue;
                priceCache.set(cacheKey(region, keyStr), mapped);
                results.set(keyStr, mapped);
              }
            }
          }
        }
      } catch (error) {
        console.warn(
          "codexGamePrices: ITAD lookup failed",
          error instanceof Error ? error.name : typeof error,
        );
      }
    }
  }

  return ordered
    .map((keyStr) => results.get(keyStr))
    .filter((item): item is CodexGamePrice => item !== undefined);
}
