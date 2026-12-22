import { describe, expect, it } from "vitest";
import screen from "@/data/screen.json";
import { screenCardInfo } from "@/utils/titles/card-info";

describe("screenCardInfo", () => {
  it("hands the popup no note, even for an entry that has one", () => {
    const [franchise] = screen;
    const entry = franchise?.entries[0];
    if (franchise === undefined || entry === undefined) throw new Error("No screen data.");

    const info = screenCardInfo(franchise.id, {
      ...entry,
      kind: "title",
      type: "movie",
      note: "Research note.",
    });

    expect(info.note).toBe("");
  });
});
