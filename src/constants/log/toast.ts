import { UNDO_WINDOW_SEC } from "@/constants/log/library";

/** Auto-dismiss delay in milliseconds for success toasts without an undo action. */
export const TOAST_MS = 5_000;

/** Auto-dismiss delay in milliseconds for toasts with an undo action. */
export const TOAST_UNDO_MS = UNDO_WINDOW_SEC * 1_000;

/** Maximum number of concurrent toasts before the oldest is dropped. */
export const TOAST_MAX = 3;
