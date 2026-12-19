import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useEntryMetadata } from "@/hooks/log/use-entry-metadata";
import { fetchEntryMetadata } from "@/lib/api/entry-detail-client";
import { testEntry } from "@/utils/log/test-entry";

vi.mock("@/lib/api/entry-detail-client", () => ({
  fetchEntryMetadata: vi.fn(),
}));

const fetchMock = vi.mocked(fetchEntryMetadata);

describe("useEntryMetadata", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("is idle without an entry and never fetches", () => {
    const { result } = renderHook(() => useEntryMetadata(null));
    expect(result.current.status).toBe("idle");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("loads, then is ready with data", async () => {
    fetchMock.mockResolvedValue({ ok: true, data: { genres: ["Drama"] } });
    const { result } = renderHook(() => useEntryMetadata(testEntry()));
    expect(result.current.status).toBe("loading");
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current.data?.genres).toEqual(["Drama"]);
  });

  it("is empty for null data", async () => {
    fetchMock.mockResolvedValue({ ok: true, data: null });
    const { result } = renderHook(() => useEntryMetadata(testEntry()));
    await waitFor(() => expect(result.current.status).toBe("empty"));
  });

  it("treats a 404 as empty, not an error", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      failure: { status: 404, code: "not_found", message: "Not found", retryAfterSec: null },
    });
    const { result } = renderHook(() => useEntryMetadata(testEntry()));
    await waitFor(() => expect(result.current.status).toBe("empty"));
  });

  it("reports a failure and refetches on retry", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      failure: { status: 500, code: "x", message: "Boom", retryAfterSec: null },
    });
    fetchMock.mockResolvedValueOnce({ ok: true, data: { genres: ["Drama"] } });
    const { result } = renderHook(() => useEntryMetadata(testEntry()));
    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.message).toBe("Boom");
    result.current.retry();
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("refetches when the entry changes", async () => {
    fetchMock.mockResolvedValue({ ok: true, data: { genres: ["Drama"] } });
    const { result, rerender } = renderHook(({ entry }) => useEntryMetadata(entry), {
      initialProps: { entry: testEntry() },
    });
    await waitFor(() => expect(result.current.status).toBe("ready"));
    rerender({ entry: testEntry({ id: "22222222-2222-4222-8222-222222222222" }) });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  });

  it("ignores a result that arrives after unmount", async () => {
    let resolve: (value: Awaited<ReturnType<typeof fetchEntryMetadata>>) => void = () => {};
    fetchMock.mockReturnValue(new Promise((done) => (resolve = done)));
    const { result, unmount } = renderHook(() => useEntryMetadata(testEntry()));
    unmount();
    resolve({ ok: true, data: { genres: ["Drama"] } });
    expect(result.current.status).toBe("loading");
  });
});
