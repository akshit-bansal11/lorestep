import { describe, expect, it } from "vitest";
import screen from "@/data/screen.json";
import type { ScreenEntry } from "@/types/canon/screen";
import { rowStory } from "@/utils/canon/row-story";

function entry(id: string, name: string): ScreenEntry {
  const [franchise] = screen;
  const base = franchise?.entries[0];
  if (base === undefined) throw new Error("No screen data.");
  return { ...base, id, name, kind: "title", type: "tv", season: undefined };
}

const all = [
  entry("a", "Show (Season 1, Ep 1-7)"),
  entry("b", "Show (Season 1, Ep 8-13)"),
  entry("c", "Show (Season 2)"),
];
const [a, b, c] = all;
const stories = { "m/a": "first season", "m/show:Show": "whole show" };

describe("rowStory", () => {
  it("shares one line between the parts of a split season", () => {
    expect(a && rowStory(stories, "m", [a], all)).toBe("first season");
    expect(b && rowStory(stories, "m", [b], all)).toBe("first season");
    expect(c && rowStory(stories, "m", [c], all)).toBe("");
  });

  it("uses the show's line for a row across seasons", () => {
    expect(b && c && rowStory(stories, "m", [b, c], all)).toBe("whole show");
  });
});
