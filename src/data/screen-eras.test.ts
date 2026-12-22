import { describe, expect, it } from "vitest";
import { SCREEN_ERAS } from "@/constants/canon/screen-eras";
import { SCREEN_CHIPS } from "@/constants/canon/screen-views";
import screen from "@/data/screen.json";
import type { ScreenEntry } from "@/types/canon/screen";

const entries: Pick<ScreenEntry, "id" | "continuity">[] = screen.flatMap(
  (franchise): Pick<ScreenEntry, "id" | "continuity">[] => franchise.entries,
);

/** Every collapsed section, with why it is outside the main story. A canon title never goes here. */
const COLLAPSED: Readonly<Record<string, string>> = {
  "star-wars/others": "Legends, non-canon and stand-alone preschool titles",
  "lord-of-the-rings/bakshi-rankinbass": "earlier animated films, separate continuity",
  "dc/dceu-other-versions": "another version of a film already in the line",
  "dune/earlier-adaptations": "earlier adaptations of the same books",
  "planet-of-the-apes/earlier-continuities": "other continuities",
  "wizarding-world/reboot": "reboot",
  "predator/alien-crossovers": "Alien vs. Predator crossover line",
  "transformers/other-continuities": "other continuities",
};

describe("collapsed sections", () => {
  it("are all on the allow-list", () => {
    const collapsed = screen.flatMap((franchise) =>
      franchise.groups.flatMap((group) =>
        "side" in group && group.side === true ? [`${franchise.id}/${group.id}`] : [],
      ),
    );

    expect(collapsed.sort()).toEqual(Object.keys(COLLAPSED).sort());
  });
});

describe("eras", () => {
  it.each(SCREEN_ERAS)("lists every $continuity row once, and only real ones", (set) => {
    const listed = [...set.eras.flatMap((era) => era.entryIds), ...set.none];
    const rows = entries.filter((entry) => entry.continuity === set.continuity);

    expect([...listed].sort()).toEqual(rows.map((entry) => entry.id).sort());
  });
});

describe("chips", () => {
  it("lists every Marvel row under some chip besides Complete Marvel", () => {
    const listed = new Set(
      (SCREEN_CHIPS.marvel ?? []).flatMap((chip) => [...(chip.continuities ?? [])]),
    );
    const marvel = screen.find((franchise) => franchise.id === "marvel");

    expect(marvel?.entries.filter((entry) => !listed.has(entry.continuity))).toEqual([]);
  });
});
