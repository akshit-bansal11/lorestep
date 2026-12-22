import { describe, expect, it } from "vitest";
import { SCREEN_CHIPS } from "@/constants/canon/screen-views";
import screen from "@/data/screen.json";
import { screenStories } from "@/lib/titles/row-stories";
import type { ScreenEntry, ScreenFranchise } from "@/types/canon/screen";
import { rowKey } from "@/utils/canon/row-story";
import { buildScreenView } from "@/utils/canon/screen-view";
import { toScreenBlocks } from "@/utils/canon/to-screen-blocks";

const franchises: ScreenFranchise[] = JSON.parse(JSON.stringify(screen));

/** "Show (Season 2, Ep 4-19)" or "Show (Seasons 1–2)": the show, then where the row starts. */
const PART = /^(.+) \(Seasons? (\d+)(?:, Ep (\d+))?[^()]*\)$/;

const unreleased = (entry: ScreenEntry) => entry.tag === "upcoming" || entry.year === null;

/** Every list the site shows: each chip with its grouping off and on. */
const lists = franchises.flatMap((franchise) => {
  const byId = new Map(franchise.entries.map((entry) => [entry.id, entry]));
  const chips = SCREEN_CHIPS[franchise.id];
  const views =
    chips === undefined
      ? [{ name: franchise.id, chip: "", blocks: toScreenBlocks(franchise) }]
      : chips.flatMap((chip) =>
          [false, true].map((grouped) => ({
            name: `${franchise.id}/${chip.id}${grouped ? "/grouped" : ""}`,
            chip: chip.id,
            blocks: buildScreenView(franchise, chip, grouped),
          })),
        );
  return views.map((view) => ({
    ...view,
    rows: view.blocks
      .flatMap((block) => block.rows)
      .flatMap((row) => {
        const entry = byId.get(row.id);
        const parts = [row.id, ...(row.anchors ?? [])].flatMap((id) => byId.get(id) ?? []);
        return row.kind === "title" && entry !== undefined
          ? [{ title: row.title, entry, parts }]
          : [];
      }),
  }));
});

describe("screen order", () => {
  it("never lists a show's seasons or episodes out of order", () => {
    const wrong: string[] = [];
    // Platform, studio and phase sections restart the story, so only one-list views are compared.
    for (const list of lists.filter((item) => !/(sony-fox|tv|mcu)\/grouped$/.test(item.name))) {
      const reached = new Map<string, number>();
      for (const { title, entry } of list.rows) {
        const [, show, season, episode] = PART.exec(title) ?? [];
        if (show === undefined) continue;
        const key = `${entry.continuity}/${show}`;
        const at = Number(season) * 1000 + Number(episode ?? 1);
        if (at < (reached.get(key) ?? 0)) wrong.push(`${list.name}: ${title}`);
        reached.set(key, at);
      }
    }
    expect(wrong).toEqual([]);
  });

  it("shows no line twice in one list", () => {
    const stories = new Map(franchises.map((item) => [item.id, screenStories(item)]));
    const twice: string[] = [];
    for (const list of lists) {
      const texts = stories.get(list.name.split("/")[0] ?? "") ?? {};
      const seen = new Set<string>();
      for (const row of list.rows) {
        const [head, ...tail] = row.parts.map((part) => part.id);
        const text = head === undefined ? undefined : texts[rowKey(head, tail)];
        if (text === undefined) continue;
        if (seen.has(text)) twice.push(`${list.name}: ${row.title}`);
        seen.add(text);
      }
    }
    expect(twice).toEqual([]);
  });

  it("never merges a released part with an unreleased one", () => {
    const mixed = lists.flatMap((list) =>
      list.rows
        .filter((row) => new Set(row.parts.map(unreleased)).size > 1)
        .map((row) => `${list.name}: ${row.title}`),
    );
    expect(mixed).toEqual([]);
  });

  it("puts no announced sequel before its predecessor", () => {
    const pairs = [
      ["avengers-doomsday", "avengers-secret-wars"],
      ["avengers-doomsday", "daredevil-born-again-season-3"],
      ["x-men-97-season-2", "x-men-97-season-3"],
    ] as const;
    for (const list of lists) {
      const ids = list.rows.flatMap((row) => row.parts.map((part) => part.id));
      for (const [first, then] of pairs) {
        if (!ids.includes(first) || !ids.includes(then)) continue;
        expect(ids.indexOf(first), `${list.name}: ${then}`).toBeLessThan(ids.indexOf(then));
      }
    }
  });

  it("lists released Marvel Animation before unreleased", () => {
    const rows = lists.find((list) => list.name === "marvel/animation")?.rows ?? [];
    const flags = rows.map((row) => unreleased(row.entry));
    expect(flags).toEqual([...flags].sort((left, right) => Number(left) - Number(right)));
  });

  it("has no whole-series row beside a show's season rows", () => {
    const stargirl = franchises
      .flatMap((franchise) => franchise.entries)
      .filter((entry) => entry.name.startsWith("Stargirl"));
    expect(stargirl.map((entry) => entry.name)).not.toContain("Stargirl");
  });

  it("puts The Amazing Spider-Man 2 before Fantastic Four (2015)", () => {
    const ids = lists
      .find((list) => list.name === "marvel/sony-fox")
      ?.rows.map((row) => row.entry.id);
    expect(ids?.indexOf("the-amazing-spider-man-2")).toBeLessThan(
      ids?.indexOf("fantastic-four-2015") ?? -1,
    );
  });
});

describe("review fixes", () => {
  const rows = (name: string) => lists.find((list) => list.name === name)?.rows ?? [];
  const ids = (name: string) => rows(name).map((row) => row.entry.id);

  it("shows What If in the MCU, and the MCU's animation in Marvel Animation", () => {
    expect(ids("marvel/mcu")).toContain("what-if-season-1");
    expect(ids("marvel/animation")).toEqual(
      expect.arrayContaining(["eyes-of-wakanda", "i-am-groot-season-1", "what-if-season-1"]),
    );
  });

  it("starts Sony and Fox with Origins and lists Legion and The Gifted", () => {
    expect(ids("marvel/sony-fox")[0]).toBe("x-men-origins-wolverine");
    expect(ids("marvel/sony-fox")).toEqual(expect.arrayContaining(["legion", "the-gifted"]));
    expect(ids("marvel/complete")).toEqual(expect.arrayContaining(["legion", "the-gifted"]));
  });

  it("places the 1975 Wonder Woman series after the 2017 film by story year", () => {
    const all = ids("dc/all/grouped");
    expect(all.indexOf("wonder-woman")).toBeLessThan(all.indexOf("wonder-woman-2"));
  });
});
