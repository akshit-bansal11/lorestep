import { useCallback, useEffect, useState } from "react";
import { VIEW_SETTING_KEY } from "@/constants/library";
import { getSetting, setSetting } from "@/lib/ipc/library";
import { isViewId } from "@/lib/library/is-view-id";
import type { ViewId } from "@/types/library";

export function useSavedView(): [ViewId, (view: ViewId) => void] {
  const [view, setView] = useState<ViewId>("all");

  useEffect(() => {
    let cancelled = false;
    getSetting(VIEW_SETTING_KEY)
      .then((saved) => {
        if (!cancelled && saved !== null && isViewId(saved)) setView(saved);
      })
      .catch((error: unknown) => console.error(error));
    return () => {
      cancelled = true;
    };
  }, []);

  const saveView = useCallback((next: ViewId) => {
    setView(next);
    setSetting(VIEW_SETTING_KEY, next).catch((error: unknown) => console.error(error));
  }, []);

  return [view, saveView];
}
