import { describe, expect, it } from "vitest";
import { formatProgressCount } from "@/utils/log/progress-count";

describe("formatProgressCount", () => {
  it.each([
    ["anime", { episodes: 3 }, 12, "3/12"],
    ["anime", { episodes: 3 }, null, "3"],
    ["anime", { episodes: 0 }, 12, "0/12"],
    ["series", { seasons: 2, episodes: 5 }, null, "5"],
    ["manga", { chapters: 90, volumes: 9 }, 120, "90/120"],
    ["manga", { volumes: 9 }, null, ""],
    ["game", { playMinutes: 125 }, null, "2h 5m"],
    ["movie", { episodes: 4 }, null, ""],
    ["anime", {}, 12, ""],
    ["anime", { episodes: 3 }, 0, "3"],
  ] as const)("%s %j with total %j reads %j", (kind, progress, total, expected) => {
    expect(formatProgressCount(kind, progress, total)).toBe(expected);
  });
});
