"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Blank from "@/components/log/Blank";
import ProgressFields from "@/components/log/ProgressFields";
import { NUM_CLASS } from "@/constants/canon/ui";
import { LIBRARY_COPY } from "@/constants/log/copy";
import { PROGRESS_FIELDS } from "@/constants/log/library";
import type { Entry } from "@/types/log/entry";
import type { DraftErrors, DraftField, EntryDraft, LocalPatch } from "@/types/log/library";
import { cn } from "@/utils/cn";
import { draftFromEntry, patchFromDraft, validateDraft } from "@/utils/log/entry-draft";
import { isMediaKind } from "@/utils/log/media-kind";
import { formatProgressCount } from "@/utils/log/progress-count";
import { showToast } from "@/utils/log/toast-store";

interface ProgressEditCellProps {
  entry: Entry;
  onSave: (entry: Entry, patch: LocalPatch) => void;
  /** The title's episode or chapter count, when the metadata knows it: "3" becomes "3/12". */
  total?: number | null;
  className?: string;
}

const EMPTY_ERRORS: DraftErrors = {};

/** Inline progress trigger with a native top-layer popover editing the kind's counters. */
export default function ProgressEditCell({
  entry,
  onSave,
  total = null,
  className,
}: ProgressEditCellProps) {
  const panelId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const escapedRef = useRef(false);
  const committedRef = useRef(false);
  const [draft, setDraft] = useState<EntryDraft>(() => draftFromEntry(entry));
  const [position, setPosition] = useState({ top: 0, left: 0 });

  const commitDraft = useCallback(() => {
    const errors = validateDraft(entry, draft);
    const firstError = Object.values(errors).find(
      (message): message is string => typeof message === "string",
    );
    if (firstError !== undefined) {
      showToast({ tone: "error", text: firstError });
      return;
    }
    const patch = patchFromDraft(entry, draft);
    if (patch.progress !== undefined) {
      onSave(entry, { progress: patch.progress });
    }
  }, [draft, entry, onSave]);

  useEffect(() => {
    const panel = panelRef.current;
    if (panel === null) return;

    function handleBeforeToggle(event: ToggleEvent) {
      if (event.newState !== "open") return;
      escapedRef.current = false;
      committedRef.current = false;
      setDraft(draftFromEntry(entry));
      const rect = triggerRef.current?.getBoundingClientRect();
      if (rect) {
        setPosition({ top: rect.bottom + 4, left: rect.left });
      }
    }

    function handleToggle(event: ToggleEvent) {
      if (event.newState !== "closed") return;
      if (committedRef.current) {
        committedRef.current = false;
        return;
      }
      if (escapedRef.current) {
        escapedRef.current = false;
        setDraft(draftFromEntry(entry));
        return;
      }
      commitDraft();
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Enter") {
        event.preventDefault();
        committedRef.current = true;
        commitDraft();
        if (typeof panel?.hidePopover === "function") {
          panel.hidePopover();
        }
        triggerRef.current?.focus();
      } else if (event.key === "Escape") {
        escapedRef.current = true;
      }
    }

    panel.addEventListener("beforetoggle", handleBeforeToggle);
    panel.addEventListener("toggle", handleToggle);
    panel.addEventListener("keydown", handleKeyDown);
    return () => {
      panel.removeEventListener("beforetoggle", handleBeforeToggle);
      panel.removeEventListener("toggle", handleToggle);
      panel.removeEventListener("keydown", handleKeyDown);
    };
  }, [commitDraft, entry]);

  const kind = isMediaKind(entry.kind) ? entry.kind : null;
  const fields = kind === null ? [] : PROGRESS_FIELDS[kind];

  const text = kind === null ? "" : formatProgressCount(kind, entry.progress, total);

  if (kind === null || fields.length === 0) {
    return (
      <span className={cn("inline-flex min-h-8 items-center text-muted", className)}>
        <Blank />
      </span>
    );
  }

  function handleFieldChange(field: DraftField, value: string) {
    setDraft((prev) => ({ ...prev, [field]: value }));
  }

  return (
    <>
      <button
        aria-label={LIBRARY_COPY.cells.progress.replace("{title}", entry.title)}
        className={cn(
          "inline-flex min-h-8 items-center rounded-control px-1 font-medium text-[14px] text-ink transition-colors duration-[160ms] hover:text-accent motion-reduce:transition-none",
          NUM_CLASS,
          className,
        )}
        popoverTarget={panelId}
        ref={triggerRef}
        type="button"
      >
        {text === "" ? <Blank /> : text}
      </button>
      <div
        className="fixed inset-auto m-0 rounded-control border border-line bg-raise p-3 text-ink shadow-[var(--tone-cast)] transition-opacity duration-(--dur-1) ease-out motion-reduce:transition-none"
        id={panelId}
        popover="auto"
        ref={panelRef}
        style={{ top: position.top, left: position.left }}
      >
        <ProgressFields
          draft={draft}
          errors={EMPTY_ERRORS}
          kind={kind}
          onChange={handleFieldChange}
        />
      </div>
    </>
  );
}
