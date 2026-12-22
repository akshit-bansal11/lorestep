import { NEGATIVE_CACHE_TTL_MS } from "@/constants/http/rate-limits";
import { IGDB_BATCH, POSTER_CONCURRENCY, TITLE_CACHE_TTL_MS } from "@/constants/titles/titles";
import orderPosters from "@/data/order-posters.json";
import { requireBudget, takeBudget } from "@/lib/http/outbound-budget";
import { createTtlCache } from "@/lib/metadata/cache";
import { fetchIgdbPosters, fetchIgdbTitle } from "@/lib/titles/igdb-title";
import { fetchTmdbTitle } from "@/lib/titles/tmdb-title";
import type { TitleDetails, TitleRef } from "@/types/titles/title";
import type { StoredPosters } from "@/utils/titles/merge-posters";
import { refKey } from "@/utils/titles/ref-query";

/** Resolved by scripts/match-order-ids.mjs, so a page build does not depend on provider rate limits. */
const stored: StoredPosters = orderPosters;

/** Per-instance and best-effort, like the metadata cache; the pages above it are ISR. */
const details = createTtlCache<TitleDetails>(TITLE_CACHE_TTL_MS);
const posters = createTtlCache<string>(TITLE_CACHE_TTL_MS);
/** Refs the provider had nothing for, or failed on. */
const missed = createTtlCache<true>(NEGATIVE_CACHE_TTL_MS);

/**
 * Details for one title. Null when the provider is unconfigured, failed or has no such id; throws
 * the 503 once the provider's budget is spent.
 */
export async function getTitleDetails(ref: TitleRef): Promise<TitleDetails | null> {
  const key = refKey(ref);
  const hit = details.get(key);
  if (hit !== undefined) return hit;
  if (missed.get(key) !== undefined) return null;
  await requireBudget(ref.source, ref.source === "tmdb" ? "TMDB" : "IGDB", 1);
  return loadDetails(ref);
}

/** The provider call behind `getTitleDetails`, for a caller that has already taken the budget. */
async function loadDetails(ref: TitleRef): Promise<TitleDetails | null> {
  const key = refKey(ref);
  const fresh =
    ref.source === "tmdb" ? await fetchTmdbTitle(ref.kind, ref.id) : await fetchIgdbTitle(ref.id);
  if (fresh === null) {
    missed.set(key, true);
    return null;
  }
  details.set(key, fresh);
  if (fresh.poster !== null) posters.set(key, fresh.poster);
  return fresh;
}

/**
 * Poster URL per ref key, for the refs that have one: the stored URL first, a live lookup only for
 * refs without one. A failure or a missing poster just leaves
 * the key out, so the page renders a placeholder instead of erroring.
 */
export async function getPosters(refs: readonly TitleRef[]): Promise<Map<string, string>> {
  const found = new Map<string, string>();
  const missing: TitleRef[] = [];
  for (const ref of refs) {
    const hit = stored[refKey(ref)] ?? posters.get(refKey(ref));
    if (hit === undefined) missing.push(ref);
    else found.set(refKey(ref), hit);
  }

  const igdb = missing.flatMap((ref) => (ref.source === "igdb" ? [ref] : []));
  const { allowed } = await takeBudget("igdb", Math.ceil(igdb.length / IGDB_BATCH));
  const covers = allowed
    ? await fetchIgdbPosters(igdb.map((ref) => ref.id))
    : new Map<number, string>();
  for (const ref of igdb) {
    const url = covers.get(ref.id);
    if (url === undefined) continue;
    posters.set(refKey(ref), url);
    found.set(refKey(ref), url);
  }

  const tmdb = missing.filter((ref) => ref.source === "tmdb" && !missed.get(refKey(ref)));
  for (let start = 0; start < tmdb.length; start += POSTER_CONCURRENCY) {
    const batch = tmdb.slice(start, start + POSTER_CONCURRENCY);
    // Over budget, the remaining rows keep their placeholder.
    if (!(await takeBudget("tmdb", batch.length)).allowed) break;
    const results = await Promise.all(batch.map((ref) => loadDetails(ref)));
    batch.forEach((ref, index) => {
      const poster = results[index]?.poster;
      if (poster) found.set(refKey(ref), poster);
    });
  }
  return found;
}
