"use client";

import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { NUM_CLASS } from "@/constants/canon/ui";
import { LOG_CONTROL_CLASS } from "@/constants/log/classes";
import { LIBRARY_COPY } from "@/constants/log/copy";
import { SELECT_SIZE_CLASS } from "@/constants/ui/select";
import type { Entry } from "@/types/log/entry";
import type { LocalPatch } from "@/types/log/library";
import { cn } from "@/utils/cn";
import { dateInputToIso, isoToDateInput } from "@/utils/log/date-input";
import { formatDate } from "@/utils/log/format-date";
import { showToast } from "@/utils/log/toast-store";

interface DateEditCellProps {
  entry: Entry;
  field: "startedAt" | "completedAt";
  label: string;
  onSave: (entry: Entry, patch: LocalPatch) => void;
  size?: "sm" | "md";
  className?: string;
}

/** Inline date cell that swaps between a formatted button and a native date input on click. */
export default function DateEditCell({
  entry,
  field,
  label,
  onSave,
  size = "sm",
  className,
}: DateEditCellProps) {
  const [editing, setEditing] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const skipBlurRef = useRef(false);
  const returnFocusRef = useRef(false);

  const currentValue = entry[field];
  const currentInput = isoToDateInput(currentValue);
  const formatted = formatDate(currentValue);
  const ariaLabel = LIBRARY_COPY.cells[field].replace("{title}", entry.title);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
    } else if (returnFocusRef.current) {
      returnFocusRef.current = false;
      buttonRef.current?.focus();
    }
  }, [editing]);

  function saveField(nextValue: string | null) {
    const patch: LocalPatch =
      field === "startedAt" ? { startedAt: nextValue } : { completedAt: nextValue };
    onSave(entry, patch);
  }

  function commit(input: HTMLInputElement) {
    // A partly typed or impossible date reads as "" but is not a deliberate clear.
    if (input.validity.badInput) {
      input.value = currentInput;
      showToast({ tone: "error", text: LIBRARY_COPY.cells.invalidDate.replace("{label}", label) });
      setEditing(false);
      return;
    }

    const trimmed = input.value.trim();
    if (trimmed === "") {
      if (currentValue !== null) saveField(null);
      setEditing(false);
      return;
    }

    const iso = dateInputToIso(trimmed);
    if (iso === null) {
      showToast({ tone: "error", text: LIBRARY_COPY.cells.invalidDate.replace("{label}", label) });
      setEditing(false);
      return;
    }

    if (trimmed !== currentInput) {
      saveField(iso);
    }
    setEditing(false);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      skipBlurRef.current = true;
      returnFocusRef.current = true;
      commit(event.currentTarget);
    } else if (event.key === "Escape") {
      event.preventDefault();
      skipBlurRef.current = true;
      returnFocusRef.current = true;
      setEditing(false);
    }
  }

  if (editing) {
    return (
      <input
        aria-label={ariaLabel}
        className={cn(LOG_CONTROL_CLASS, size === "sm" && "h-8!", "w-full", NUM_CLASS, className)}
        defaultValue={currentInput}
        onBlur={(event) => {
          if (skipBlurRef.current) {
            skipBlurRef.current = false;
            return;
          }
          commit(event.currentTarget);
        }}
        onKeyDown={handleKeyDown}
        ref={inputRef}
        type="date"
      />
    );
  }

  return (
    <button
      aria-label={ariaLabel}
      className={cn(
        "inline-flex w-full items-center rounded-control border border-line bg-surface px-3 text-left font-sans text-[14px] font-medium text-ink transition-[color,border-color,background-color] duration-[160ms] hover:bg-raise focus-visible:border-accent motion-reduce:transition-none",
        NUM_CLASS,
        SELECT_SIZE_CLASS[size],
        formatted === "" && "text-muted",
        className,
      )}
      onClick={() => {
        skipBlurRef.current = false;
        setEditing(true);
      }}
      ref={buttonRef}
      type="button"
    >
      {formatted === "" ? "—" : formatted}
    </button>
  );
}
