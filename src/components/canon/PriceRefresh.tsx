"use client";

import { usePrices } from "@/hooks/canon/use-prices";
import type { Game } from "@/types/canon/canon";

/** Asks for the listed games' prices into the store; renders only the note for when that fails. */
export default function PriceRefresh({ games }: { games: readonly Pick<Game, "id" | "query">[] }) {
  const { status } = usePrices(games);
  return status === "error" ? (
    <p className="text-[12px] text-faint" role="status">
      Live prices are unavailable; showing the last known price.
    </p>
  ) : null;
}
