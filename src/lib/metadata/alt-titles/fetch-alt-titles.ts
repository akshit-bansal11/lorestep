import { safeFetchJson } from "@/lib/http/safe-fetch";
import {
  type IgdbAltTitleRow,
  type MalAltTitles,
  mapIgdbAltTitles,
  mapMalAltTitles,
  mapTmdbAltTitles,
  type TmdbAltTitlesResponse,
  type TmdbTranslationsResponse,
} from "@/lib/metadata/alt-titles/map-alt-titles";
import { createTtlCache } from "@/lib/metadata/cache";
import { getIgdbAccess, igdbHeaders } from "@/lib/providers/igdb-auth";
import { tmdbRequest } from "@/lib/providers/tmdb-request";
import type { ExtSource } from "@/types/log/duplicate";
import type { MediaKind } from "@/types/metadata/metadata";

export interface AltTitleCandidate {
  kind: MediaKind;
  ext: { source: ExtSource; id: string } | null;
}

/** Only provider ids that are plain digits reach a URL or a query. */
const NUMERIC_ID = /^\d+$/;

/** The "+" form waits on this lookup, so an outage costs one timeout, not three. */
const NO_RETRIES = 0;

const cache = createTtlCache<string[]>();

/** Null means "provider unavailable": the result is not cached so the next call retries. */
async function fetchTmdb(kind: MediaKind, id: string): Promise<string[] | null> {
  if (kind !== "movie" && kind !== "series") return null;
  const base = `/${kind === "series" ? "tv" : "movie"}/${id}`;
  const alt = tmdbRequest(`${base}/alternative_titles`);
  const translations = tmdbRequest(`${base}/translations`);
  if (alt === null || translations === null) return null;

  const [altRes, translationsRes] = await Promise.all([
    safeFetchJson<TmdbAltTitlesResponse>(alt.url, alt.init, NO_RETRIES),
    safeFetchJson<TmdbTranslationsResponse>(translations.url, translations.init, NO_RETRIES),
  ]);
  if (!altRes.ok && !translationsRes.ok) return null;
  return mapTmdbAltTitles(
    altRes.ok ? altRes.data : {},
    translationsRes.ok ? translationsRes.data : {},
  );
}

async function fetchMal(kind: MediaKind, id: string): Promise<string[] | null> {
  if (kind !== "anime" && kind !== "manga") return null;
  const clientId = process.env.MAL_CLIENT_ID;
  if (!clientId) return null;

  const res = await safeFetchJson<{ alternative_titles?: MalAltTitles }>(
    `https://api.myanimelist.net/v2/${kind}/${id}?fields=alternative_titles`,
    { headers: { "X-MAL-CLIENT-ID": clientId } },
    NO_RETRIES,
  );
  return res.ok ? mapMalAltTitles(res.data.alternative_titles) : null;
}

async function fetchIgdb(kind: MediaKind, id: string): Promise<string[] | null> {
  if (kind !== "game") return null;
  const access = await getIgdbAccess();
  if (access === null) return null;

  const res = await safeFetchJson<IgdbAltTitleRow[]>(
    "https://api.igdb.com/v4/games",
    {
      method: "POST",
      headers: igdbHeaders(access),
      body: `fields alternative_names.name; where id = ${id};`,
    },
    NO_RETRIES,
  );
  return res.ok && Array.isArray(res.data) ? mapIgdbAltTitles(res.data) : null;
}

async function fetchBySource(source: ExtSource, kind: MediaKind, id: string) {
  if (source === "tmdb") return fetchTmdb(kind, id);
  if (source === "mal") return fetchMal(kind, id);
  if (source === "igdb") return fetchIgdb(kind, id);
  return null;
}

/**
 * Other-language titles for a candidate, from its provider. Never throws and never blocks the
 * duplicate check: any failure, unconfigured provider or unsupported source gives `[]`, and the
 * matcher falls back to title and similarity matching. OMDb has no alternative titles.
 */
export async function getAltTitles(candidate: AltTitleCandidate): Promise<string[]> {
  const { ext, kind } = candidate;
  if (ext === null || !NUMERIC_ID.test(ext.id)) return [];

  const key = `${ext.source}:${kind}:${ext.id}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;

  try {
    const titles = await fetchBySource(ext.source, kind, ext.id);
    if (titles === null) return [];
    cache.set(key, titles);
    return titles;
  } catch (error) {
    console.warn("Alt-title lookup failed", {
      name: error instanceof Error ? error.name : "unknown",
    });
    return [];
  }
}
