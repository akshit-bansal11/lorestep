import { describe, expect, it } from "vitest";
import { isViewId } from "./is-view-id";

describe("isViewId", () => {
  const accepted = [
    "all",
    "installed",
    "hidden",
    "steam",
    "epic",
    "gog",
    "ubisoft",
    "ea",
    "battlenet",
    "xbox",
    "amazon",
    "itch",
    "custom",
  ];
  it.each(accepted)("accepts %s", (value) => {
    expect(isViewId(value)).toBe(true);
  });

  it.each(["", "All", "uplay", "installed "])("rejects %j", (value) => {
    expect(isViewId(value)).toBe(false);
  });
});
