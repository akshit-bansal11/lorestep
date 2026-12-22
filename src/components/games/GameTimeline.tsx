"use client";

import { useMemo } from "react";
import PriceCell from "@/components/canon/PriceCell";
import GameEditions from "@/components/games/GameEditions";
import Timeline from "@/components/timeline/Timeline";
import { usePrices } from "@/hooks/canon/use-prices";
import { PRICES_MAX_GAMES } from "@/schemas/canon/prices";
import type { Franchise, Game } from "@/types/canon/canon";
import type { RowSynopses, TitleRowCard } from "@/types/titles/title";
import { toGameBlocks } from "@/utils/canon/to-game-blocks";

interface GameTimelineProps {
  franchise: Franchise;
  cards?: Readonly<Record<string, TitleRowCard>>;
}

function byOrder(left: Game, right: Game): number {
  return left.order - right.order;
}

export default function GameTimeline({ franchise, cards, synopses }: GameTimelineProps) {
  const blocks = useMemo(() => toGameBlocks(franchise, synopses), [franchise, synopses]);
  const autoGames = useMemo(
    () => [...franchise.games].sort(byOrder).slice(0, PRICES_MAX_GAMES),
    [franchise],
  );
  const byId = useMemo(() => new Map(franchise.games.map((game) => [game.id, game])), [franchise]);
  const { prices, status } = usePrices(autoGames);

  return (
    <div className="flex flex-col gap-4">
      {status === "error" ? (
        <p className="text-[12px] text-faint" role="status">
          Live prices are unavailable; showing the last known price.
        </p>
      ) : null}
      <Timeline
        blocks={blocks}
        cards={cards}
        renderDetail={(row) => {
          const game = byId.get(row.sourceId ?? row.id);
          if (game === undefined) return null;
          return (
            <>
              <PriceCell game={game} quote={prices[game.id]} />
              <GameEditions editions={game.editions} />
            </>
          );
        }}
      />
    </div>
  );
}
