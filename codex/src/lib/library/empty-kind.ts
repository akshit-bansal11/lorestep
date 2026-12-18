import type { LibraryState } from "@/hooks/library/library-reducer";
import type { EmptyKind } from "@/types/library/components";

export function emptyKind(
  state: LibraryState,
  visibleCount: number,
  query: string,
): EmptyKind | null {
  if (state.phase === "loading") return "loading";
  if (state.phase === "failed") return "failed";
  if (state.games.length === 0) return state.scanning ? "scanning" : "empty";
  if (visibleCount > 0) return null;
  return query.trim() === "" ? "view-empty" : "no-match";
}
