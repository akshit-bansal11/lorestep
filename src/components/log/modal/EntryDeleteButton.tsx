"use client";

import { useEffect, useRef, useState } from "react";

import { LOG_DANGER_CLASS, LOG_SECONDARY_CLASS } from "@/constants/log/classes";
import { LIBRARY_COPY } from "@/constants/log/copy";
import { UNDO_WINDOW_SEC } from "@/constants/log/library";
import type { Entry } from "@/types/log/entry";

interface EntryDeleteButtonProps {
  entry: Entry;
  onDelete: (entry: Entry) => void;
}

const copy = LIBRARY_COPY.modal;

/** Inline delete control that turns into a named confirmation before calling `onDelete`. */
export default function EntryDeleteButton({ entry, onDelete }: EntryDeleteButtonProps) {
  const [confirming, setConfirming] = useState(false);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef(false);

  useEffect(() => {
    if (confirming) {
      confirmRef.current?.focus();
    } else if (returnFocusRef.current) {
      returnFocusRef.current = false;
      triggerRef.current?.focus();
    }
  }, [confirming]);

  if (!confirming) {
    return (
      <button
        className={LOG_DANGER_CLASS}
        onClick={() => setConfirming(true)}
        ref={triggerRef}
        type="button"
      >
        {copy.deleteAction}
      </button>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2" role="alert">
      <p className="text-[13px] text-ink">
        {copy.deleteConfirm
          .replace("{title}", entry.title)
          .replace("{sec}", String(UNDO_WINDOW_SEC))}
      </p>
      <button
        className={LOG_DANGER_CLASS}
        onClick={() => onDelete(entry)}
        ref={confirmRef}
        type="button"
      >
        {copy.confirmDelete}
      </button>
      <button
        className={LOG_SECONDARY_CLASS}
        onClick={() => {
          returnFocusRef.current = true;
          setConfirming(false);
        }}
        type="button"
      >
        {copy.keep}
      </button>
    </div>
  );
}
