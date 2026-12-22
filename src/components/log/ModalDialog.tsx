"use client";

import { type ReactNode, useEffect, useId, useLayoutEffect, useRef } from "react";
import { TITLE_CLASS } from "@/constants/canon/ui";
import { LIBRARY_COPY } from "@/constants/log/copy";
import { cn } from "@/utils/cn";
import { lockScroll } from "@/utils/ui/scroll-lock";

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

  useEffect(() => (open ? lockScroll() : undefined), [open]);

  // Esc, the X and a backdrop press (keyboard users have Esc) share one path, so an unsaved-draft guard covers all three.
  function requestClose() {
    if (onCancel?.() === true) return;
    dialog.current?.close();
  }

  return (
    <dialog
      aria-labelledby={headingId}
      className={cn(
        "overflow-y-auto overscroll-contain bg-surface p-0 text-ink backdrop:bg-[var(--tone-veil)]",
        variant === "drawer"
          ? "m-0 mr-0 ml-auto h-dvh max-h-dvh w-full max-w-md"
          : cn(
              "m-auto max-h-[90dvh] w-[calc(100%-2rem)] rounded-overlay shadow-[var(--tone-cast)]",
              variant === "wide" ? "max-w-2xl" : "max-w-lg",
            ),
      )}
      onCancel={(event) => {
        if (onCancel?.() === true) event.preventDefault();
      }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
      onClose={onClose}
      ref={dialog}
    >
      {open && (
        <div className="relative flex flex-col gap-4 p-5">
          <h2
            className={cn(TITLE_CLASS, "pr-10 text-[22px] text-ink focus-visible:outline-none!")}
            id={headingId}
            ref={heading}
            tabIndex={-1}
          >
            {title}
          </h2>
          <button
            aria-label={LIBRARY_COPY.modal.close}
            className="absolute top-4 right-4 inline-flex size-9 items-center justify-center rounded-control text-muted transition-colors duration-(--dur-2) hover:bg-raise hover:text-ink motion-reduce:transition-none"
            onClick={requestClose}
            type="button"
          >
            <svg
              aria-hidden="true"
              className="size-4"
              fill="none"
              focusable="false"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
          {children}
        </div>
      )}
    </dialog>
  );
}
