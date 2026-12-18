import type { Membership } from "@/types/folders";
import type { Game, View } from "@/types/library";
import type { SortState } from "@/types/library/browse";
import { searchGames } from "./search-games";
import { sortByColumn } from "./sort-by-column";
import { folderGames, viewGames } from "./view-games";

export function browseGames(
  games: readonly Game[],
  memberships: readonly Membership[],
  view: View,
  query: string,
  sort: SortState,
): Game[] {
  const inView =
    view.kind === "smart"
      ? viewGames(games, view.id)
      : folderGames(games, memberships, view.id);
  const matched = searchGames(inView, query);
  return sortByColumn(matched, sort);
}
