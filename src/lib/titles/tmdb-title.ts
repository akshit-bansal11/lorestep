import { TMDB_IMAGE_BASE } from "@/constants/metadata/metadata";
import { CAST_MAX } from "@/constants/titles/titles";
import { safeFetchJson } from "@/lib/http/safe-fetch";
import type { TmdbCredits, TmdbDetails } from "@/lib/metadata/tmdb";
import { yearOf } from "@/lib/providers/format";
import { tmdbRequest } from "@/lib/providers/tmdb-request";
import type { TitleDetails } from "@/types/titles/title";

type TmdbWithCredits = TmdbDetails & { credits?: TmdbCredits };

const image = (path?: string | null) => (path ? `${TMDB_IMAGE_BASE}${path}` : null);

/** Pure: TMDB details with appended credits into a title card's shape. */
export function mapTmdbTitle(data: TmdbWithCredits): TitleDetails {
  const cast = (data.credits?.cast ?? []).flatMap((member) => {
    const name = member.name?.trim();
    return name
      ? [{ name, role: member.character?.trim() || "Cast", image: image(member.profile_path) }]
      : [];
  });
  return {
    title: data.title || data.name || "",
    poster: image(data.poster_path),
    synopsis: data.overview ?? "",
    storyline: null,
    year: yearOf(data.release_date || data.first_air_date) ?? null,
    cast: cast.slice(0, CAST_MAX),
  };
}

/** One TMDB title with its cast in a single call. Null when unconfigured, failed or not found. */
export async function fetchTmdbTitle(
  kind: "movie" | "tv",
  id: number,
): Promise<TitleDetails | null> {
  const request = tmdbRequest(`/${kind}/${id}`, { append_to_response: "credits" });
  if (request === null) return null;
  const res = await safeFetchJson<TmdbWithCredits>(request.url, request.init);
  return res.ok ? mapTmdbTitle(res.data) : null;
}
