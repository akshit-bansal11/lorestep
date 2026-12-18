import type { FoldersState } from "@/hooks/folders/folders-reducer";
import type { LibraryState } from "@/hooks/library/library-reducer";

export interface UseLibraryResult {
  state: LibraryState;
  retryScan: () => void;
  play: (id: number) => void;
  setRating: (id: number, rating: number | null) => Promise<string | null>;
  setHidden: (id: number, hidden: boolean) => Promise<string | null>;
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
