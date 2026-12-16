import { describe, expect, it } from "vitest";
import { wrapIndex } from "@/utils/canon/wrap-index";

describe("wrapIndex", () => {
  it("steps within the ring", () => {
    expect(wrapIndex(2, 1, 5)).toBe(3);
    expect(wrapIndex(2, -1, 5)).toBe(1);
  });

  it("wraps at both ends", () => {
    expect(wrapIndex(4, 1, 5)).toBe(0);
    expect(wrapIndex(0, -1, 5)).toBe(4);
  });

  it("goes to the last item when stepping back from nothing selected", () => {
    expect(wrapIndex(-1, -1, 5)).toBe(4);
  });

  it("goes to the first item when stepping forward from nothing selected", () => {
    expect(wrapIndex(-1, 1, 5)).toBe(0);
  });

  it("returns -1 for an empty ring", () => {
    expect(wrapIndex(-1, 1, 0)).toBe(-1);
  });
});
