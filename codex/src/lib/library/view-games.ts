import type { Game, ViewId } from "@/types/library";

function matchesView(game: Game, view: ViewId): boolean {
  switch (view) {
    case "all":
      return true;
    case "installed":
      return game.installDir !== null;
    case "steam":
    case "epic":
    case "gog":
      return game.platform === view;
  }
}

export function viewGames(games: readonly Game[], view: ViewId): Game[] {
  return games.filter((game) => matchesView(game, view));
}

export function viewCounts(games: readonly Game[]): Record<ViewId, number> {
  const counts: Record<ViewId, number> = {
    all: games.length,
    installed: 0,
    steam: 0,
    epic: 0,
    gog: 0,
  };
  for (const game of games) {
    if (game.installDir !== null) counts.installed += 1;
    counts[game.platform] += 1;
  }
  return counts;
}
