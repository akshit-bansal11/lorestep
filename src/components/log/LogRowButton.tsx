"use client";

import { useEffect, useRef, useState } from "react";
import LogDialog from "@/components/log/LogDialog";
import { LOG_FORM_COPY } from "@/constants/log/log-form-copy";
import { useSession } from "@/hooks/auth/use-session";
import type { TimelineLogTarget } from "@/types/canon/timeline";
import { cn } from "@/utils/cn";

interface LogRowButtonProps {
  target: TimelineLogTarget;
  className?: string;
  /** The title as the button names it, when another row shares it. */
  name?: string;
}

/** Signed-in-only "+" trigger on a timeline row; mounts the log dialog only while open. */
export default function LogRowButton({
  target,
  className,
  name = target.title,
}: LogRowButtonProps) {
  const { user } = useSession();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (wasOpen.current && !open) {
      buttonRef.current?.focus();
    }
    wasOpen.current = open;
  }, [open]);

  if (user === null) return null;

  const label = LOG_FORM_COPY.dialog.rowButton.replace("{title}", name);

  return (
    <>
      <button
        aria-label={label}
        className={cn(
          "inline-flex size-9 items-center justify-center rounded-control border border-edge bg-surface text-muted transition-[color,border-color,background-color,transform] duration-[160ms] ease-out hover:border-accent hover:bg-raise hover:text-ink focus-visible:border-accent active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100",
          className,
        )}
        onClick={() => setOpen(true)}
        ref={buttonRef}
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
          <path d="M12 5v14M5 12h14" />
        </svg>
      </button>
      {open ? <LogDialog onClose={() => setOpen(false)} target={target} /> : null}
    </>
  );
}
