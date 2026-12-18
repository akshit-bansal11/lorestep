import type { Game } from "@/types/library";

const TITLE_COLLATOR = new Intl.Collator(undefined, {
  sensitivity: "base",
  numeric: true,
});

export function sortGames(games: readonly Game[]): Game[] {
  return [...games].sort((a, b) => {
    const byTitle = TITLE_COLLATOR.compare(a.title, b.title);
    if (byTitle !== 0) return byTitle;
    return a.id - b.id;
  });
}
