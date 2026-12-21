import { describe, expect, it } from "vitest";
import { savedText } from "@/utils/log/saved-text";

describe("savedText", () => {
  it("says Saved for an ordinary patch", () => {
    expect(savedText({ rating: 8 }, "Dune")).toBe("Saved Dune.");
  });

  it("says Archived and Unarchived for the archive patch", () => {
    expect(savedText({ archived: true }, "Dune")).toContain("Archived Dune.");
    expect(savedText({ archived: false }, "Dune")).toBe("Unarchived Dune.");
  });
});
