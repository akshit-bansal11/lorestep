import { describe, expect, it } from "vitest";

import { codexCountry } from "@/utils/sync/codex-country";

const headers = (country?: string) =>
  new Headers(country === undefined ? {} : { "x-vercel-ip-country": country });

describe("codexCountry", () => {
  it("uses a two-capital country and falls back to US", () => {
    expect(codexCountry(headers("IN"))).toBe("IN");
    expect(codexCountry(headers())).toBe("US");
    for (const bad of ["in", "IND", "1N", ""]) expect(codexCountry(headers(bad))).toBe("US");
  });
});
