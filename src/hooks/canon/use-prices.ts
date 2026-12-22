"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { fetchPrices } from "@/lib/api/prices-client";
import type { Game } from "@/types/canon/canon";
import type { PriceMap, PriceStatus } from "@/types/canon/price";
import { shouldAutoRefresh } from "@/utils/canon/price-freshness";
import {
  getFetchedAt,
  getPricesSnapshot,
  getServerPricesSnapshot,
  mergePrices,
  subscribePrices,
} from "@/utils/canon/prices-store";

/** All a price lookup reads off a game. */
type PricedGame = Pick<Game, "id" | "query">;

function getServerFetchedAt(): number | null {
  return null;
}

/** Rejects with the server's own sentence, else a plain one. */
async function loadPrices(games: readonly PricedGame[]): Promise<PriceMap> {
  const result = await fetchPrices(games);
  if (result.ok) return result.data;
  const { status, message } = result.failure;
  if (message !== "") throw new Error(message);
  throw new Error(status === 0 ? "Price lookup failed." : `Request failed (${status})`);
}

export interface UsePrices {
  prices: PriceMap;
  fetchedAt: number | null;
  status: PriceStatus;
  message: string;
  refresh: (games: readonly PricedGame[]) => void;
}

export function usePrices(autoGames: readonly PricedGame[]): UsePrices {
  const prices = useSyncExternalStore(subscribePrices, getPricesSnapshot, getServerPricesSnapshot);
  const fetchedAt = useSyncExternalStore(subscribePrices, getFetchedAt, getServerFetchedAt);
  const [status, setStatus] = useState<PriceStatus>("idle");
  const [message, setMessage] = useState("");
  const requested = useRef(new Set<string>());

  const settle = useCallback((next: PriceMap) => {
    mergePrices(next);
    setStatus("ready");
    setMessage(`${Object.keys(next).length} priced`);
  }, []);

  const fail = useCallback((error: unknown) => {
    setStatus("error");
    setMessage(error instanceof Error ? error.message : "Price lookup failed.");
  }, []);

  const refresh = useCallback(
    (games: readonly PricedGame[]) => {
      if (games.length === 0) return;
      setStatus("loading");
      setMessage("");
      loadPrices(games).then(settle).catch(fail);
    },
    [settle, fail],
  );

  // Prices are fetched for the rows actually on screen, every time that set
  // changes. Firing once per page load instead meant opening a franchise never
  // requested anything for it — and the one shot it did fire went on whichever
  // sixty games happened to be first in the full list.
  useEffect(() => {
    if (autoGames.length === 0) return;

    // A stale cache re-prices everything in view; a fresh one only fills gaps.
    // Either way `requested` keeps one page load from asking twice for a game,
    // including the ones ITAD has no listing for.
    const stale = shouldAutoRefresh(getFetchedAt(), Date.now());
    const cached = getPricesSnapshot();
    const wanted = autoGames.filter(
      (game) => !requested.current.has(game.id) && (stale || cached[game.id] === undefined),
    );
    if (wanted.length === 0) return;

    const ids = wanted.map((game) => game.id);
    for (const id of ids) requested.current.add(id);

    // Kick the request off first so every state update lands in a promise
    // continuation — react-hooks/set-state-in-effect forbids synchronous ones.
    const pending = loadPrices(wanted);
    Promise.resolve()
      .then(() => {
        setStatus("loading");
        setMessage("");
        return pending;
      })
      .then(settle)
      .catch((error: unknown) => {
        // A rate limit is not an answer about these games. Forget that they were
        // asked for, so opening the franchise again retries instead of showing
        // an empty column for the rest of the session.
        for (const id of ids) requested.current.delete(id);
        fail(error);
      });
  }, [autoGames, settle, fail]);

  return { prices, fetchedAt, status, message, refresh };
}
