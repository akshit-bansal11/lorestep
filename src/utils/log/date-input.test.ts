import { describe, expect, it } from "vitest";

import { dateInputToIso, isoToDateInput } from "@/utils/log/date-input";

describe("dateInputToIso", () => {
  it("converts a real date to a UTC ISO instant ending in Z", () => {
    const iso = dateInputToIso("2026-12-18");
    expect(iso).not.toBeNull();
    expect(iso?.endsWith("Z")).toBe(true);
    expect(isoToDateInput(iso)).toBe("2026-12-18");
  });

  it("returns null for empty, impossible, or malformed dates", () => {
    expect(dateInputToIso("")).toBeNull();
    expect(dateInputToIso("2026-02-30")).toBeNull();
    expect(dateInputToIso("26-1-1")).toBeNull();
  });
});

describe("isoToDateInput", () => {
  it("returns empty string for null and invalid instants", () => {
    expect(isoToDateInput(null)).toBe("");
    expect(isoToDateInput("nope")).toBe("");
  });
});
