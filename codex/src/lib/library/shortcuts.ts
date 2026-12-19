export type ShortcutAction =
  | "layout-tiles"
  | "layout-table"
  | "tile-larger"
  | "tile-smaller"
  | "new-folder"
  | "focus-search"
  | "rename-folder"
  | "delete-folder";

export interface KeyInput {
  key: string;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  metaKey: boolean;
}

function plainKeyAction(key: string): ShortcutAction | null {
  if (key === "F2") return "rename-folder";
  if (key === "Delete") return "delete-folder";
  return null;
}

export function shortcutAction(e: KeyInput): ShortcutAction | null {
  if (e.altKey || e.metaKey) return null;
  if (!e.ctrlKey) return e.shiftKey ? null : plainKeyAction(e.key);
  switch (e.key) {
    case "1":
      return "layout-tiles";
    case "2":
      return "layout-table";
    case "=":
    case "+":
      return "tile-larger";
    case "-":
    case "_":
      return "tile-smaller";
    case "n":
    case "N":
      return e.shiftKey ? null : "new-folder";
    case "f":
    case "F":
      return e.shiftKey ? null : "focus-search";
    default:
      return null;
  }
}
