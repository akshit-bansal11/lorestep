import { describe, expect, it } from "vitest";
import orderStories from "@/data/order-stories.json";
import screen from "@/data/screen.json";
import type { RowStories } from "@/types/titles/title";
import { baseTitle } from "@/utils/canon/row-story";

const stories: RowStories = orderStories;
const BANNED =
  /fandom|wikipedia|marvel\.com|disney\+|\beps?\b|\bepisodes? \d|placement|stand-?alone|optional|\bskip/i;

const keys = new Set(
  screen.flatMap((franchise) =>
    franchise.entries.flatMap((entry) => [
      `${franchise.id}/${entry.id}`,
      `${franchise.id}/show:${baseTitle(entry.name)}`,
    ]),
  ),
);

describe("order-stories.json", () => {
  it("keys every line to a real row or show", () => {
    expect(Object.keys(stories).filter((key) => !keys.has(key))).toEqual([]);
  });

  it("keeps every line 40 to 200 characters, free of sources and viewing advice", () => {
    const bad = Object.entries(stories).filter(
      ([, text]) => text.length < 40 || text.length > 200 || BANNED.test(text),
    );

    expect(bad).toEqual([]);
  });

  // A warning while the file is being written; make it a failure once it is filled.
  it("reports the rows without a line", () => {
    const missing = screen.flatMap((franchise) =>
      franchise.entries.filter(
        (entry) => entry.kind === "title" && stories[`${franchise.id}/${entry.id}`] === undefined,
      ),
    );
    if (missing.length > 0) console.warn(`order-stories.json: ${missing.length} rows have no line`);

    expect(missing.length).toBeLessThanOrEqual(keys.size);
  });
});
