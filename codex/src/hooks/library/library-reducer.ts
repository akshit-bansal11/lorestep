import { sortGames } from "@/lib/library/sort-games";
import type { Game, StoreStatus } from "@/types/library";

export type LaunchState =
  | { status: "idle" }
  | { status: "launching"; id: number }
  | { status: "failed"; id: number; message: string };

export type LibraryState =
  | { phase: "loading" }
  | { phase: "failed"; message: string }
  | {
      phase: "ready";
      games: Game[];
      stores: StoreStatus[];
      scanning: boolean;
      scanError: string | null;
      launch: LaunchState;
    };

export type LibraryAction =
  | { type: "loaded"; games: Game[] }
  | { type: "loadFailed"; message: string }
  | { type: "changed"; games: Game[] }
  | { type: "gameUpdated"; game: Game }
  | { type: "gameSaved"; game: Game }
  | { type: "gameRemoved"; id: number }
  | { type: "stores"; stores: StoreStatus[] }
  | { type: "scanStarted" }
  | { type: "scanFailed"; message: string }
  | { type: "launchStarted"; id: number }
  | { type: "launchFinished" }
  | { type: "launchFailed"; id: number; message: string };

export const initialState: LibraryState = { phase: "loading" };

// Illegal transitions return the state unchanged.
export function libraryReducer(state: LibraryState, action: LibraryAction): LibraryState {
  if (state.phase === "loading") {
    switch (action.type) {
      case "loaded":
        return {
          phase: "ready",
          games: sortGames(action.games),
          stores: [],
          scanning: true,
          scanError: null,
          launch: { status: "idle" },
        };
      case "loadFailed":
        return { phase: "failed", message: action.message };
      default:
        return state;
    }
  }
  if (state.phase === "failed") return state;

  switch (action.type) {
    case "changed":
      return { ...state, games: sortGames(action.games) };
    case "gameUpdated": {
      const index = state.games.findIndex((game) => game.id === action.game.id);
      if (index === -1) return state;
      const games = state.games.slice();
      games[index] = action.game;
      return { ...state, games };
    }
    case "gameSaved": {
      const others = state.games.filter((game) => game.id !== action.game.id);
      return { ...state, games: sortGames([...others, action.game]) };
    }
    case "gameRemoved":
      return { ...state, games: state.games.filter((game) => game.id !== action.id) };
    case "stores":
      return { ...state, stores: action.stores, scanning: false, scanError: null };
    case "scanStarted":
      return { ...state, scanning: true };
    case "scanFailed":
      return { ...state, scanning: false, scanError: action.message };
    case "launchStarted":
      if (state.launch.status === "launching") return state;
      return { ...state, launch: { status: "launching", id: action.id } };
    case "launchFinished":
      if (state.launch.status !== "launching") return state;
      return { ...state, launch: { status: "idle" } };
    case "launchFailed":
      if (state.launch.status !== "launching") return state;
      return {
        ...state,
        launch: { status: "failed", id: action.id, message: action.message },
      };
    default:
      return state;
  }
}
