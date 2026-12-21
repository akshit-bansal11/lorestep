import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useLibrary } from "@/hooks/log/use-library";
import {
  createEntry,
  deleteEntry,
  fetchEntries,
  patchEntry,
  restoreEntry,
} from "@/lib/api/log-client";
import type { ApiFailure } from "@/types/api/api";
import { testEntry } from "@/utils/log/test-entry";

vi.mock("@/lib/api/log-client", () => ({
  fetchEntries: vi.fn(),
  createEntry: vi.fn(),
  patchEntry: vi.fn(),
  deleteEntry: vi.fn(),
  restoreEntry: vi.fn(),
}));

const dune = testEntry({ id: "a", title: "Dune", status: "completed", updatedAt: "2026-11-02" });
const heat = testEntry({ id: "b", title: "Heat", status: "planned", updatedAt: "2026-11-01" });
const offline: ApiFailure = { status: 0, code: "", message: "", retryAfterSec: null };

async function loaded() {
  vi.mocked(fetchEntries).mockResolvedValue({
    ok: true,
    data: { items: [dune, heat], nextCursor: null },
  });
  const view = renderHook(() => useLibrary());
  await waitFor(() => expect(view.result.current.loading).toBe(false));
  return view;
}

const titles = (view: Awaited<ReturnType<typeof loaded>>) =>
  view.result.current.items.map((entry) => entry.title);

beforeEach(() => {
  vi.resetAllMocks();
});

