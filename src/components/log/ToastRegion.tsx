"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import ToastItem from "@/components/log/ToastItem";
import {
  getServerToastsSnapshot,
  getToastsSnapshot,
  subscribeToasts,
} from "@/utils/log/toast-store";

/** The topmost open dialog, or null. A modal dialog makes everything outside it inert. */
function topDialog(): HTMLElement | null {
  const open = document.querySelectorAll<HTMLDialogElement>("dialog[open]");
  return open.item(open.length - 1);
}

/** Top-layer notification region driven by the toast store; it moves into an open dialog so its buttons stay usable. */
export default function ToastRegion() {
  const toasts = useSyncExternalStore(subscribeToasts, getToastsSnapshot, getServerToastsSnapshot);
  const listRef = useRef<HTMLOListElement>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const sync = () => setHost(topDialog());
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const el = listRef.current;
    if (toasts.length === 0 || el === null || typeof el.showPopover !== "function") return;
    // The portal moves the list when `host` changes; a list not in its host yet is shown next run.
    if (!(host ?? document.body).contains(el)) return;
    // Hide then show re-enters the top layer, so the region sits above a dialog opened since.
    // hidePopover() on a closed popover is a no-op; removal from the DOM closes it on unmount.
    el.hidePopover();
    el.showPopover();
  }, [toasts, host]);

  if (toasts.length === 0) return null;

  const list = (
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
  return host === null ? list : createPortal(list, host);
}
