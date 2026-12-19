import type { MenuTarget } from "@/types/shell/menu";

/** The game or folder a right-click landed on, read from data-game-id / data-folder-id. */
export function menuTarget(target: Element): MenuTarget | null {
  const item = target.closest<HTMLElement>("[data-game-id], [data-folder-id]");
  if (!item) return null;
  const { gameId, folderId } = item.dataset;
  if (folderId !== undefined) return { kind: "folder", id: Number(folderId) };
  if (gameId !== undefined) return { kind: "game", id: Number(gameId) };
  return null;
}
