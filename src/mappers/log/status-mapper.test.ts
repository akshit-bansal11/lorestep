import { describe, expect, it } from "vitest";

import { CANONICAL_STATUSES, EXTENSION_STATUSES, LIBRARY_STATUSES } from "@/constants/log/statuses";
import {
  fromExtension,
  toCanonical,
  toExtension,
  toLibraryStatus,
} from "@/mappers/log/status-mapper";

describe("status mapper", () => {
  it.each(LIBRARY_STATUSES)("round-trips the library id %s", (status) => {
    expect(toLibraryStatus(toCanonical(status))).toBe(status);
  });

  it.each([
    ["playing", "in_progress", null],
    ["backlogged", "planned", "own"],
    ["wishlist", "planned", "wishlist"],
    ["own", null, "own"],
    ["trash", "dropped", "trash"],
  ] as const)("stores %s as (%s, %s)", (status, canonical, shelf) => {
    expect(toCanonical(status)).toEqual({ status: canonical, shelf });
  });

  it("maps nothing set to null", () => {
    expect(toLibraryStatus({ status: null, shelf: null })).toBeNull();
  });

  it.each(EXTENSION_STATUSES)("round-trips the extension id %s", (status) => {
    expect(toExtension(fromExtension(status))).toBe(status);
  });

  it.each(CANONICAL_STATUSES)("round-trips %s through the extension", (status) => {
    expect(fromExtension(toExtension(status))).toBe(status);
  });
});
