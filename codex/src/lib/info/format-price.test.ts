import { describe, expect, it } from "vitest";
import { formatPrice } from "./format-price";

describe("formatPrice", () => {
  it("formats a known currency for the locale", () => {
    expect(formatPrice(4.99, "USD", "en-US")).toBe("$4.99");
    expect(formatPrice(1234.5, "EUR", "en-US")).toBe("€1,234.50");
  });

  it("falls back to the amount and code for an unknown currency", () => {
    expect(formatPrice(4.5, "XX", "en-US")).toBe("4.50 XX");
  });
});
