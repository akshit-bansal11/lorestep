"use client";

import { useCallback, useState } from "react";
import DeletedList from "@/components/log/DeletedList";
import ModalDialog from "@/components/log/ModalDialog";
import { LOG_CONTROL_CLASS } from "@/constants/log/classes";
import { LIBRARY_COPY } from "@/constants/log/copy";
import type { RecentlyDeletedProps } from "@/types/log/recently-deleted";

const copy = LIBRARY_COPY.deleted;

/** The way back to a delete once its Undo toast is gone. */
export default function RecentlyDeleted({ onRestore }: RecentlyDeletedProps) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <button className={LOG_CONTROL_CLASS} onClick={() => setOpen(true)} type="button">
        {copy.open}
      </button>
      <ModalDialog
        initialFocus="heading"
        onClose={close}
        open={open}
        title={copy.open}
        variant="centre"
      >
        <DeletedList onRestore={onRestore} />
      </ModalDialog>
    </>
  );
}
