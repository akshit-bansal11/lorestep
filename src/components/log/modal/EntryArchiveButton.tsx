"use client";

import { LOG_ICON_BUTTON_CLASS } from "@/constants/log/classes";
import { LIBRARY_COPY } from "@/constants/log/copy";
import type { Entry } from "@/types/log/entry";

interface EntryArchiveButtonProps {
  entry: Entry;
  onToggle: (entry: Entry) => void;
}

/** The narrow icon button beside Delete: archives a live entry, restores an archived one. */
export default function EntryArchiveButton({ entry, onToggle }: EntryArchiveButtonProps) {
  const label = entry.archived ? LIBRARY_COPY.modal.unarchive : LIBRARY_COPY.modal.archive;
  return (
    <button
      aria-label={label}
      className={LOG_ICON_BUTTON_CLASS}
      onClick={() => onToggle(entry)}
      title={label}
      type="button"
    >
      <svg
        aria-hidden="true"
        className="size-4"
        fill="none"
        focusable="false"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        viewBox="0 0 24 24"
      >
        <rect height="5" rx="1" width="20" x="2" y="3" />
        <path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8" />
        <path d="M10 12h4" />
      </svg>
    </button>
  );
}
