import { describe, expect, it } from "vitest";
import screen from "@/data/screen.json";
import type { ScreenEntry } from "@/types/canon/screen";
import { rowStory } from "@/utils/canon/row-story";

function entry(id: string, name: string, order: number): ScreenEntry {
  const [franchise] = screen;
  const base = franchise?.entries[0];
  if (base === undefined) throw new Error("No screen data.");
  return { ...base, id, name, order, kind: "title", type: "tv", tag: null, season: undefined };
}

const all = [
  entry("a", "Show (Season 1, Ep 1-7)", 0),
  entry("b", "Show (Season 1, Ep 8-13)", 1),
  entry("c", "Show (Season 2)", 2),
];
const [a, b, c] = all;
const stories = { "m/a": "start", "m/b": "rest", "m/c": "second", "m/show:Show": "whole show" };
const line = (...parts: (ScreenEntry | undefined)[]) =>
  rowStory(
    stories,
    "m",
    parts.filter((part) => part !== undefined),
    all,
  );

describe("rowStory", () => {
  it("shows each part of a split season its own line", () => {
    expect(line(a)).toBe("start");
    expect(line(b)).toBe("rest");
  });

  it("uses the show's line only for a row covering every released season", () => {
    expect(line(a, b, c)).toBe("whole show");
    expect(line(b, c)).toBe("whole show");
    expect(line(a, b)).toBe("start");
  });

  it("counts parts, not seasons, for a show without season numbers", () => {
    const ranges = [entry("d", "Toon (Ep 1-31)", 3), entry("e", "Toon (Ep 32-85)", 4)];
    const texts = { "m/d": "early", "m/show:Toon": "all of it" };

    expect(rowStory(texts, "m", ranges, ranges)).toBe("all of it");
  });
});
