/** A native context menu, described as data so the builders stay pure and testable. */
export type MenuSpec =
  | { kind: "item"; text: string; enabled?: boolean; accelerator?: string; run?: () => void }
  | { kind: "check"; text: string; checked: boolean; run: () => void }
  | { kind: "submenu"; text: string; items: MenuSpec[] }
  | { kind: "separator" };

export interface GameMenuActions {
  play: (id: number) => void;
  install: (id: number) => void;
  /** Opens the confirm dialog, never the uninstaller directly. */
  uninstall: (id: number) => void;
  setMembership: (folderId: number, gameId: number, member: boolean) => void;
  setRating: (id: number, rating: number | null) => void;
  setHidden: (id: number, hidden: boolean) => void;
  edit: (id: number) => void;
  remove: (id: number) => void;
  changeCover: (id: number) => void;
  resetCover: (id: number) => void;
}

export type MenuTarget = { kind: "game"; id: number } | { kind: "folder"; id: number };
