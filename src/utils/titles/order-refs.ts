import orderIds from "@/data/order-ids.json";
import type { Game } from "@/types/canon/canon";
import type { OrderIds, TitleRef } from "@/types/titles/title";

const ids: OrderIds = orderIds;

/** The TMDB ref matched for a watch-order entry, or null until the match run has covered it. */
export function screenRef(franchiseId: string, entryId: string): TitleRef | null {
  const hit = ids.screen[`${franchiseId}/${entryId}`];
  return hit === undefined
    ? null
    : { source: "tmdb", kind: hit.kind === "tv" ? "tv" : "movie", id: hit.id };
}

/** The IGDB ref for a game: the matched id, else the one enrichment stored, else null. */
export function gameRef(game: Pick<Game, "id" | "sources">): TitleRef | null {
  const id = ids.games[game.id] ?? game.sources?.igdbId ?? null;
  return id === null ? null : { source: "igdb", id };
}
