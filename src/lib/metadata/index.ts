import { createTtlCache } from "@/lib/metadata/cache";
import { fetchIgdbMetadata } from "@/lib/metadata/igdb";
import { LookupError } from "@/lib/metadata/lookup-error";
import { fetchMalMetadata } from "@/lib/metadata/mal";
import { matchMal } from "@/lib/metadata/mal-match";
import { mergeMetadata } from "@/lib/metadata/merge";
import { fetchOmdbMetadata } from "@/lib/metadata/omdb";
import { fetchTmdbMetadata } from "@/lib/metadata/tmdb";
import type { MetadataParams } from "@/schemas/log/metadata";
import type { MetadataResult } from "@/types/metadata/metadata";
import { normTitle } from "@/utils/log/norm-title";

const cache = createTtlCache<MetadataResult>();

/**
 * The MyAnimeList id an entry without one is filed under: the one anime whose title matches
 * exactly. Null when there is no match, the match is ambiguous or MAL cannot be searched; a MAL
 * outage reads as "no details" here, never as a failed popup.
 */
async function findMalId(
  kind: "anime" | "manga",
  title: string | undefined,
  year: number | null,
): Promise<string | null> {
  if (title === undefined) return null;
  try {
    return (await matchMal(title, normTitle(title), year, kind))?.id ?? null;
  } catch (error) {
    if (error instanceof LookupError) return null;
    throw error;
  }
}

async function fetchMetadata({
  type,
  id,
  title,
  year,
}: MetadataParams): Promise<MetadataResult | null> {
  if (type === "movie" || type === "series") {
    const [tmdb, omdb] = await Promise.all([
      fetchTmdbMetadata(id ?? null, title ?? null, type, year),
      fetchOmdbMetadata(id ?? null, title ?? null, type, year),
    ]);
    return mergeMetadata(tmdb, omdb);
  }
  if (type === "game") return fetchIgdbMetadata(id ?? null, title ?? null);
  const malId = id ?? (await findMalId(type, title, year ? Number(year) : null));
  return malId === null ? null : fetchMalMetadata(malId, type);
}

/** Enriched metadata for one title, merged across providers; `data` is null when none knows it. */
export async function getMetadata(
  params: MetadataParams,
): Promise<{ data: MetadataResult | null; cached: boolean }> {
  // JSON, not a joined string: a title holding the separator cannot collide with another key.
  const key = JSON.stringify([
    params.type,
    params.id ?? null,
    params.title ?? null,
    params.year ?? null,
  ]);
  const hit = cache.get(key);
  if (hit !== undefined) return { data: hit, cached: true };

  const data = await fetchMetadata(params);
  if (data !== null) cache.set(key, data);
  return { data, cached: false };
}
