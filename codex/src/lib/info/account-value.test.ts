import { describe, expect, it } from "vitest";
import type { GamePrice, PriceEntry } from "@/types/info";
import { accountValue } from "./account-value";

function entry(id: number, currency: string, current: number | null): PriceEntry {
  const price: GamePrice = {
    currency,
    current,
    regular: null,
    historicLow: null,
    releasePrice: null,
    url: null,
    updatedAt: null,
  };
  return { id, price };
}

describe("accountValue", () => {
  it("sums current prices and counts the priced games", () => {
    expect(
      accountValue([entry(1, "USD", 10), entry(2, "USD", 5.5), { id: 3, price: null }]),
    ).toEqual({ currency: "USD", total: 15.5, priced: 2 });
  });

  it("skips games with no current price", () => {
    expect(accountValue([entry(1, "USD", null), entry(2, "USD", 3)])).toEqual({
      currency: "USD",
      total: 3,
      priced: 1,
    });
  });

  it("uses the currency most games share", () => {
    expect(accountValue([entry(1, "EUR", 50), entry(2, "USD", 1), entry(3, "USD", 2)])).toEqual({
      currency: "USD",
      total: 3,
      priced: 2,
    });
  });

  it("is null with nothing priced", () => {
    expect(accountValue([])).toBeNull();
    expect(accountValue([{ id: 1, price: null }])).toBeNull();
  });
});
