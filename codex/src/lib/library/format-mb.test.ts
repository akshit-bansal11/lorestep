import { describe, expect, it } from "vitest";
import { formatMb } from "./format-mb";

describe("formatMb", () => {
  it("uses GB from 1024 MB up", () => {
    expect(formatMb(16384)).toBe("16 GB");
    expect(formatMb(1536)).toBe("1.5 GB");
  });

  it("keeps MB below 1 GB", () => {
    expect(formatMb(512)).toBe("512 MB");
  });
});
