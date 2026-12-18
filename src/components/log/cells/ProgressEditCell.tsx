"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import ProgressCell from "@/components/log/ProgressCell";
import ProgressFields from "@/components/log/ProgressFields";
import { NUM_CLASS } from "@/constants/canon/ui";
import { PROGRESS_FIELDS } from "@/constants/log/library";
import { SELECT_SIZE_CLASS } from "@/constants/ui/select";
import type { Entry } from "@/types/log/entry";
import type { DraftErrors, DraftField, EntryDraft, LocalPatch } from "@/types/log/library";
import { cn } from "@/utils/cn";
import { draftFromEntry, patchFromDraft, validateDraft } from "@/utils/log/entry-draft";
import { isMediaKind } from "@/utils/log/media-kind";
import { showToast } from "@/utils/log/toast-store";

interface ProgressEditCellProps {
  entry: Entry;
  onSave: (entry: Entry, patch: LocalPatch) => void;
  size?: "sm" | "md";
  className?: string;
}

const EMPTY_ERRORS: DraftErrors = {};

/** Inline progress trigger with a native top-layer popover editing the kind's counters. */
export default function ProgressEditCell({
  entry,
  onSave,
  size = "sm",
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

  if (kind === null || fields.length === 0) {
    return (
      <span className={cn("inline-flex items-center", SELECT_SIZE_CLASS[size], className)}>
        <ProgressCell entry={entry} />
      </span>
    );
  }

  function handleFieldChange(field: DraftField, value: string) {
    setDraft((prev) => ({ ...prev, [field]: value }));
  }

  return (
    <>
      <button
        aria-label={`Progress of ${entry.title}`}
        className={cn(
          "inline-flex w-full items-center rounded-control border border-line bg-surface px-3 text-left font-sans text-[14px] font-medium text-ink transition-[color,border-color,background-color] duration-[160ms] hover:bg-raise focus-visible:border-accent motion-reduce:transition-none",
          NUM_CLASS,
          SELECT_SIZE_CLASS[size],
          className,
        )}
        popoverTarget={panelId}
        ref={triggerRef}
        type="button"
      >
        <ProgressCell entry={entry} />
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
