import type { FoldersState } from "@/hooks/folders/folders-reducer";
import type { LibraryState } from "@/hooks/library/library-reducer";
import type { CustomFields } from "@/types/custom";
import type { Folder, Membership } from "@/types/folders";
import type { Game, View, ViewId } from "@/types/library";
import type { SortState } from "@/types/library/browse";
import type { EmptyKind } from "@/types/library/components";

export interface UseLibraryResult {
  state: LibraryState;
  retryScan: () => void;
  play: (id: number) => void;
  setRating: (id: number, rating: number | null) => Promise<string | null>;
  setHidden: (id: number, hidden: boolean) => Promise<string | null>;
  install: (id: number) => Promise<string | null>;
  uninstall: (id: number) => Promise<string | null>;
  addCustom: (fields: CustomFields) => Promise<string | null>;
  editCustom: (id: number, fields: CustomFields) => Promise<string | null>;
  removeCustom: (id: number) => Promise<string | null>;
  changeCover: (id: number) => Promise<string | null>;
  clearCover: (id: number) => Promise<string | null>;
}

export interface GridSize {
  width: number;
  height: number;
  scrollTop: number;
}

export interface RovingNavArgs {
  count: number;
  columns: number;
  pageRows: number;
  ignoreKeys?: readonly string[];
  idAt: (index: number) => number | null;
  reveal: (index: number) => void;
  onSelect: (id: number) => void;
  onPlay: (id: number) => void;
}

export interface UseFoldersResult {
  state: FoldersState;
  reload: () => void;
  create: (parentId: number | null, name: string, gameId?: number) => Promise<string | null>;
  rename: (id: number, name: string) => Promise<string | null>;
  move: (id: number, parentId: number | null) => Promise<string | null>;
  remove: (id: number) => Promise<string | null>;
  setMembership: (folderId: number, gameId: number, member: boolean) => Promise<string | null>;
}

export interface BrowseArgs {
  library: LibraryState;
  foldersState: FoldersState;
  view: View;
  query: string;
  sort: SortState;
  expanded: ReadonlySet<number>;
  selectedId: number | null;
}

export interface BrowseResult {
  games: Game[];
  folders: Folder[];
  memberships: Membership[];
  activeView: View;
  activeFolder: Folder | null;
  title: string;
  visible: Game[];
  total: number;
  counts: Record<ViewId, number>;
  folderCounts: Record<number, number>;
  foldersError: string | null;
  openIds: ReadonlySet<number>;
  selectedGame: Game | null;
  kind: EmptyKind | null;
}
