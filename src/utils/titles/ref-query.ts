import type { TitleRef } from "@/types/titles/title";

/** Stable key for a ref: cache keys and poster maps. */
export function refKey(ref: TitleRef): string {
  return ref.source === "tmdb" ? `tmdb:${ref.kind}:${ref.id}` : `igdb:${ref.id}`;
}

/** Query string for `GET /api/titles`. */
export function refQuery(ref: TitleRef): string {
  return ref.source === "tmdb"
    ? `source=tmdb&kind=${ref.kind}&id=${ref.id}`
    : `source=igdb&id=${ref.id}`;
}
