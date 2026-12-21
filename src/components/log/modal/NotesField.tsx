"use client";

import { useState } from "react";

import { LOG_LABEL_CLASS, LOG_TEXTAREA_CLASS } from "@/constants/log/classes";
import { LIBRARY_COPY } from "@/constants/log/copy";
import { ENTRY_LIMITS } from "@/constants/log/entries";
import type { Entry } from "@/types/log/entry";
import type { LocalPatch } from "@/types/log/library";

interface NotesFieldProps {
  entry: Entry;
  onSave: (entry: Entry, patch: LocalPatch) => void;
}

/** Notes textarea that saves on blur only when the text changed. */
export default function NotesField({ entry, onSave }: NotesFieldProps) {
  const [value, setValue] = useState(entry.notes);

  function handleBlur() {
    if (value !== entry.notes) {
      onSave(entry, { notes: value });
    }
  }

  return (
    <label className={LOG_LABEL_CLASS}>
      {LIBRARY_COPY.editor.notes}
      <textarea
        className={LOG_TEXTAREA_CLASS}
        maxLength={ENTRY_LIMITS.notes}
        onBlur={handleBlur}
        onChange={(event) => setValue(event.target.value)}
        value={value}
      />
    </label>
  );
}
