"use client";

import ModalDialog from "@/components/log/ModalDialog";
import { LOG_DANGER_CLASS, LOG_SECONDARY_CLASS } from "@/constants/log/classes";
import { LIBRARY_COPY } from "@/constants/log/copy";
import { cn } from "@/utils/cn";

interface DeleteEntryDialogProps {
  open: boolean;
  title: string;
  onCancel: () => void;
  onConfirm: () => void;
}

const copy = LIBRARY_COPY.modal;

/** Asks before an entry leaves the tracker. Cancel is first in order, so it is what Tab finds first. */
export default function DeleteEntryDialog({
  open,
  title,
  onCancel,
  onConfirm,
}: DeleteEntryDialogProps) {
  return (
    <ModalDialog
      initialFocus="heading"
      onClose={onCancel}
      open={open}
      title={copy.deleteTitle.replace("{title}", title)}
      variant="centre"
    >
      <p className="text-[13px] text-muted">{copy.deleteBody}</p>
      <div className="flex flex-wrap justify-end gap-2">
        <button className={LOG_SECONDARY_CLASS} onClick={onCancel} type="button">
          {copy.cancel}
        </button>
        <button className={cn(LOG_DANGER_CLASS, "text-danger")} onClick={onConfirm} type="button">
          {copy.deleteAction}
        </button>
      </div>
    </ModalDialog>
  );
}
