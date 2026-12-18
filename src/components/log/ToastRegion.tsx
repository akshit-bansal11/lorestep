"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import ToastItem from "@/components/log/ToastItem";
import {
  getServerToastsSnapshot,
  getToastsSnapshot,
  subscribeToasts,
} from "@/utils/log/toast-store";

/** Top-layer notification region driven by the toast store. */
export default function ToastRegion() {
  const toasts = useSyncExternalStore(subscribeToasts, getToastsSnapshot, getServerToastsSnapshot);
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const el = listRef.current;
    if (toasts.length === 0 || el === null || typeof el.showPopover !== "function") return;
    // Hide then show re-enters the top layer, so the region sits above a dialog opened since.
    // hidePopover() on a closed popover is a no-op; removal from the DOM closes it on unmount.
    el.hidePopover();
    el.showPopover();
  }, [toasts]);

  if (toasts.length === 0) return null;

  return (
    <ol
      aria-label="Notifications"
      className="fixed inset-auto right-4 bottom-4 left-4 m-0 flex list-none flex-col gap-2 border-0 bg-transparent p-0 text-ink sm:left-auto sm:w-96"
      popover="manual"
      ref={listRef}
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} />
      ))}
    </ol>
  );
}
