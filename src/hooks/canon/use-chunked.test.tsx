import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useChunked } from "@/hooks/canon/use-chunked";

const rows = (n: number) => Array.from({ length: n }, (_, i) => i);

// Each chunk's timer is scheduled by the effect after the previous chunk commits, so one task runs
// per act() call; runAllTimers inside a single act() would only ever see the first one.
const nextTask = () =>
  act(() => {
    vi.runOnlyPendingTimers();
  });

const revealAll = (more: () => boolean) => {
  for (let i = 0; i < 20 && more(); i++) nextTask();
};

describe("useChunked", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("fills in one chunk per task", () => {
    const items = rows(5);
    const { result } = renderHook(() => useChunked(items, 2, "k"));
    expect(result.current[0]).toHaveLength(2);
    nextTask();
    expect(result.current[0]).toHaveLength(4);
    nextTask();
    expect(result.current[0]).toHaveLength(5);
    expect(result.current[1]).toBe(false);
  });

  it("keeps the revealed rows when only the array identity changes", () => {
    const { result, rerender } = renderHook(({ items }) => useChunked(items, 2, "same"), {
      initialProps: { items: rows(5) },
    });
    revealAll(() => result.current[1]);
    expect(result.current[0]).toHaveLength(5);
    rerender({ items: rows(5) });
    expect(result.current[0]).toHaveLength(5);
  });

  it("collapses to the first chunk when the reset key changes", () => {
    const { result, rerender } = renderHook(({ key }) => useChunked(rows(5), 2, key), {
      initialProps: { key: "a" },
    });
    revealAll(() => result.current[1]);
    rerender({ key: "b" });
    expect(result.current[0]).toHaveLength(2);
  });
});
