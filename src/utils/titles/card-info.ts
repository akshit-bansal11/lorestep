import type { Game } from "@/types/canon/canon";
import type { ScreenEntry } from "@/types/canon/screen";
import type { TitleCardInfo } from "@/types/titles/title";
import { gameRef, screenRef } from "@/utils/titles/order-refs";

export function screenCardInfo(franchiseId: string, entry: ScreenEntry): TitleCardInfo {
  return {
    title: entry.name,
    year: entry.year,
    storyYear: entry.chronologicalYear,
    note: entry.note,
    ref: screenRef(franchiseId, entry.id),
  };
}

/** IGDB has no in-universe year, so a game's story year stays empty rather than guessed. */
export function gameCardInfo(game: Game): TitleCardInfo {
  return {
    title: game.title,
    year: game.year,
    storyYear: null,
    note: game.note,
    ref: gameRef(game),
  };
}
