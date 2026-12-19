import { describe, expect, it } from "vitest";
import { clampLevel, parseTileLevel, tileWidthFor } from "./tile-level";

describe("clampLevel", () => {
  it.each([
    [0, 1],
    [11, 10],
    [4.6, 5],
    [Number.NaN, 5],
    [7, 7],
  ])("level %f gives %i", (input, expected) => {
    expect(clampLevel(input)).toBe(expected);
  });
});

describe("tileWidthFor", () => {
  it.each([
    [1, 96],
    [5, 192],
    [10, 312],
    [99, 312],
  ])("level %i gives width %i", (level, width) => {
    expect(tileWidthFor(level)).toBe(width);
  });
});

describe("parseTileLevel", () => {
  it.each([
    ["1", 1],
    ["10", 10],
    ["0", null],
    ["11", null],
    ["05", null],
    ["", null],
    ["x", null],
  ])("%j gives %j", (raw, expected) => {
    expect(parseTileLevel(raw)).toBe(expected);
  });
});
