import { ancestorIds } from "@/lib/folders/folder-tree";
import { browseGames } from "@/lib/library/browse-games";
import { emptyKind } from "@/lib/library/empty-kind";
import { resolveView } from "@/lib/library/view";
import { folderCounts, viewCounts } from "@/lib/library/view-games";
import { viewLabel } from "@/lib/library/view-label";
import type { Folder, Membership } from "@/types/folders";
import type { Game } from "@/types/library";
import type { BrowseArgs, BrowseResult } from "@/types/library/hooks";

const NO_GAMES: Game[] = [];
const NO_FOLDERS: Folder[] = [];
const NO_MEMBERSHIPS: Membership[] = [];

// Everything here is derived on each render, never stored (FE-08).
export function useBrowse({
  library,
  foldersState,
  view,
  query,
  sort,
  expanded,
  selectedId,
}: BrowseArgs): BrowseResult {
  const games = library.phase === "ready" ? library.games : NO_GAMES;
  const ready = foldersState.phase === "ready" ? foldersState : null;
  const folders = ready ? ready.folders : NO_FOLDERS;
  const memberships = ready ? ready.memberships : NO_MEMBERSHIPS;
  const activeView = resolveView(view, folders);
  const activeId = activeView.kind === "folder" ? activeView.id : null;
  const activeFolder = folders.find((folder) => folder.id === activeId) ?? null;
  const visible = browseGames(games, memberships, activeView, query, sort);
  const total = browseGames(games, memberships, activeView, "", sort).length;
  const ancestors = activeId === null ? [] : ancestorIds(folders, activeId);

  return {
    games,
    folders,
    memberships,
    activeView,
    activeFolder,
    title: activeView.kind === "smart" ? viewLabel(activeView.id) : (activeFolder?.name ?? ""),
    visible,
    total,
    counts: viewCounts(games),
    folderCounts: folderCounts(games, memberships),
    foldersError: foldersState.phase === "failed" ? foldersState.message : null,
    openIds: new Set([...expanded, ...ancestors]),
    selectedGame: visible.find((game) => game.id === selectedId) ?? null,
    kind: emptyKind(library, visible.length, query, activeView.kind === "folder"),
  };
}
