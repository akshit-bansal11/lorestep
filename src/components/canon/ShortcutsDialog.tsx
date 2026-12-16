"use client";

import HotkeyList from "@/components/canon/HotkeyList";
import ModalDialog from "@/components/log/ModalDialog";
import { CONTROL_CLASS } from "@/constants/canon/ui";
import { cn } from "@/utils/cn";

interface ShortcutsDialogProps {
  open: boolean;
  onClose: () => void;
}

export default function ShortcutsDialog({ open, onClose }: ShortcutsDialogProps) {
  return (
    <ModalDialog
      initialFocus="heading"
      onClose={onClose}
      open={open}
      title="Keyboard shortcuts"
      variant="centre"
    >
      <HotkeyList />

      <button className={cn(CONTROL_CLASS, "w-full")} onClick={onClose} type="button">
        Close
      </button>
    </ModalDialog>
  );
}
