"use client";

import { LOG_SECONDARY_CLASS } from "@/constants/log/classes";
import { LIBRARY_COPY } from "@/constants/log/copy";
import type { Toast } from "@/types/log/toast";
import { cn } from "@/utils/cn";
import { dismissToast } from "@/utils/log/toast-store";

interface ToastItemProps {
  toast: Toast;
}

/** Single notification row inside the top-layer toast stack. */
export default function ToastItem({ toast }: ToastItemProps) {
  const isError = toast.tone === "error";

  return (
    <li>
      {/* The role sits inside the li: on it, the list would lose its item. */}
      <div
        className={cn(
          "flex animate-[rise_var(--dur-2)_var(--ease-out)] items-center gap-2 rounded-control border border-line bg-raise px-3 py-2.5 font-medium text-[14px] shadow-[var(--tone-cast)] motion-reduce:animate-none",
          isError ? "text-danger" : "text-ink",
        )}
        role={isError ? "alert" : "status"}
      >
        <p className="min-w-0 flex-1">{toast.text}</p>
        {toast.onUndo !== undefined && (
          <button
            className={cn(LOG_SECONDARY_CLASS, "shrink-0")}
            onClick={() => {
              toast.onUndo?.();
              dismissToast(toast.id);
            }}
            type="button"
          >
            {LIBRARY_COPY.remove.undo}
          </button>
        )}
        <button
          aria-label="Dismiss notification"
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-control text-muted transition-colors duration-(--dur-2) hover:bg-surface hover:text-ink motion-reduce:transition-none"
          onClick={() => dismissToast(toast.id)}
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
      </div>
    </li>
  );
}
