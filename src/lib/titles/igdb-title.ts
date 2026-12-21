import { IGDB_BATCH } from "@/constants/titles/titles";
import { safeFetchJson } from "@/lib/http/safe-fetch";
import { coverUrl, type IgdbGameDetails, mapIgdbGame } from "@/lib/metadata/igdb";
import { getIgdbAccess, igdbHeaders } from "@/lib/providers/igdb-auth";
import type { TitleDetails } from "@/types/titles/title";

/** `storyline` is an IGDB Game field the shared mapper does not read. */
type IgdbTitle = IgdbGameDetails & { id?: number; storyline?: string };

const FIELDS =
  "name,summary,storyline,first_release_date,cover.url,involved_companies.company.name,involved_companies.company.logo.url,involved_companies.developer,involved_companies.publisher";

async function query(body: string): Promise<IgdbTitle[] | null> {
  const access = await getIgdbAccess();
  if (access === null) return null;
  const res = await safeFetchJson<IgdbTitle[]>("https://api.igdb.com/v4/games", {
    method: "POST",
    headers: igdbHeaders(access),
    body,
  });
  return res.ok && Array.isArray(res.data) ? res.data : null;
}

/** Pure: an IGDB game into a title card's shape. IGDB lists companies, not cast. */
export function mapIgdbTitle(game: IgdbTitle): TitleDetails {
  const mapped = mapIgdbGame(game);
  return {
    title: mapped.title ?? "",
    poster: mapped.image ?? null,
    synopsis: mapped.description ?? "",
    storyline: game.storyline?.trim() || null,
    year: mapped.year ?? null,
    cast: (mapped.people ?? []).map(({ name, role, image }) => ({ name, role, image })),
  };
}

export async function fetchIgdbTitle(id: number): Promise<TitleDetails | null> {
  const games = await query(`where id = ${id}; fields ${FIELDS}; limit 1;`);
  const game = games?.[0];
  return game === undefined ? null : mapIgdbTitle(game);
}

/** Cover URLs for many games, a few requests in all. Missing ids are absent from the result. */
export async function fetchIgdbPosters(ids: readonly number[]): Promise<Map<number, string>> {
  const posters = new Map<number, string>();
  for (let start = 0; start < ids.length; start += IGDB_BATCH) {
    const batch = ids.slice(start, start + IGDB_BATCH);
    const games = await query(
      `where id = (${batch.join(",")}); fields cover.url; limit ${IGDB_BATCH};`,
    );
    for (const game of games ?? []) {
      const url = coverUrl(game.cover?.url);
      if (game.id !== undefined && url !== null) posters.set(game.id, url);
    }
  }
  return posters;
}
