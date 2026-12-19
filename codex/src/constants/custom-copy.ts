export const ADD_GAME_LABEL = "Add game";
export const ADD_GAME_TITLE = "Add a game";
export const EDIT_GAME_TITLE = "Edit game";
export const EDIT_GAME_LABEL = "Edit…";
export const REMOVE_GAME_LABEL = "Remove from library…";
export const RUN_INSTALLER_LABEL = "Run installer";
export const BROWSE_LABEL = "Browse…";
export const FILE_LABEL = "File";
export const NO_FILE_CHOSEN = "No file chosen";
export const TITLE_LABEL = "Title";
export const ARGS_LABEL = "Launch arguments";
export const WORK_DIR_LABEL = "Start in folder";
export const WORK_DIR_HINT = "Leave empty to start in the file's folder.";
export const SAVE_LABEL = "Save";
export const REMOVE_CONFIRM = "Remove";
export const REMOVE_BODY = "This removes it from Codex only. The game's file stays where it is.";

export function removeTitle(title: string): string {
  return `Remove "${title}" from your library?`;
}
