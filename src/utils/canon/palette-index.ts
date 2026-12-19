import type { Franchise } from "@/types/canon/canon";
import type { PaletteFranchise } from "@/types/canon/search";

/** Shrinks full franchise records to only the fields the command palette searches. */
export function toPaletteIndex(franchises: readonly Franchise[]): PaletteFranchise[] {
  return franchises.map((franchise) => ({
    id: franchise.id,
    name: franchise.name,
    games: franchise.games.map((game) => ({
      id: game.id,
      title: game.title,
      year: game.year,
    })),
  }));
}
