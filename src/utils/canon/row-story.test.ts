import { describe, expect, it } from "vitest";
import screen from "@/data/screen.json";
import type { ScreenEntry } from "@/types/canon/screen";
import { rowStory } from "@/utils/canon/row-story";

function entry(id: string, name: string, order: number): ScreenEntry {
  const [franchise] = screen;
  const base = franchise?.entries[0];
  if (base === undefined) throw new Error("No screen data.");
  return { ...base, id, name, order, kind: "title", type: "tv", season: undefined };
}

const all = [
  entry("a", "Show (Season 1, Ep 1-7)", 0),
  entry("b", "Show (Season 1, Ep 8-13)", 1),
  entry("c", "Show (Season 2)", 2),
];
const [a, b, c] = all;
const stories = { "m/a": "first season", "m/show:Show": "whole show" };

describe("rowStory", () => {
  it("shows a split season's line on its first row only", () => {
    expect(a && rowStory(stories, "m", [a], all)).toBe("first season");
    expect(b && rowStory(stories, "m", [b], all)).toBe("");
    expect(c && rowStory(stories, "m", [c], all)).toBe("");
  });

  it("treats an episode range with no season as parts of one show", () => {
    const ranges = [entry("d", "Cartoon (Ep 1-31)", 3), entry("e", "Cartoon (Ep 32-85)", 4)];
    const later = ranges[1];

    expect(later && rowStory({ "m/d": "one line" }, "m", [later], ranges)).toBe("");
  });

  it("uses the show's line for a row across seasons", () => {
    expect(b && c && rowStory(stories, "m", [b, c], all)).toBe("whole show");
  });
});
