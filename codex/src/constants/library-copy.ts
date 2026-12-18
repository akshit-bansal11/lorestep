export const STARTING_LABEL = "Starting…";
export const NOT_INSTALLED_LABEL = "Not installed";
export const INSTALLED_LABEL = "Installed";
export const CLEAR_SEARCH_LABEL = "Clear search";
export const SKIP_LINK_LABEL = "Skip to games";
export const APP_TITLE = "Lorestep Codex";

export const EMPTY_COPY = {
  loading: "Loading your library…",
  scanning: "Looking for games in Steam, Epic and GOG…",
  empty: "No games found. Codex reads Steam, Epic and GOG installs on this PC.",
  viewEmpty: "No games in this view.",
  folderEmpty:
    "No games in this folder yet. Select a game in another view and use Folders to add it.",
  restart: "Restart Lorestep Codex to try again.",
} as const;

export function searchPlaceholder(count: number): string {
  return `Search ${count} games (Ctrl+F)`;
}

export const CLOSE_DETAILS_LABEL = "Close details";

export function detailsLabel(title: string): string {
  return `Details for ${title}`;
}

export function notInstalledReason(store: string): string {
  return `Install it from ${store} to play.`;
}
