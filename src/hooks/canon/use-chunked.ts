"use client";

import { useEffect, useState } from "react";

interface Slice {
  key: string;
  count: number;
}

/**
 * Reveals a long list in chunks instead of all at once. Nine hundred table rows
 * mounted in a single commit stalls the first paint and makes every entrance
 * animation stutter; one chunk per task keeps the main thread free between them.
 * Returns the slice to render plus whether more is still arriving.
 *
 * The slice collapses back to the first chunk only when `resetKey` changes (the
 * scope, sort, filter or row count), never when `items` is merely a new array.
 * Editing one row far down rebuilds the array; resetting then would drop the
 * reader back to the top of a table they had scrolled.
 */
export function useChunked<T>(items: readonly T[], step: number, resetKey: string): [T[], boolean] {
  const [slice, setSlice] = useState<Slice>({ key: resetKey, count: step });

  // Resetting during render is React's own answer to "the input changed, drop
  // the derived state" — an effect would paint the stale slice for one frame.
  if (slice.key !== resetKey) setSlice({ key: resetKey, count: step });

  const count = slice.key === resetKey ? slice.count : step;
  const done = count >= items.length;

  useEffect(() => {
    if (slice.key !== resetKey || slice.count >= items.length) return;

    const timer = setTimeout(() => {
      setSlice((current) =>
        current.key === resetKey ? { key: resetKey, count: current.count + step } : current,
      );
    }, 0);

    return () => clearTimeout(timer);
  }, [slice, resetKey, items.length, step]);

  return [items.slice(0, count), !done];
}
