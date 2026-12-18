export type ShortcutAction =
  | "layout-tiles"
  | "layout-table"
  | "tile-larger"
  | "tile-smaller"
  | "new-folder";

export interface KeyInput {
  key: string;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  metaKey: boolean;
}

export function shortcutAction(e: KeyInput): ShortcutAction | null {
  if (!e.ctrlKey || e.altKey || e.metaKey) return null;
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
    default:
      return null;
  }
}
