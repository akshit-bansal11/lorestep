import { describe, expect, it } from "vitest";

import type { DuplicateCandidate, DuplicateReason, ExistingEntry } from "@/types/log/duplicate";
import { findDuplicates } from "@/utils/log/find-duplicates";

function makeCandidate(overrides: Partial<DuplicateCandidate> = {}): DuplicateCandidate {
  return {
    kind: "movie",
    title: "Dune",
    ext: null,
    gameId: null,
    altTitles: [],
    ...overrides,
  };
}

function makeEntry(overrides: Partial<ExistingEntry> = {}): ExistingEntry {
  return {
    id: "entry-1",
    kind: "movie",
    title: "Other Title",
    extSource: null,
    extId: null,
    gameId: null,
    ...overrides,
  };
}

describe("findDuplicates", () => {
  it("returns an empty array when existing is empty", () => {
    expect(findDuplicates(makeCandidate(), [])).toEqual([]);
  });

  it.each<{
    name: string;
    candidate: DuplicateCandidate;
    entry: ExistingEntry;
    reason: DuplicateReason;
  }>([
    {
      name: "game-id",
      candidate: makeCandidate({ kind: "game", title: "The Witcher 3", gameId: "witcher-3" }),
      entry: makeEntry({ kind: "game", title: "TW3", gameId: "witcher-3" }),
      reason: "game-id",
    },
    {
      name: "ext",
      candidate: makeCandidate({
        kind: "movie",
        title: "Dune",
        ext: { source: "tmdb", id: "438631" },
      }),
      entry: makeEntry({
        kind: "movie",
        title: "Dune: Part One",
        extSource: "tmdb",
        extId: "438631",
      }),
      reason: "ext",
    },
    {
      name: "title",
      candidate: makeCandidate({ kind: "movie", title: "The Matrix" }),
      entry: makeEntry({ kind: "movie", title: "the matrix" }),
      reason: "title",
    },
    {
      name: "alt-title",
      candidate: makeCandidate({
        kind: "anime",
        title: "Attack on Titan",
        altTitles: ["Shingeki no Kyojin", "進撃の巨人"],
      }),
      entry: makeEntry({ kind: "anime", title: "進撃の巨人" }),
      reason: "alt-title",
    },
    {
      name: "similar",
      candidate: makeCandidate({ kind: "anime", title: "Shangri-La Frontier" }),
      entry: makeEntry({ kind: "anime", title: "ShangriLa Frontier" }),
      reason: "similar",
    },
    {
      name: "adoptable",
      candidate: makeCandidate({ kind: "game", title: "Hades", gameId: "hades" }),
      entry: makeEntry({ kind: "game", title: "Hades", gameId: null }),
      reason: "adoptable",
    },
  ])("matches rule $name alone", ({ candidate, entry, reason }) => {
    expect(findDuplicates(candidate, [entry])).toEqual([
      { id: entry.id, title: entry.title, kind: entry.kind, reason },
    ]);
  });

  it("marks a match that is hidden in the archive", () => {
    const matches = findDuplicates(makeCandidate(), [
      makeEntry({ id: "live", title: "Dune" }),
      makeEntry({ id: "hidden", title: "Dune", archived: true }),
    ]);

    expect(matches.find((match) => match.id === "hidden")?.archived).toBe(true);
    expect(matches.find((match) => match.id === "live")?.archived).toBeUndefined();
  });

  it("picks the highest-priority rule when an entry matches multiple rules", () => {
    const candidate = makeCandidate({
      kind: "movie",
      title: "Dune",
      ext: { source: "tmdb", id: "438631" },
    });
    const entry = makeEntry({
      kind: "movie",
      title: "Dune",
      extSource: "tmdb",
      extId: "438631",
    });

    expect(findDuplicates(candidate, [entry])).toEqual([
      { id: "entry-1", title: "Dune", kind: "movie", reason: "ext" },
    ]);
  });

  it("does not match different kinds by title, but matches ext across kinds", () => {
    const candidate = makeCandidate({
      kind: "movie",
      title: "Fargo",
      ext: { source: "tmdb", id: "275" },
    });
    const titleOnlyOtherKind = makeEntry({ id: "e-series", kind: "series", title: "Fargo" });
    const extOtherKind = makeEntry({
      id: "e-ext",
      kind: "series",
      title: "Fargo TV",
      extSource: "tmdb",
      extId: "275",
    });

    expect(findDuplicates(candidate, [titleOnlyOtherKind, extOtherKind])).toEqual([
      { id: "e-ext", title: "Fargo TV", kind: "series", reason: "ext" },
    ]);
  });

  it("matches Japanese entry against English candidate via altTitles", () => {
    const candidate = makeCandidate({
      kind: "anime",
      title: "Attack on Titan",
      altTitles: ["進撃の巨人"],
    });
    const entry = makeEntry({ kind: "anime", title: "進撃の巨人" });

    expect(findDuplicates(candidate, [entry])).toEqual([
      { id: "entry-1", title: "進撃の巨人", kind: "anime", reason: "alt-title" },
    ]);
  });

  it("matches spacing variants like ShangriLa Frontier vs Shangri-La Frontier", () => {
    const candidate = makeCandidate({ kind: "anime", title: "ShangriLa Frontier" });
    const entry = makeEntry({ kind: "anime", title: "Shangri-La Frontier" });

    const matches = findDuplicates(candidate, [entry]);
    expect(matches).toHaveLength(1);
    expect(["title", "similar"]).toContain(matches[0]?.reason);
  });

  it("does not match distinct numbered sequels like Final Fantasy VII vs VIII", () => {
    const candidate = makeCandidate({ kind: "game", title: "Final Fantasy VII" });
    const entry = makeEntry({ kind: "game", title: "Final Fantasy VIII" });

    expect(findDuplicates(candidate, [entry])).toEqual([]);
  });

  it("falls through to title instead of adoptable when two unlinked game entries exist", () => {
    const candidate = makeCandidate({ kind: "game", title: "Hades", gameId: "hades" });
    const first = makeEntry({ id: "g-1", kind: "game", title: "Hades", gameId: null });
    const second = makeEntry({ id: "g-2", kind: "game", title: "Hades", gameId: null });

    expect(findDuplicates(candidate, [first, second])).toEqual([
      { id: "g-1", title: "Hades", kind: "game", reason: "title" },
      { id: "g-2", title: "Hades", kind: "game", reason: "title" },
    ]);
  });

  it("falls through to title instead of adoptable when a game-id match already exists", () => {
    const candidate = makeCandidate({ kind: "game", title: "Hades", gameId: "hades" });
    const linked = makeEntry({
      id: "g-linked",
      kind: "game",
      title: "Hades (PC)",
      gameId: "hades",
    });
    const unlinked = makeEntry({ id: "g-unlinked", kind: "game", title: "Hades", gameId: null });

    expect(findDuplicates(candidate, [linked, unlinked])).toEqual([
      { id: "g-linked", title: "Hades (PC)", kind: "game", reason: "game-id" },
      { id: "g-unlinked", title: "Hades", kind: "game", reason: "title" },
    ]);
  });

  it("sorts results by rule order then title", () => {
    const candidate = makeCandidate({
      kind: "game",
      title: "Control",
      ext: { source: "igdb", id: "999" },
      gameId: "control",
      altTitles: ["Control Alt"],
    });
    const entries: ExistingEntry[] = [
      makeEntry({ id: "adopt", kind: "game", title: "Control", gameId: null }),
      makeEntry({ id: "alt", kind: "game", title: "Control Alt", gameId: "other-2" }),
      makeEntry({
        id: "ext-b",
        kind: "game",
        title: "Z Control",
        extSource: "igdb",
        extId: "999",
      }),
      makeEntry({
        id: "ext-a",
        kind: "game",
        title: "A Control",
        extSource: "igdb",
        extId: "999",
      }),
    ];

    expect(findDuplicates(candidate, entries).map((match) => match.id)).toEqual([
      "ext-a",
      "ext-b",
      "alt",
      "adopt",
    ]);
  });
});
