import { describe, expect, it } from "vitest";
import { formatSize } from "./format-size";

describe("formatSize", () => {
  it.each<{ bytes: number | null; expected: string }>([
    { bytes: null, expected: "" },
    { bytes: 0, expected: "0 B" },
    { bytes: 512, expected: "512 B" },
    { bytes: 1023, expected: "1023 B" },
    { bytes: 1024, expected: "1.0 KB" },
    { bytes: 1048576, expected: "1.0 MB" },
    { bytes: 5000000, expected: "4.8 MB" },
    { bytes: 1073741824, expected: "1.0 GB" },
  ])("formats $bytes as $expected", ({ bytes, expected }) => {
    expect(formatSize(bytes)).toBe(expected);
  });
});
