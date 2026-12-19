import type { AccountValueTotal, PriceEntry } from "@/types/info";

/**
 * The sum of current prices, in the currency most priced games share (prices in other currencies
 * are left out rather than converted). `null` when no game has a current price.
 */
export function accountValue(entries: readonly PriceEntry[]): AccountValueTotal | null {
  const totals = new Map<string, AccountValueTotal>();
  for (const { price } of entries) {
    if (price === null || price.current === null) continue;
    const sum = totals.get(price.currency) ?? { currency: price.currency, total: 0, priced: 0 };
    totals.set(price.currency, {
      currency: price.currency,
      total: sum.total + price.current,
      priced: sum.priced + 1,
    });
  }
  let best: AccountValueTotal | null = null;
  for (const sum of totals.values()) {
    if (best === null || sum.priced > best.priced) best = sum;
  }
  return best;
}
