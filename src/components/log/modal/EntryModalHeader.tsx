"use client";

import EntryPoster from "@/components/log/EntryPoster";
import { KIND_NAMES, LIBRARY_COPY } from "@/constants/log/copy";
import type { Entry } from "@/types/log/entry";
import { isMediaKind } from "@/utils/log/media-kind";

interface EntryModalHeaderProps {
  entry: Entry;
  onClose: () => void;
}

/** Poster, year/kind line and close button at the top of the entry modal. */
export default function EntryModalHeader({ entry, onClose }: EntryModalHeaderProps) {
  const kindLabel = isMediaKind(entry.kind) ? KIND_NAMES[entry.kind] : entry.kind;
  const meta = entry.year !== null ? `${entry.year} · ${kindLabel}` : kindLabel;

  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex min-w-0 items-start gap-4">
        <EntryPoster className="w-24" entry={entry} sizes="96px" textClassName="text-[12px]" />
        <p className="pt-1 text-[13px] text-muted">{meta}</p>
      </div>
      <button
        aria-label={LIBRARY_COPY.modal.close}
        className="inline-flex size-9 shrink-0 items-center justify-center rounded-control text-muted transition-colors duration-(--dur-2) hover:bg-raise hover:text-ink motion-reduce:transition-none"
        onClick={onClose}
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
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}
