// @vitest-environment happy-dom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LIBRARY_COPY } from "@/constants/log/copy";
import { useLogForm } from "@/hooks/log/use-log-form";
import { checkDuplicates } from "@/lib/api/duplicates-client";
import { createEntry } from "@/lib/api/log-client";
import type { TimelineLogTarget } from "@/types/canon/timeline";
import { testEntry } from "@/utils/log/test-entry";

vi.mock("@/lib/api/duplicates-client", () => ({
  checkDuplicates: vi.fn(),
}));

vi.mock("@/lib/api/log-client", () => ({
  createEntry: vi.fn(),
  patchEntry: vi.fn(),
}));

const movieTarget: TimelineLogTarget = {
  title: "Dune",
  year: 2021,
  kind: "movie",
  kindChoices: ["movie"],
  gameId: null,
};

const gameTarget: TimelineLogTarget = {
  title: "The Witcher 3: Wild Hunt",
  year: 2015,
  kind: "game",
  kindChoices: ["game"],
  gameId: "witcher-3",
};

const onSaved = vi.fn();

describe("useLogForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(checkDuplicates).mockResolvedValue({ ok: true, data: [] });
  });

  afterEach(cleanup);

  it("never calls createEntry when the draft is invalid", async () => {
    const view = renderHook(() => useLogForm(movieTarget, onSaved));

    act(() => {
      view.result.current.setField("title", "   ");
    });

    await act(async () => {
      await view.result.current.submit();
    });

    expect(createEntry).not.toHaveBeenCalled();
    expect(view.result.current.errors.title).toBeDefined();
    expect(view.result.current.status).toBe("idle");
  });

  it("calls createEntry once with the expected input and calls onSaved", async () => {
    vi.mocked(createEntry).mockResolvedValueOnce({
      ok: true,
      data: testEntry({
        kind: "game",
        title: "The Witcher 3: Wild Hunt",
        gameId: "witcher-3",
      }),
    });

    const view = renderHook(() => useLogForm(gameTarget, onSaved));

    act(() => {
      view.result.current.setField("status", "completed");
      view.result.current.setField("rating", "9");
      view.result.current.setField("playMinutes", "120");
    });

    await act(async () => {
      await view.result.current.submit();
    });

    expect(createEntry).toHaveBeenCalledTimes(1);
    expect(createEntry).toHaveBeenCalledWith({
      kind: "game",
      title: "The Witcher 3: Wild Hunt",
      status: "completed",
      rating: 9,
      progress: { playMinutes: 120 },
      gameId: "witcher-3",
    });
    expect(onSaved).toHaveBeenCalledWith("The Witcher 3: Wild Hunt");
  });

  it("keeps the draft and sets error when createEntry fails", async () => {
    vi.mocked(createEntry).mockResolvedValueOnce({
      ok: false,
      failure: { status: 401, code: "unauthorized", message: "", retryAfterSec: null },
    });

    const view = renderHook(() => useLogForm(movieTarget, onSaved));

    act(() => {
      view.result.current.setField("status", "completed");
      view.result.current.setField("rating", "8");
    });

    await act(async () => {
      await view.result.current.submit();
    });

    expect(view.result.current.status).toBe("error");
    expect(view.result.current.message).toBe(LIBRARY_COPY.failure.unauthorized);
    expect(view.result.current.draft.title).toBe("Dune");
    expect(view.result.current.draft.status).toBe("completed");
    expect(view.result.current.draft.rating).toBe("8");
  });
});
