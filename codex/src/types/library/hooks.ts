import type { LibraryState } from "@/hooks/library/library-reducer";

export interface UseLibraryResult {
  state: LibraryState;
  retryScan: () => void;
  play: (id: number) => void;
}
