import type { LibraryState } from "@/hooks/library/library-reducer";

export interface UseLibraryResult {
  state: LibraryState;
  retryScan: () => void;
  play: (id: number) => void;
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
