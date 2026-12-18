import { useCallback, useEffect, useRef, useState } from "react";
import { VIEW_SETTING_KEY } from "@/constants/library";
import { getSetting, setSetting } from "@/lib/ipc/library";
import { isViewId } from "@/lib/library/is-view-id";
import type { ViewId } from "@/types/library";

export function useSavedView(): [ViewId, (view: ViewId) => void] {
  const [view, setView] = useState<ViewId>("all");
  // A saved view that arrives after the user picked one must not overwrite it.
  const userPicked = useRef(false);

  useEffect(() => {
    let cancelled = false;
    getSetting(VIEW_SETTING_KEY)
      .then((saved) => {
        if (cancelled || userPicked.current) return;
        if (saved !== null && isViewId(saved)) setView(saved);
      })
      .catch((error: unknown) => console.error(error));
    return () => {
      cancelled = true;
    };
  }, []);

  const saveView = useCallback((next: ViewId) => {
    userPicked.current = true;
    setView(next);
    setSetting(VIEW_SETTING_KEY, next).catch((error: unknown) => console.error(error));
  }, []);

  return [view, saveView];
}
