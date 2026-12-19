import { NEW_SUBFOLDER, RENAME_FOLDER } from "@/constants/folder-copy";
import {
  DELETE_ACCELERATOR,
  DELETE_FOLDER_MENU,
  MOVE_FOLDER_MENU,
  RENAME_ACCELERATOR,
} from "@/constants/menu-copy";
import type { FolderMode } from "@/types/library/folder-toolbar";
import type { MenuSpec } from "@/types/shell/menu";

/** Right-click menu for a folder in the nav rail tree; each item opens a toolbar action. */
export function folderMenu(open: (mode: FolderMode) => void): MenuSpec[] {
  return [
    { kind: "item", text: NEW_SUBFOLDER, run: () => open("new") },
    {
      kind: "item",
      text: RENAME_FOLDER,
      accelerator: RENAME_ACCELERATOR,
      run: () => open("rename"),
    },
    { kind: "item", text: MOVE_FOLDER_MENU, run: () => open("move") },
    { kind: "separator" },
    {
      kind: "item",
      text: DELETE_FOLDER_MENU,
      accelerator: DELETE_ACCELERATOR,
      run: () => open("delete"),
    },
  ];
}
