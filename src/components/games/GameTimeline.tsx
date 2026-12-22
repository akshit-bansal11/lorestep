import LivePriceCell from "@/components/canon/LivePriceCell";
import PriceRefresh from "@/components/canon/PriceRefresh";
import GameEditions from "@/components/games/GameEditions";
import Timeline from "@/components/timeline/Timeline";
import { PRICES_MAX_GAMES } from "@/schemas/canon/prices";
import type { Franchise, Game } from "@/types/canon/canon";
import type { TitleRowCard } from "@/types/titles/title";
import { toGameBlocks } from "@/utils/canon/to-game-blocks";

interface GameTimelineProps {
  franchise: Franchise;
  cards?: Readonly<Record<string, TitleRowCard>>;
}

function byOrder(left: Game, right: Game): number {
  return left.order - right.order;
}

export default function GameTimeline({ franchise, cards }: GameTimelineProps) {
  const autoGames = [...franchise.games]
    .sort(byOrder)
    .slice(0, PRICES_MAX_GAMES)
    .map(({ id, query }) => ({ id, query }));
  const byId = new Map(franchise.games.map((game) => [game.id, game]));

  return (
    <div className="flex flex-col gap-4">
      <PriceRefresh games={autoGames} />
      <Timeline
        blocks={toGameBlocks(franchise)}
        cards={cards}
        renderDetail={(row) => {
          const game = byId.get(row.sourceId ?? row.id);
          if (game === undefined) return null;
          return (
            <>
              <LivePriceCell game={game} />
              <GameEditions editions={game.editions} />
            </>
          );
        }}
      />
    </div>
  );
}
