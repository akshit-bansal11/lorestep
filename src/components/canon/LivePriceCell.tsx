"use client";

import { useSyncExternalStore } from "react";
import PriceCell from "@/components/canon/PriceCell";
import type { Game } from "@/types/canon/canon";
import {
  getPricesSnapshot,
  getServerPricesSnapshot,
  subscribePrices,
} from "@/utils/canon/prices-store";

/** `PriceCell` fed from the price store, so the timeline around it stays on the server. */
export default function LivePriceCell({ game }: { game: Game }) {
  const prices = useSyncExternalStore(subscribePrices, getPricesSnapshot, getServerPricesSnapshot);
  return <PriceCell game={game} quote={prices[game.id]} />;
}
