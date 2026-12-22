import { describe, expect, it } from "vitest";
import { plural } from "@/utils/plural";

describe("plural", () => {
  it("is singular for one only", () => {
    expect([plural(0, "section"), plural(1, "section"), plural(2, "section")]).toEqual([
      "0 sections",
      "1 section",
      "2 sections",
    ]);
  });
});
