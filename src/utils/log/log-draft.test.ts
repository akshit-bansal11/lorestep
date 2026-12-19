import { describe, expect, it } from "vitest";

import type { TimelineLogTarget } from "@/types/canon/timeline";
import type { LogDraft } from "@/types/log/log-draft";
import type { SearchResult } from "@/types/metadata/metadata";
import { createInputFromLogDraft, emptyLogDraft, validateLogDraft } from "@/utils/log/log-draft";

const movieTarget: TimelineLogTarget = {
  title: "Dune",
  year: 2021,
  kind: "movie",
  kindChoices: ["movie"],
  gameId: null,
};

const gameTarget: TimelineLogTarget = {
  title: "The Witcher 3: Wild Hunt",
  year: 2015,
  kind: "game",
  kindChoices: ["game"],
  gameId: "witcher-3",
};

const pinnedMovie: SearchResult = {
  id: "438631",
  title: "Dune: Part One",
  image: "https://image.tmdb.org/t/p/w500/dune.jpg",
  year: "2021",
  type: "movie",
  overview: "",
  rating: null,
};

describe("emptyLogDraft", () => {
  it("prefills title and kind when known, blanking kind when null", () => {
    const known = emptyLogDraft(movieTarget);
    expect(known.title).toBe("Dune");
    expect(known.kind).toBe("movie");

    const unknown = emptyLogDraft({
      title: "What If...?",
      year: 2021,
      kind: null,
      kindChoices: ["movie", "series", "anime"],
      gameId: null,
    });
    expect(unknown.title).toBe("What If...?");
    expect(unknown.kind).toBe("");
  });
});

describe("validateLogDraft", () => {
  it("accepts a valid draft with empty optional fields", () => {
    expect(validateLogDraft(emptyLogDraft(movieTarget))).toEqual({});
  });

  it("rejects an empty or whitespace-only title", () => {
    const errors = validateLogDraft({ ...emptyLogDraft(movieTarget), title: "   " });
    expect(errors.title).toBeDefined();
  });

  it("rejects an empty or unknown kind", () => {
    const emptyKind = validateLogDraft({ ...emptyLogDraft(movieTarget), kind: "" });
    expect(emptyKind.kind).toBeDefined();

    const bogusDraft: LogDraft = JSON.parse(
      JSON.stringify({ ...emptyLogDraft(movieTarget), kind: "book" }),
    );
    const unknownKind = validateLogDraft(bogusDraft);
    expect(unknownKind.kind).toBeDefined();
  });

  it("validates rating only when present", () => {
    expect(validateLogDraft({ ...emptyLogDraft(movieTarget), rating: "" })).toEqual({});
    const high = validateLogDraft({ ...emptyLogDraft(movieTarget), rating: "11" });
    expect(high.rating).toBeDefined();
  });

  it("validates progress counters tracked by the chosen kind", () => {
    const draft = { ...emptyLogDraft(gameTarget), playMinutes: "-1" };
    const errors = validateLogDraft(draft);
    expect(errors.playMinutes).toBeDefined();
  });

  it("rejects invalid dates and completed before started", () => {
    const badDate = validateLogDraft({ ...emptyLogDraft(movieTarget), started: "2026-02-30" });
    expect(badDate.started).toBeDefined();

    const reversed = validateLogDraft({
      ...emptyLogDraft(movieTarget),
      started: "2026-12-18",
      completed: "2026-12-17",
    });
    expect(reversed.completed).toBeDefined();
  });
});

describe("createInputFromLogDraft", () => {
  it("omits empty fields", () => {
    const input = createInputFromLogDraft(emptyLogDraft(movieTarget), null, null);
    expect(input).toEqual({ kind: "movie", title: "Dune" });
    expect("status" in input).toBe(false);
    expect("rating" in input).toBe(false);
    expect("progress" in input).toBe(false);
    expect("startedAt" in input).toBe(false);
    expect("completedAt" in input).toBe(false);
    expect("gameId" in input).toBe(false);
  });

  it("includes ISO dates and progress counters", () => {
    const draft = {
      ...emptyLogDraft(gameTarget),
      status: "completed",
      rating: "9",
      playMinutes: "120",
      started: "2026-12-01",
      completed: "2026-12-18",
    };
    const input = createInputFromLogDraft(draft, null, gameTarget.gameId);
    expect(input.status).toBe("completed");
    expect(input.rating).toBe(9);
    expect(input.progress).toEqual({ playMinutes: 120 });
    expect(input.startedAt?.endsWith("Z")).toBe(true);
    expect(input.completedAt?.endsWith("Z")).toBe(true);
    expect(input.gameId).toBe("witcher-3");
  });

  it("sets gameId for a game and drops it for a movie", () => {
    const movieInput = createInputFromLogDraft(emptyLogDraft(movieTarget), null, "witcher-3");
    expect("gameId" in movieInput).toBe(false);

    const gameInput = createInputFromLogDraft(emptyLogDraft(gameTarget), null, "witcher-3");
    expect(gameInput.gameId).toBe("witcher-3");
  });

  it("prefers the pinned result ext and imageUrl while keeping the user title", () => {
    const draft = { ...emptyLogDraft(movieTarget), title: "Dune (2021)" };
    const input = createInputFromLogDraft(draft, pinnedMovie, null);
    expect(input.title).toBe("Dune (2021)");
    expect(input.ext).toEqual({ source: "tmdb", id: "438631" });
    expect(input.imageUrl).toBe("https://image.tmdb.org/t/p/w500/dune.jpg");
  });
});
