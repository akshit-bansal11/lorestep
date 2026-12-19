import type { Folder, FoldersSnapshot, Membership } from "@/types/folders";

export type FoldersState =
  | { phase: "loading" }
  | { phase: "failed"; message: string }
  | { phase: "ready"; folders: Folder[]; memberships: Membership[] };

export type FoldersAction =
  | { type: "loaded"; snapshot: FoldersSnapshot }
  | { type: "loadFailed"; message: string }
  | { type: "retry" }
  | { type: "changed"; snapshot: FoldersSnapshot };

export const initialFoldersState: FoldersState = { phase: "loading" };

// Illegal transitions return the state unchanged.
export function foldersReducer(state: FoldersState, action: FoldersAction): FoldersState {
  if (state.phase === "loading") {
    switch (action.type) {
      case "loaded":
        return {
          phase: "ready",
          folders: action.snapshot.folders,
          memberships: action.snapshot.memberships,
        };
      case "loadFailed":
        return { phase: "failed", message: action.message };
      default:
        return state;
    }
  }
  if (state.phase === "failed") {
    return action.type === "retry" ? { phase: "loading" } : state;
  }
  if (action.type === "changed") {
    return {
      phase: "ready",
      folders: action.snapshot.folders,
      memberships: action.snapshot.memberships,
    };
  }
  return state;
}
