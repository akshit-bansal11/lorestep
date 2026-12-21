import type { Membership } from "@/types/folders";
import type { Game, ViewId } from "@/types/library";

function matchesView(game: Game, view: ViewId): boolean {
  if (view === "hidden") return game.hidden;
  if (game.hidden) return false;
  switch (view) {
    case "all":
      return true;
    case "installed":
      return game.installDir !== null;
    default:
      return game.platform === view;
  }
}

export function viewGames(games: readonly Game[], view: ViewId): Game[] {
  return games.filter((game) => matchesView(game, view));
}

export function folderGames(
  games: readonly Game[],
  memberships: readonly Membership[],
  folderId: number,
): Game[] {
  const memberIds = new Set<number>();
  for (const membership of memberships) {
    if (membership.folderId === folderId) memberIds.add(membership.gameId);
  }
  return games.filter((game) => !game.hidden && memberIds.has(game.id));
}

export function viewCounts(games: readonly Game[]): Record<ViewId, number> {
  const counts: Record<ViewId, number> = {
    all: 0,
    installed: 0,
    hidden: 0,
    steam: 0,
    epic: 0,
    gog: 0,
    ubisoft: 0,
    ea: 0,
    battlenet: 0,
    xbox: 0,
    amazon: 0,
    itch: 0,
    custom: 0,
  };
  for (const game of games) {
    if (game.hidden) {
      counts.hidden += 1;
      continue;
    }
    counts.all += 1;
    if (game.installDir !== null) counts.installed += 1;
    counts[game.platform] += 1;
  }
  return counts;
}

export function folderCounts(
  games: readonly Game[],
  memberships: readonly Membership[],
): Record<number, number> {
  const visibleIds = new Set<number>();
  for (const game of games) {
    if (!game.hidden) visibleIds.add(game.id);
  }
  const byFolder = new Map<number, Set<number>>();
  for (const membership of memberships) {
    if (!visibleIds.has(membership.gameId)) continue;
    let folderSet = byFolder.get(membership.folderId);
    if (!folderSet) {
      folderSet = new Set<number>();
      byFolder.set(membership.folderId, folderSet);
    }
    folderSet.add(membership.gameId);
  }
  const counts: Record<number, number> = {};
  for (const [folderId, ids] of byFolder) {
    counts[folderId] = ids.size;
  }
  return counts;
}
