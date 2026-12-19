import { describe, expect, it } from "vitest";
import { computeLayout, scrollTopToReveal, tilePosition, visibleRange } from "./grid-layout";

describe("computeLayout", () => {
  it("computes 3 columns and row geometry at 800 px", () => {
    expect(computeLayout(800, 10, 192)).toEqual({
      columns: 3,
      tileWidth: 192,
      rowHeight: 352,
      rows: 4,
      totalHeight: 1392,
      count: 10,
    });
  });

  it("uses at least 1 column for narrow viewports and zero height when empty", () => {
    expect(computeLayout(100, 2, 192)).toEqual({
      columns: 1,
      tileWidth: 192,
      rowHeight: 352,
      rows: 2,
      totalHeight: 688,
      count: 2,
    });
    expect(computeLayout(800, 0, 192)).toEqual({
      columns: 3,
      tileWidth: 192,
      rowHeight: 352,
      rows: 0,
      totalHeight: 0,
      count: 0,
    });
  });
});

describe("visibleRange", () => {
  const layout = computeLayout(800, 28, 192);

  it("returns overscan-padded range at scroll 0", () => {
    expect(visibleRange(0, 600, layout)).toEqual({ start: 0, end: 12 });
  });

  it("clamps end to count at the bottom of the list", () => {
    expect(visibleRange(2904, 600, layout)).toEqual({ start: 18, end: 28 });
  });

  it("returns an empty range when count is zero", () => {
    expect(visibleRange(0, 600, computeLayout(800, 0, 192))).toEqual({ start: 0, end: 0 });
  });
});

describe("tilePosition", () => {
  it("computes top and left offsets for grid indices", () => {
    const layout = computeLayout(800, 10, 192);

    expect(tilePosition(0, layout)).toEqual({ top: 0, left: 0 });
    expect(tilePosition(2, layout)).toEqual({ top: 0, left: 416 });
    expect(tilePosition(4, layout)).toEqual({ top: 352, left: 208 });
  });
});

describe("scrollTopToReveal", () => {
  const layout = computeLayout(800, 12, 192);

  it("returns scrollTop unchanged when the row is fully visible", () => {
    expect(scrollTopToReveal(4, 200, 600, layout)).toBe(200);
  });

  it("scrolls up when the row is above the viewport", () => {
    expect(scrollTopToReveal(4, 500, 600, layout)).toBe(352);
  });

  it("scrolls down when the row extends below the viewport", () => {
    expect(scrollTopToReveal(4, 0, 600, layout)).toBe(88);
  });
});

describe("computeLayout tile widths", () => {
  it.each([
    [96, 7, 208],
    [312, 2, 532],
  ])("at tile width %i gives %i columns and row height %i", (tileWidth, columns, rowHeight) => {
    const layout = computeLayout(800, 10, tileWidth);

    expect([layout.columns, layout.rowHeight]).toEqual([columns, rowHeight]);
  });
});
