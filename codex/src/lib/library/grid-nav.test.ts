import { describe, expect, it } from "vitest";
import { nextIndex } from "./grid-nav";

describe("nextIndex", () => {
  it("moves right by one", () => {
    expect(nextIndex("ArrowRight", 3, 5, 2, 20)).toBe(4);
  });

  it("moves down by one row of columns", () => {
    expect(nextIndex("ArrowDown", 3, 5, 2, 20)).toBe(8);
  });

  it("clamps at the last index", () => {
    expect(nextIndex("PageDown", 18, 5, 2, 20)).toBe(19);
  });

  it("clamps at the first index", () => {
    expect(nextIndex("ArrowLeft", 0, 5, 2, 20)).toBe(0);
  });

  it("jumps to the ends", () => {
    expect(nextIndex("End", 3, 5, 2, 20)).toBe(19);
  });

  it("ignores an unbound key", () => {
    expect(nextIndex("a", 3, 5, 2, 20)).toBeNull();
  });

  it("ignores an empty list", () => {
    expect(nextIndex("Home", 0, 5, 2, 0)).toBeNull();
  });
});
