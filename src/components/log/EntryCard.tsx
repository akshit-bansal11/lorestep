"use client";

import ProgressEditCell from "@/components/log/cells/ProgressEditCell";
import RatingEditCell from "@/components/log/cells/RatingEditCell";
import StatusEditCell from "@/components/log/cells/StatusEditCell";
import EntryPoster from "@/components/log/EntryPoster";
import { NUM_CLASS, TITLE_CLASS } from "@/constants/canon/ui";
import { LIBRARY_COPY } from "@/constants/log/copy";
import type { Entry } from "@/types/log/entry";
import type { LocalPatch } from "@/types/log/library";
import { cn } from "@/utils/cn";

interface EntryCardProps {
  entry: Entry;
  onOpen: (entry: Entry) => void;
  onSave: (entry: Entry, patch: LocalPatch) => void;
}

/** One poster card; poster/title open the editor while status, rating and progress edit inline. */
export default function EntryCard({ entry, onOpen, onSave }: EntryCardProps) {
  return (
    <article className="flex w-full flex-col items-start gap-2 rounded-card bg-surface p-2">
      <button
        aria-label={LIBRARY_COPY.open.replace("{title}", entry.title)}
        className="w-full rounded-control"
        onClick={() => onOpen(entry)}
        tabIndex={-1}
        type="button"
      >
        <EntryPoster className="w-full" entry={entry} textClassName="text-lg" />
      </button>
      <button
        className={cn(
          TITLE_CLASS,
          "line-clamp-2 min-h-7 w-full rounded-control text-left text-[15px] text-ink leading-tight transition-colors duration-[160ms] hover:text-accent motion-reduce:transition-none",
        )}
        onClick={() => onOpen(entry)}
        type="button"
      >
        {entry.title}
      </button>
      {entry.year !== null && (
        <span className={cn(NUM_CLASS, "text-[11px] text-muted")}>{entry.year}</span>
      )}
      <StatusEditCell entry={entry} onSave={onSave} size="sm" />
      <RatingEditCell entry={entry} onSave={onSave} size="sm" />
      {entry.status !== "completed" ? (
        <ProgressEditCell entry={entry} onSave={onSave} size="sm" />
      ) : null}
    </article>
  );
}
