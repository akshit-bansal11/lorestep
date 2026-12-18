import type { HandoffPlatform } from "@/types/library";

export const STARTING_LABEL = "Starting…";
export const NOT_INSTALLED_LABEL = "Not installed";
export const INSTALLED_LABEL = "Installed";
export const CLEAR_SEARCH_LABEL = "Clear search";
export const SKIP_LINK_LABEL = "Skip to games";
export const APP_TITLE = "Lorestep Codex";

export const EMPTY_COPY = {
  loading: "Loading your library…",
  scanning: "Looking for games in your stores…",
  empty: "No games found. Codex reads the game stores installed on this PC.",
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

export const INSTALL_LABEL = "Install";
export const UNINSTALL_LABEL = "Uninstall…";
export const CONFIRM_UNINSTALL = "Uninstall";

export function uninstallTitle(title: string, store: string): string {
  return `Uninstall ${title} from ${store}?`;
}

/** What happens after the user confirms, per store; Epic has no uninstall link. */
export const UNINSTALL_BODY: Record<HandoffPlatform, string> = {
  steam: "Steam will ask you to confirm.",
  epic: "Epic has no uninstall link, so Codex opens your Epic library. Uninstall it there from the game's menu.",
  gog: "Codex runs the game's own uninstaller, which will ask you to confirm.",
};
