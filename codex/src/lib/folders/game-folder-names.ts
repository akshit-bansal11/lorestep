import type { Folder, Membership } from "@/types/folders";

/** Names of the folders a game belongs to, in folder order. */
export function gameFolderNames(gameId: number, folders: Folder[], memberships: Membership[]) {
  return folders
    .filter((folder) => memberships.some((m) => m.folderId === folder.id && m.gameId === gameId))
    .map((folder) => ({ id: folder.id, name: folder.name }));
}
