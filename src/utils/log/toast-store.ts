import { TOAST_MAX, TOAST_MS, TOAST_UNDO_MS } from "@/constants/log/toast";
import type { Toast, ToastInput } from "@/types/log/toast";

const EMPTY_TOASTS: readonly Toast[] = [];
const listeners = new Set<() => void>();
const timers = new Map<number, ReturnType<typeof setTimeout>>();

let nextId = 1;
let toasts: readonly Toast[] = EMPTY_TOASTS;

function clearTimer(id: number): void {
  const timer = timers.get(id);
  if (timer === undefined) return;
  clearTimeout(timer);
  timers.delete(id);
}

function notify(): void {
  for (const listener of listeners) listener();
}

/** Add a toast to the store, replacing any active toast with the same key. */
export function showToast(input: ToastInput): number {
  const id = nextId++;
  const key = input.key ?? null;
  const toast: Toast = {
    id,
    key,
    text: input.text,
    tone: input.tone,
    ...(input.onUndo ? { onUndo: input.onUndo } : {}),
  };

  let next = toasts;
  if (key !== null) {
    for (const existing of toasts) {
      if (existing.key === key) clearTimer(existing.id);
    }
    next = toasts.filter((existing) => existing.key !== key);
  }

  next = [...next, toast];
  while (next.length > TOAST_MAX) {
    const [oldest, ...rest] = next;
    if (oldest) clearTimer(oldest.id);
    next = rest;
  }
  toasts = next;

  if (toast.tone !== "error") {
    const delay = toast.onUndo ? TOAST_UNDO_MS : TOAST_MS;
    timers.set(
      id,
      setTimeout(() => {
        dismissToast(id);
      }, delay),
    );
  }

  notify();
  return id;
}

/** Remove a toast by id and cancel any pending auto-dismiss timer. */
export function dismissToast(id: number): void {
  clearTimer(id);
  const next = toasts.filter((toast) => toast.id !== id);
  if (next.length === toasts.length) return;
  toasts = next.length === 0 ? EMPTY_TOASTS : next;
  notify();
}

/** Subscribe to toast store updates for useSyncExternalStore. */
export function subscribeToasts(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Return the current active toast list snapshot. */
export function getToastsSnapshot(): readonly Toast[] {
  return toasts;
}

/** Return a stable empty toast list snapshot for server rendering. */
export function getServerToastsSnapshot(): readonly Toast[] {
  return EMPTY_TOASTS;
}
