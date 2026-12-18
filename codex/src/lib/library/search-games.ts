import { PLATFORM_LABELS } from "@/constants/labels";
import type { Game } from "@/types/library";

export function fold(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export function searchGames(games: Game[], query: string): Game[];
export function searchGames(games: readonly Game[], query: string): readonly Game[];
export function searchGames(games: readonly Game[], query: string): readonly Game[] {
  const trimmed = fold(query).trim();
  if (trimmed.length === 0) return games;

  const terms = trimmed.split(/\s+/);
  return games.filter((game) => {
    const title = fold(game.title);
    const platform = fold(PLATFORM_LABELS[game.platform]);
    return terms.every((term) => title.includes(term) || platform.includes(term));
  });
}
