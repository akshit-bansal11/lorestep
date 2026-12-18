"use client";

import LogForm from "@/components/log/LogForm";
import ModalDialog from "@/components/log/ModalDialog";
import { LOG_FORM_COPY } from "@/constants/log/log-form-copy";
import type { TimelineLogTarget } from "@/types/canon/timeline";

interface LogDialogProps {
  target: TimelineLogTarget;
  onClose: () => void;
}

/** Centred modal dialog for adding one timeline row to the reader's library. */
export default function LogDialog({ target, onClose }: LogDialogProps) {
  return (
    <ModalDialog
      initialFocus="heading"
      onClose={onClose}
      open
      title={LOG_FORM_COPY.dialog.heading}
      variant="centre"
    >
      <LogForm onClose={onClose} target={target} />
    </ModalDialog>
  );
}
