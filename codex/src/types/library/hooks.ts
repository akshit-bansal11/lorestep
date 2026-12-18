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
