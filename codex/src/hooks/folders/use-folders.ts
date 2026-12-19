import { useCallback, useEffect, useReducer, useRef } from "react";
import { messageOf } from "@/lib/ipc/command-error";
import {
  createFolder,
  deleteFolder,
  getFolders,
  moveFolder,
  renameFolder,
  setFolderMembership,
} from "@/lib/ipc/folders";
import type { FoldersSnapshot } from "@/types/folders";
import type { UseFoldersResult } from "@/types/library/hooks";
import { foldersReducer, initialFoldersState } from "./folders-reducer";

export function useFolders(): UseFoldersResult {
  const [state, dispatch] = useReducer(foldersReducer, initialFoldersState);
  // Mutations run one at a time so an older snapshot never lands over a newer one.
  const chain = useRef<Promise<void>>(Promise.resolve());
  const mounted = useRef(true);

  const load = useCallback(() => {
    getFolders()
      .then((snapshot) => {
        if (mounted.current) dispatch({ type: "loaded", snapshot });
      })
      .catch((error: unknown) => {
        if (mounted.current) dispatch({ type: "loadFailed", message: messageOf(error) });
      });
  }, []);

  useEffect(() => {
    mounted.current = true;
    load();
    return () => {
      mounted.current = false;
    };
  }, [load]);

  const reload = useCallback(() => {
    dispatch({ type: "retry" });
    load();
  }, [load]);

  const run = useCallback((op: () => Promise<FoldersSnapshot>): Promise<string | null> => {
    const result = chain.current.then(op).then(
      (snapshot) => {
        dispatch({ type: "changed", snapshot });
        return null;
      },
      (error: unknown) => messageOf(error),
    );
    chain.current = result.then(() => undefined);
    return result;
  }, []);

  const create = useCallback(
    (parentId: number | null, name: string, gameId?: number) =>
      run(() => createFolder(parentId, name, gameId ?? null)),
    [run],
  );
  const rename = useCallback(
    (id: number, name: string) => run(() => renameFolder(id, name)),
    [run],
  );
  const move = useCallback(
    (id: number, parentId: number | null) => run(() => moveFolder(id, parentId)),
    [run],
  );
  const remove = useCallback((id: number) => run(() => deleteFolder(id)), [run]);
  const setMembership = useCallback(
    (folderId: number, gameId: number, member: boolean) =>
      run(() => setFolderMembership(folderId, gameId, member)),
    [run],
  );

  return { state, reload, create, rename, move, remove, setMembership };
}
