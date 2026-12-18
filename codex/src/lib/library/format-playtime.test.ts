import { describe, expect, it } from "vitest";
import { formatPlaytime } from "./format-playtime";

describe("formatPlaytime", () => {
  it.each<{ total: number; today: number; expected: string }>([
    { total: 0, today: 0, expected: "" },
    { total: 45, today: 0, expected: "Played 45 m" },
    { total: 125, today: 45, expected: "Played 2 h 5 m · Today 45 m" },
    { total: 180, today: 60, expected: "Played 3 h · Today 1 h" },
    { total: 0, today: 30, expected: "Today 30 m" },
  ])("total $total, today $today gives '$expected'", ({ total, today, expected }) => {
    expect(formatPlaytime(total, today)).toBe(expected);
  });
});
