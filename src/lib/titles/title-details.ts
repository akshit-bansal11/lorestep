import orderPosters from "@/data/order-posters.json";
import { POSTER_CONCURRENCY, TITLE_CACHE_TTL_MS } from "@/constants/titles/titles";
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

/** Details for one title. Null when the provider is unconfigured, failed or has no such id. */
export async function getTitleDetails(ref: TitleRef): Promise<TitleDetails | null> {
  const key = refKey(ref);
  const hit = details.get(key);
  if (hit !== undefined) return hit;
  const fresh =
    ref.source === "tmdb" ? await fetchTmdbTitle(ref.kind, ref.id) : await fetchIgdbTitle(ref.id);
  if (fresh === null) return null;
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
  const covers = await fetchIgdbPosters(igdb.map((ref) => ref.id));
  for (const ref of igdb) {
    const url = covers.get(ref.id);
    if (url === undefined) continue;
    posters.set(refKey(ref), url);
    found.set(refKey(ref), url);
  }

  const tmdb = missing.filter((ref) => ref.source === "tmdb");
  for (let start = 0; start < tmdb.length; start += POSTER_CONCURRENCY) {
    const batch = tmdb.slice(start, start + POSTER_CONCURRENCY);
    const results = await Promise.all(batch.map((ref) => getTitleDetails(ref)));
    batch.forEach((ref, index) => {
      const poster = results[index]?.poster;
      if (poster) found.set(refKey(ref), poster);
    });
  }
  return found;
}
