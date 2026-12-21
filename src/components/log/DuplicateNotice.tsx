"use client";

import { LOG_PRIMARY_CLASS, LOG_SECONDARY_CLASS } from "@/constants/log/classes";
import { DUPLICATE_COPY } from "@/constants/log/duplicate-copy";
import type { DuplicateMatch } from "@/types/log/duplicate";

interface DuplicateNoticeProps {
  title?: string;
  matches: readonly DuplicateMatch[];
  error?: boolean;
  onAddAnyway: () => void;
  onOpen: (match: DuplicateMatch) => void;
  onLink?: (match: DuplicateMatch) => void;
}

/** Alert shown inside add forms when a candidate matches an existing entry or the check fails. */
export default function DuplicateNotice({
  matches,
  error = false,
  onAddAnyway,
  onOpen,
  onLink,
}: DuplicateNoticeProps) {
  const first = matches[0];

  if (error) {
    return (
      <div
        className="flex flex-col gap-3 rounded-card border border-line bg-raise p-3"
        role="alert"
      >
        <p className="text-[13px] text-ink">{DUPLICATE_COPY.unavailable}</p>
        <div className="flex flex-wrap gap-2">
          <button className={LOG_SECONDARY_CLASS} onClick={onAddAnyway} type="button">
            {DUPLICATE_COPY.addAnyway}
          </button>
        </div>
      </div>
    );
  }

  if (first === undefined) return null;

  const extra = matches.length - 1;
  const archived = first.archived === true;
  let headingTemplate: string = DUPLICATE_COPY.warn;
  if (archived) headingTemplate = DUPLICATE_COPY.warnArchived;
  else if (first.reason === "adoptable") headingTemplate = DUPLICATE_COPY.warnAdoptable;
  const heading = headingTemplate.replace("{title}", first.title);

  return (
    <div className="flex flex-col gap-3 rounded-card border border-line bg-raise p-3" role="alert">
      <div className="flex flex-col gap-1">
        <p className="text-[13px] font-medium text-ink">
          {heading}
          {extra > 0 ? ` (and ${extra} more)` : ""}
        </p>
        <p className="text-[12px] text-muted">{DUPLICATE_COPY.reasons[first.reason]}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button className={LOG_PRIMARY_CLASS} onClick={() => onOpen(first)} type="button">
          {archived ? DUPLICATE_COPY.openArchived : DUPLICATE_COPY.open}
        </button>
        {first.reason === "adoptable" && onLink !== undefined && (
          <button className={LOG_SECONDARY_CLASS} onClick={() => onLink(first)} type="button">
            {DUPLICATE_COPY.link}
          </button>
        )}
        <button className={LOG_SECONDARY_CLASS} onClick={onAddAnyway} type="button">
          {DUPLICATE_COPY.addAnyway}
        </button>
      </div>
    </div>
  );
}
