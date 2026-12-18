import { describe, expect, it } from "vitest";
import { isViewId } from "./is-view-id";

describe("isViewId", () => {
  it.each(["all", "installed", "hidden", "steam", "epic", "gog"])("accepts %s", (value) => {
    expect(isViewId(value)).toBe(true);
  });

  it.each(["", "All", "uplay", "installed "])("rejects %j", (value) => {
    expect(isViewId(value)).toBe(false);
  });
});
