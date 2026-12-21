"use client";

import { useEffect } from "react";
import ProgressEditCell from "@/components/log/cells/ProgressEditCell";
import RatingEditCell from "@/components/log/cells/RatingEditCell";
import StatusEditCell from "@/components/log/cells/StatusEditCell";
import EntryPoster from "@/components/log/EntryPoster";
import { LOG_CHIP_CLASS } from "@/constants/log/classes";
import { KIND_NAMES, LIBRARY_COPY, TOTAL_UNITS } from "@/constants/log/copy";
import type { EntryMetadataState } from "@/hooks/log/use-entry-metadata";
import type { Entry } from "@/types/log/entry";
import type { LocalPatch } from "@/types/log/library";
import { isMediaKind } from "@/utils/log/media-kind";
import { progressTotal } from "@/utils/log/progress-total";

interface EntryModalHeaderProps {
  entry: Entry;
  metadata: EntryMetadataState;
  onSave: (entry: Entry, patch: LocalPatch) => void;
  /** Stores a total the metadata lookup found; silent, it is not the user's edit. */
  onTotal: (entry: Entry, total: number) => void;
  onClose: () => void;
}

const copy = LIBRARY_COPY.modal;

function Chips({ label, items }: { label: string; items: readonly string[] }) {
  if (items.length === 0) return null;
  return (
    <ul aria-label={label} className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <li className={LOG_CHIP_CLASS} key={item}>
          {item}
        </li>
      ))}
    </ul>
  );
}

/** Cover, year/kind line, the three click-to-edit values, genres and the close button. */
export default function EntryModalHeader({
  entry,
  metadata,
  onSave,
  onTotal,
  onClose,
}: EntryModalHeaderProps) {
  const media = isMediaKind(entry.kind) ? entry.kind : null;
  const data = metadata.status === "ready" ? metadata.data : null;
  const found = media === null ? null : progressTotal(media, data);
  const total = entry.progressTotal ?? found;

  useEffect(() => {
    if (found !== null && found !== entry.progressTotal) onTotal(entry, found);
  }, [entry, found, onTotal]);
  const meta = [
    entry.year === null ? "" : String(entry.year),
    media === null ? entry.kind : KIND_NAMES[media],
    media === null || total === null ? "" : `${total} ${TOTAL_UNITS[media]}`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex min-w-0 items-start gap-4">
        <EntryPoster
          className="w-28 sm:w-40"
          entry={entry}
          sizes="160px"
          textClassName="text-[12px]"
        />
        <div className="flex min-w-0 flex-col gap-3 pt-1">
          <p className="text-[13px] text-muted">{meta}</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <StatusEditCell entry={entry} onSave={onSave} />
            <RatingEditCell entry={entry} onSave={onSave} size="md" />
            <ProgressEditCell entry={entry} onSave={onSave} />
          </div>
          <Chips items={data?.genres ?? []} label={copy.genres} />
          <Chips items={data?.themes ?? []} label={copy.themes} />
        </div>
      </div>
      <button
        aria-label={copy.close}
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
