import { describe, expect, it } from "vitest";
import { gameRef, screenRef } from "@/utils/titles/order-refs";

describe("order refs", () => {
  it("has no screen ref for an unmatched entry", () => {
    expect(screenRef("mcu", "nope")).toBeNull();
  });

  it("falls back to the id enrichment stored on the game", () => {
    const sources = {
      itadId: null,
      igdbId: 42,
      igdbSlug: null,
      matchConfidence: "exact",
      fetchedAt: "2026-01-01",
    } as const;
    expect(gameRef({ id: "unmatched", sources })).toEqual({ source: "igdb", id: 42 });
    expect(gameRef({ id: "unmatched" })).toBeNull();
  });
});
