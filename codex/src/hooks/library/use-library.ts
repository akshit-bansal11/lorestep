import { useCallback, useEffect, useReducer, useRef } from "react";
import { messageOf } from "@/lib/ipc/command-error";
import { addCustomGame, removeCustomGame, updateCustomGame } from "@/lib/ipc/custom";
import {
  getLibrary,
  installGame,
  launchGame,
  onLibraryChanged,
  onStores,
  rescan,
  resetCover,
  setCover,
  setHidden,
  setRating,
  uninstallGame,
} from "@/lib/ipc/library";
import type { CustomFields } from "@/types/custom";
import type { UseLibraryResult } from "@/types/library/hooks";
import { initialState, libraryReducer } from "./library-reducer";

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

  const rate = useCallback(
    (id: number, rating: number | null) =>
      setRating(id, rating).then(
        (game) => {
          dispatch({ type: "gameUpdated", game });
          return null;
        },
        (error: unknown) => messageOf(error),
      ),
    [],
  );

  const hide = useCallback(
    (id: number, hidden: boolean) =>
      setHidden(id, hidden).then(
        (game) => {
          dispatch({ type: "gameUpdated", game });
          return null;
        },
        (error: unknown) => messageOf(error),
      ),
    [],
  );

  // Resolves once the store's own client has the game; the watcher picks up what it does.
  const install = useCallback(
    (id: number) =>
      installGame(id).then(
        () => null,
        (error: unknown) => messageOf(error),
      ),
    [],
  );

  const uninstall = useCallback(
    (id: number) =>
      uninstallGame(id).then(
        () => null,
        (error: unknown) => messageOf(error),
      ),
    [],
  );

  const addCustom = useCallback(
    (fields: CustomFields) =>
      addCustomGame(fields).then(
        (game) => {
          dispatch({ type: "gameSaved", game });
          return null;
        },
        (error: unknown) => messageOf(error),
      ),
    [],
  );

  const editCustom = useCallback(
    (id: number, fields: CustomFields) =>
      updateCustomGame(id, fields).then(
        (game) => {
          dispatch({ type: "gameSaved", game });
          return null;
        },
        (error: unknown) => messageOf(error),
      ),
    [],
  );

  const removeCustom = useCallback(
    (id: number) =>
      removeCustomGame(id).then(
        () => {
          dispatch({ type: "gameRemoved", id });
          return null;
        },
        (error: unknown) => messageOf(error),
      ),
    [],
  );

  const changeCover = useCallback(
    (id: number) =>
      setCover(id).then(
        (game) => {
          if (game) dispatch({ type: "gameUpdated", game });
          return null;
        },
        (error: unknown) => messageOf(error),
      ),
    [],
  );

  const clearCover = useCallback(
    (id: number) =>
      resetCover(id).then(
        (game) => {
          dispatch({ type: "gameUpdated", game });
          return null;
        },
        (error: unknown) => messageOf(error),
      ),
    [],
  );

  return {
    state,
    retryScan,
    play,
    setRating: rate,
    setHidden: hide,
    install,
    uninstall,
    addCustom,
    editCustom,
    removeCustom,
    changeCover,
    clearCover,
  };
}
