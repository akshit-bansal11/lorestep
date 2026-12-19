import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TOAST_MS, TOAST_UNDO_MS } from "@/constants/log/toast";
import {
  dismissToast,
  getServerToastsSnapshot,
  getToastsSnapshot,
  showToast,
  subscribeToasts,
} from "@/utils/log/toast-store";

describe("toast store", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
  });

  afterEach(() => {
    for (const toast of getToastsSnapshot()) {
      dismissToast(toast.id);
    }
    vi.useRealTimers();
  });

  it("replaces an earlier toast with the same key", () => {
    showToast({ key: "save", text: "First", tone: "success" });
    showToast({ key: "save", text: "Second", tone: "success" });
    expect(getToastsSnapshot().map((toast) => toast.text)).toEqual(["Second"]);
  });

  it("drops the oldest toast when exceeding TOAST_MAX", () => {
    showToast({ text: "One", tone: "success" });
    showToast({ text: "Two", tone: "success" });
    showToast({ text: "Three", tone: "success" });
    showToast({ text: "Four", tone: "success" });
    expect(getToastsSnapshot().map((toast) => toast.text)).toEqual(["Two", "Three", "Four"]);
  });

  it("auto-dismisses a success toast after TOAST_MS", () => {
    showToast({ text: "Saved", tone: "success" });
    vi.advanceTimersByTime(TOAST_MS - 1);
    expect(getToastsSnapshot()).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(getToastsSnapshot()).toHaveLength(0);
  });

  it("keeps an error toast after TOAST_UNDO_MS", () => {
    showToast({ text: "Could not save", tone: "error" });
    vi.advanceTimersByTime(TOAST_UNDO_MS);
    expect(getToastsSnapshot()).toHaveLength(1);
  });

  it("keeps an undo toast past TOAST_MS and dismisses after TOAST_UNDO_MS", () => {
    showToast({ text: "Deleted", tone: "success", onUndo: vi.fn() });
    vi.advanceTimersByTime(TOAST_MS);
    expect(getToastsSnapshot()).toHaveLength(1);
    vi.advanceTimersByTime(TOAST_UNDO_MS - TOAST_MS);
    expect(getToastsSnapshot()).toHaveLength(0);
  });

  it("removes a toast when dismissed", () => {
    const id = showToast({ text: "Saved", tone: "success" });
    dismissToast(id);
    expect(getToastsSnapshot()).toHaveLength(0);
  });

  it("keeps the snapshot reference stable when nothing changed", () => {
    const emptySnapshot = getToastsSnapshot();
    dismissToast(999_999);
    expect(getToastsSnapshot()).toBe(emptySnapshot);

    showToast({ text: "Saved", tone: "success" });
    const activeSnapshot = getToastsSnapshot();
    dismissToast(999_999);
    expect(getToastsSnapshot()).toBe(activeSnapshot);
  });

  it("notifies subscribers on show and dismiss", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeToasts(listener);
    const id = showToast({ text: "Saved", tone: "success" });
    dismissToast(id);
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
  });

  it("returns a stable empty snapshot for the server", () => {
    expect(getServerToastsSnapshot()).toBe(getServerToastsSnapshot());
    expect(getServerToastsSnapshot()).toEqual([]);
  });
});
