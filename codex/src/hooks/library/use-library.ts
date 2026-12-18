import { useCallback, useEffect, useReducer, useRef } from "react";
import { messageOf } from "@/lib/ipc/command-error";
import { getLibrary, launchGame, onLibraryChanged, onStores, rescan } from "@/lib/ipc/library";
import { initialState, type LibraryState, libraryReducer } from "./library-reducer";

export interface UseLibraryResult {
  state: LibraryState;
  retryScan: () => void;
  play: (id: number) => void;
}

export function useLibrary(): UseLibraryResult {
  const [state, dispatch] = useReducer(libraryReducer, initialState);
  // Blocks a second launch_game call (key repeat) before the reducer state re-renders.
  const launching = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const unlisteners: (() => void)[] = [];
    const keep = (unlisten: () => void) => {
      if (cancelled) unlisten();
      else unlisteners.push(unlisten);
    };

    // Listeners first, then the cached library, then the first rescan (D6).
    async function start() {
      keep(await onLibraryChanged((games) => dispatch({ type: "changed", games })));
      keep(await onStores((stores) => dispatch({ type: "stores", stores })));
      if (cancelled) return;
      const games = await getLibrary();
      if (cancelled) return;
      dispatch({ type: "loaded", games });
      rescan().catch((error: unknown) => {
        if (!cancelled) dispatch({ type: "scanFailed", message: messageOf(error) });
      });
    }

    start().catch((error: unknown) => {
      if (!cancelled) dispatch({ type: "loadFailed", message: messageOf(error) });
    });

    return () => {
      cancelled = true;
      for (const unlisten of unlisteners) unlisten();
    };
  }, []);

  const retryScan = useCallback(() => {
    dispatch({ type: "scanStarted" });
    rescan().catch((error: unknown) => {
      dispatch({ type: "scanFailed", message: messageOf(error) });
    });
  }, []);

  const play = useCallback((id: number) => {
    if (launching.current) return;
    launching.current = true;
    dispatch({ type: "launchStarted", id });
    launchGame(id)
      .then(
        () => dispatch({ type: "launchFinished" }),
        (error: unknown) => dispatch({ type: "launchFailed", id, message: messageOf(error) }),
      )
      .finally(() => {
        launching.current = false;
      });
  }, []);

  return { state, retryScan, play };
}
