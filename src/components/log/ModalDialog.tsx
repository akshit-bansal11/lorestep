"use client";

import { type ReactNode, useId, useLayoutEffect, useRef } from "react";
import { TITLE_CLASS } from "@/constants/canon/ui";
import { cn } from "@/utils/cn";

interface ModalDialogProps {
  open: boolean;
  title: string;
  /** Fired when the dialog closes, including by Escape. Idempotent: it may fire after `open` is already false. */
  onClose: () => void;
  /** Fired on Escape before the dialog closes; return true to keep it open (an unsaved draft). */
  onCancel?: () => boolean;
  /** A side panel, a centred box, or a wider centred box for a detail view. */
  variant: "drawer" | "centre" | "wide";
  /** Where focus lands on open: the heading, or the first text field when the dialog is a search. */
  initialFocus: "heading" | "field";
  children: ReactNode;
}

/**
 * A native modal `<dialog>` (UI-10): the browser supplies the top layer, the inert background,
 * Escape and focus return. Initial focus goes to the heading (UI-D09), since the first control in
 * these dialogs can be a destructive one. The element stays mounted so `close()` can return focus;
 * its contents mount only while open.
 */
export default function ModalDialog({
  open,
  title,
  onClose,
  onCancel,
  variant,
  initialFocus,
  children,
}: ModalDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const headingId = useId();

  // A layout effect, so close() (and its focus return) runs before any passive effect in the same
  // commit that moves focus on purpose, such as the Undo that appears after a delete.
  useLayoutEffect(() => {
    const element = dialog.current;
    if (element === null) return;
    if (open && !element.open) {
      element.showModal();
      if (initialFocus === "field") element.querySelector("input")?.focus();
      else heading.current?.focus();
    } else if (!open && element.open) {
      element.close();
    }
  }, [open, initialFocus]);

  return (
    <dialog
      aria-labelledby={headingId}
      className={cn(
        "max-h-dvh overflow-y-auto bg-surface p-0 text-ink backdrop:bg-[var(--tone-veil)]",
        variant === "drawer"
          ? "m-0 mr-0 ml-auto h-dvh w-full max-w-md"
          : cn(
              "m-auto w-[calc(100%-2rem)] rounded-overlay shadow-[var(--tone-cast)]",
              variant === "wide" ? "max-w-2xl" : "max-w-lg",
            ),
      )}
      onCancel={(event) => {
        if (onCancel?.() === true) event.preventDefault();
      }}
      onClose={onClose}
      ref={dialog}
    >
      {open && (
        <div className="flex flex-col gap-4 p-5">
          <h2
            className={cn(TITLE_CLASS, "text-[22px] text-ink")}
            id={headingId}
            ref={heading}
            tabIndex={-1}
          >
            {title}
          </h2>
          {children}
        </div>
      )}
    </dialog>
  );
}
