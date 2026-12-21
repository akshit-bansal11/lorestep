import type { Folder, Membership } from "@/types/folders";
import { subtreeIds } from "./folder-tree";

export function deleteSummary(
  folders: readonly Folder[],
  memberships: readonly Membership[],
  id: number,
): { subfolders: number; games: number } {
  const subtree = subtreeIds(folders, id);
  const subfolders = subtree.has(id) ? subtree.size - 1 : 0;
  const gameIds = new Set<number>();
  for (const membership of memberships) {
    if (subtree.has(membership.folderId)) {
      gameIds.add(membership.gameId);
    }
  }
  return { subfolders, games: gameIds.size };
}