describe("useLibrary", () => {
  it("loads the first page for the default kind", async () => {
    const view = await loaded();
    expect(titles(view)).toEqual(["Dune", "Heat"]);
    expect(vi.mocked(fetchEntries).mock.calls[0]?.[0]).toMatchObject({ kind: "movie" });
  });

  it("reports a failed load with its failure and offers a reload", async () => {
    vi.mocked(fetchEntries).mockResolvedValueOnce({ ok: false, failure: offline });
    const view = renderHook(() => useLibrary());
    await waitFor(() => expect(view.result.current.failure).toEqual(offline));
    expect(view.result.current.items).toEqual([]);

    vi.mocked(fetchEntries).mockResolvedValueOnce({
      ok: true,
      data: { items: [dune], nextCursor: null },
    });
    act(() => view.result.current.reload());
    // reload() clears the failure before the request settles, so wait for the data itself.
    await waitFor(() => expect(titles(view)).toEqual(["Dune"]));
    expect(view.result.current.failure).toBeNull();
  });

  it("shows an edit at once and keeps the server's copy", async () => {
    const view = await loaded();
    let finish: (value: Awaited<ReturnType<typeof patchEntry>>) => void = () => undefined;
    vi.mocked(patchEntry).mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );

    let pending: Promise<unknown> = Promise.resolve();
    act(() => {
      pending = view.result.current.update(dune, { status: "on_hold" });
    });
    expect(view.result.current.items.find((e) => e.id === "a")?.status).toBe("on_hold");

    await act(async () => {
      finish({ ok: true, data: { ...dune, status: "on_hold", updatedAt: "2026-11-05" } });
      await pending;
    });
    expect(view.result.current.items.find((e) => e.id === "a")?.updatedAt).toBe("2026-11-05");
  });

  it("rolls an edit back when the save fails", async () => {
    const view = await loaded();
    vi.mocked(patchEntry).mockResolvedValueOnce({ ok: false, failure: offline });

    let succeeded: boolean | undefined;
    await act(async () => {
      succeeded = (await view.result.current.update(dune, { status: "dropped" })).ok;
    });

    expect(succeeded).toBe(false);
    expect(view.result.current.items.find((e) => e.id === "a")?.status).toBe("completed");
  });

  it("drops an entry from the list once it is archived", async () => {
    const view = await loaded();
    vi.mocked(patchEntry).mockResolvedValueOnce({ ok: true, data: { ...dune, archived: true } });

    await act(async () => {
      await view.result.current.update(dune, { archived: true });
    });

    expect(titles(view)).toEqual(["Heat"]);
  });

  it("keeps an entry listed when archiving it fails", async () => {
    const view = await loaded();
    vi.mocked(patchEntry).mockResolvedValueOnce({ ok: false, failure: offline });

    await act(async () => {
      await view.result.current.update(dune, { archived: true });
    });

    expect(titles(view)).toEqual(["Dune", "Heat"]);
    expect(view.result.current.items.find((e) => e.id === "a")?.archived).toBe(false);
  });

  it("returns the server's entry when a date update succeeds", async () => {
    const view = await loaded();
    const updated = { ...dune, startedAt: "2026-12-18T12:00:00.000Z" };
    vi.mocked(patchEntry).mockResolvedValueOnce({ ok: true, data: updated });

    let result: Awaited<ReturnType<typeof view.result.current.update>> | undefined;
    await act(async () => {
      result = await view.result.current.update(dune, {
        startedAt: "2026-12-18T12:00:00.000Z",
      });
    });

    expect(result).toEqual({ ok: true, data: updated });
    expect(view.result.current.items.find((e) => e.id === "a")?.startedAt).toBe(
      "2026-12-18T12:00:00.000Z",
    );
  });

  it("returns the failure when a date update fails", async () => {
    const view = await loaded();
    vi.mocked(patchEntry).mockResolvedValueOnce({ ok: false, failure: offline });

    let result: Awaited<ReturnType<typeof view.result.current.update>> | undefined;
    await act(async () => {
      result = await view.result.current.update(dune, {
        completedAt: "2026-12-18T12:00:00.000Z",
      });
    });

    expect(result).toEqual({ ok: false, failure: offline });
    expect(view.result.current.items.find((e) => e.id === "a")?.completedAt).toBeNull();
  });

  it("removes a deleted entry and puts it back when the delete fails", async () => {
    const view = await loaded();
    vi.mocked(deleteEntry).mockResolvedValueOnce({ ok: false, failure: offline });

    await act(async () => {
      await view.result.current.remove(dune);
    });
    expect(titles(view)).toContain("Dune");

    vi.mocked(deleteEntry).mockResolvedValueOnce({ ok: true, data: null });
    await act(async () => {
      await view.result.current.remove(dune);
    });
    expect(titles(view)).toEqual(["Heat"]);
  });

  it("restores a deleted entry through the restore endpoint, keeping its id", async () => {
    const view = await loaded();
    vi.mocked(deleteEntry).mockResolvedValueOnce({ ok: true, data: null });
    await act(async () => {
      await view.result.current.remove(dune);
    });

    vi.mocked(restoreEntry).mockResolvedValueOnce({ ok: true, data: dune });
    await act(async () => {
      await view.result.current.restore(dune);
    });
    expect(vi.mocked(restoreEntry)).toHaveBeenCalledWith("a");
    expect(vi.mocked(createEntry)).not.toHaveBeenCalled();
    expect(view.result.current.items.some((entry) => entry.id === "a")).toBe(true);
  });

  it("lists a new entry only when it belongs under the current filters", async () => {
    const view = await loaded();
    vi.mocked(createEntry).mockResolvedValueOnce({
      ok: true,
      data: testEntry({ id: "s", kind: "series", title: "Severance" }),
    });
    await act(async () => {
      await view.result.current.create({ kind: "series", title: "Severance" });
    });
    expect(titles(view)).not.toContain("Severance");

    vi.mocked(createEntry).mockResolvedValueOnce({
      ok: true,
      data: testEntry({ id: "m", title: "Alien" }),
    });
    await act(async () => {
      await view.result.current.create({ kind: "movie", title: "Alien" });
    });
    expect(titles(view)).toContain("Alien");
  });

  describe("overlapping saves of one entry", () => {
    type Patched = Awaited<ReturnType<typeof patchEntry>>;
    const deferred = () => {
      let finish: (value: Patched) => void = () => undefined;
      const promise = new Promise<Patched>((resolve) => {
        finish = resolve;
      });
      return { promise, finish };
    };
    const itemA = (view: Awaited<ReturnType<typeof loaded>>) =>
      view.result.current.items.find((e) => e.id === "a");

    it("keeps a newer edit of another field when an older save resolves late", async () => {
      const view = await loaded();
      const first = deferred();
      const second = deferred();
      vi.mocked(patchEntry).mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
      let p1: Promise<unknown> = Promise.resolve();
      let p2: Promise<unknown> = Promise.resolve();
      act(() => {
        p1 = view.result.current.update(dune, { status: "dropped" });
        p2 = view.result.current.update(dune, { rating: 2 });
      });
      await act(async () => {
        second.finish({
          ok: true,
          data: { ...dune, status: "completed", rating: 2, updatedAt: "2026-11-06" },
        });
        await p2;
      });
      await act(async () => {
        first.finish({
          ok: true,
          data: { ...dune, status: "dropped", rating: 9, updatedAt: "2026-11-05" },
        });
        await p1;
      });
      expect(itemA(view)).toMatchObject({ status: "dropped", rating: 2, updatedAt: "2026-11-06" });
    });

    it("does not wipe a newer edit when an older save fails afterwards", async () => {
      const view = await loaded();
      const first = deferred();
      const second = deferred();
      vi.mocked(patchEntry).mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
      let p1: Promise<unknown> = Promise.resolve();
      let p2: Promise<unknown> = Promise.resolve();
      act(() => {
        p1 = view.result.current.update(dune, { status: "dropped" });
        p2 = view.result.current.update(dune, { rating: 2 });
      });
      await act(async () => {
        second.finish({ ok: true, data: { ...dune, rating: 2, updatedAt: "2026-11-06" } });
        await p2;
      });
      await act(async () => {
        first.finish({ ok: false, failure: offline });
        await p1;
      });
      expect(itemA(view)).toMatchObject({ status: "completed", rating: 2 });
    });

    it("lets the newest of two saves of the same field win", async () => {
      const view = await loaded();
      const first = deferred();
      const second = deferred();
      vi.mocked(patchEntry).mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
      let p1: Promise<unknown> = Promise.resolve();
      let p2: Promise<unknown> = Promise.resolve();
      act(() => {
        p1 = view.result.current.update(dune, { rating: 3 });
        p2 = view.result.current.update(dune, { rating: 7 });
      });
      await act(async () => {
        second.finish({ ok: true, data: { ...dune, rating: 7, updatedAt: "2026-11-06" } });
        await p2;
      });
      await act(async () => {
        first.finish({ ok: true, data: { ...dune, rating: 3, updatedAt: "2026-11-05" } });
        await p1;
      });
      expect(itemA(view)).toMatchObject({ rating: 7, updatedAt: "2026-11-06" });
    });

    it("rolls back to the last confirmed value when two saves of a field both fail", async () => {
      const view = await loaded();
      const first = deferred();
      const second = deferred();
      vi.mocked(patchEntry).mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
      let p1: Promise<unknown> = Promise.resolve();
      let p2: Promise<unknown> = Promise.resolve();
      act(() => {
        p1 = view.result.current.update(dune, { rating: 3 });
        p2 = view.result.current.update(dune, { rating: 7 });
      });
      await act(async () => {
        first.finish({ ok: false, failure: offline });
        await p1;
        second.finish({ ok: false, failure: offline });
        await p2;
      });
      expect(itemA(view)?.rating).toBe(dune.rating);
    });

    it("shows the dates the server sets when a status changes", async () => {
      const view = await loaded();
      const completedAt = "2026-11-06T00:00:00.000Z";
      vi.mocked(patchEntry).mockResolvedValueOnce({
        ok: true,
        data: { ...dune, status: "completed", completedAt },
      });
      await act(async () => {
        await view.result.current.update(dune, { status: "completed" });
      });
      expect(itemA(view)).toMatchObject({ status: "completed", completedAt });
    });
  });
});
