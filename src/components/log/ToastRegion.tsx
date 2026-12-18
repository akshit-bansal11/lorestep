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
    if (el === null || typeof el.showPopover !== "function") return;
    if (toasts.length === 0) {
      if (typeof el.hidePopover === "function") {
        try {
          el.hidePopover();
        } catch {
          // Already closed.
        }
      }
      return;
    }
    try {
      if (typeof el.hidePopover === "function") el.hidePopover();
    } catch {
      // Not open yet on first toast.
    }
    el.showPopover();
    return () => {
      if (typeof el.hidePopover === "function") {
        try {
          el.hidePopover();
        } catch {
          // Already closed or unmounted.
        }
      }
    };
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
