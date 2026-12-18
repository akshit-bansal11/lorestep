export const FOLDERS_HEADING = "Folders";
export const NEW_FOLDER = "New folder";
export const NEW_SUBFOLDER = "New sub-folder";
export const RENAME_FOLDER = "Rename";
export const MOVE_FOLDER = "Move";
export const DELETE_FOLDER = "Delete folder";
export const CANCEL = "Cancel";
export const SAVE_NAME = "Save";
export const CREATE_FOLDER = "Create";
export const FOLDER_NAME_LABEL = "Folder name";
export const MOVE_TO_LABEL = "Move to";
export const TOP_LEVEL = "Top level";
export const SEARCH_FOLDERS = "Search folders";
export const FOLDERS_BUTTON = "Folders";
export const NO_FOLDERS = "No folders yet. Use New folder to make one.";

export function noFolderMatch(query: string): string {
  return `No folders match "${query}".`;
}

export function checklistLegend(title: string): string {
  return `Folders for ${title}`;
}

export function deleteTitle(name: string): string {
  return `Delete "${name}"?`;
}

export function deleteBody(subfolders: number, games: number): string {
  const folderPart =
    subfolders === 0
      ? "This removes the folder."
      : subfolders === 1
        ? "This removes the folder and 1 sub-folder."
        : `This removes the folder and ${subfolders} sub-folders.`;
  const gamePart =
    games === 0
      ? "No games are affected."
      : games === 1
        ? "1 game stays in your library."
        : `${games} games stay in your library.`;
  return `${folderPart} ${gamePart}`;
}
