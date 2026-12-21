"use client";

import { useState } from "react";

import DeleteEntryDialog from "@/components/log/modal/DeleteEntryDialog";
import { LOG_DANGER_CLASS } from "@/constants/log/classes";
import { LIBRARY_COPY } from "@/constants/log/copy";
import type { Entry } from "@/types/log/entry";
import { cn } from "@/utils/cn";

interface EntryDeleteButtonProps {
  entry: Entry;
  onDelete: (entry: Entry) => void;
}

/** The wide Delete button; it opens a native confirmation dialog before `onDelete` runs. */
export default function EntryDeleteButton({ entry, onDelete }: EntryDeleteButtonProps) {
  const [asking, setAsking] = useState(false);

  return (
    <>
      <button
        className={cn(LOG_DANGER_CLASS, "min-w-0 flex-1 justify-center")}
        onClick={() => setAsking(true)}
        type="button"
      >
        {LIBRARY_COPY.modal.deleteAction}
      </button>
      <DeleteEntryDialog
        onCancel={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false);
          onDelete(entry);
        }}
        open={asking}
        title={entry.title}
      />
    </>
  );
}
