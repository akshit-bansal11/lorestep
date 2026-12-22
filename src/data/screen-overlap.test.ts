import { describe, expect, it } from "vitest";
import screen from "@/data/screen.json";
import { baseTitle } from "@/utils/canon/row-story";

/** "Show (Season 2, Ep 4-19)" covers episodes 4 to 19 of that show's season 2. */
const EPISODES = /\((?:Season (\d+), )?Ep (\d+)(?:[-–](\d+))?\)$/;

describe("screen.json rows", () => {
  it.each(screen)("lists each episode once in $id", (franchise) => {
    const seen = new Map<string, string>();
    const twice: string[] = [];
    for (const entry of franchise.entries) {
      const [, season, first, last] = EPISODES.exec(entry.name) ?? [];
      if (first === undefined) continue;
      for (let episode = Number(first); episode <= Number(last ?? first); episode += 1) {
        const key = `${baseTitle(entry.name)} ${season ?? ""} ${episode}`;
        if (seen.has(key)) twice.push(`${seen.get(key)} and ${entry.id}: ${key}`);
        seen.set(key, entry.id);
      }
    }

    expect(twice).toEqual([]);
  });

  it.each(screen)("has no two rows with one title, type and year in $id", (franchise) => {
    const keys = franchise.entries.map((entry) => `${entry.name}|${entry.type}|${entry.year}`);

    expect(keys.filter((key, index) => keys.indexOf(key) !== index)).toEqual([]);
  });
});
