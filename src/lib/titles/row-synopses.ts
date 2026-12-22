import { SCREEN_CHIPS } from "@/constants/canon/screen-views";
import orderSynopses from "@/data/order-synopses.json";
import type { Game } from "@/types/canon/canon";
import type { ScreenFranchise } from "@/types/canon/screen";
import type { RowSynopses } from "@/types/titles/title";
import { buildScreenView } from "@/utils/canon/screen-view";
import { toScreenBlocks } from "@/utils/canon/to-screen-blocks";
import { gameRef, screenRef } from "@/utils/titles/order-refs";
import { refKey } from "@/utils/titles/ref-query";
import { pickSynopsis, rowKey, synopsisKeys } from "@/utils/titles/synopsis";

// Server pages only: the whole file stays out of the browser, which gets its own rows' strings.
const stored: RowSynopses = orderSynopses;

/** Text for every row the page can show, in every chip and grouping, keyed by `rowKey`. */
export function screenSynopses(franchise: ScreenFranchise): Record<string, string> {
  const chips = SCREEN_CHIPS[franchise.id];
  const blocks =
    chips === undefined
      ? toScreenBlocks(franchise)
      : chips.flatMap((chip) =>
          [false, true].flatMap((grouped) => buildScreenView(franchise, chip, grouped)),
        );
  const entries = new Map(franchise.entries.map((entry) => [entry.id, entry]));
  const texts: Record<string, string> = {};
  for (const row of blocks.flatMap((block) => block.rows)) {
    const ref = screenRef(franchise.id, row.id);
    if (row.kind !== "title" || ref === null) continue;
    const parts = [row.id, ...(row.anchors ?? [])].flatMap((id) => entries.get(id) ?? []);
    const text = pickSynopsis(stored, synopsisKeys(refKey(ref), parts));
    if (text !== "") texts[rowKey(row.id, row.anchors)] = text;
  }
  return texts;
}

/** Text per game id. */
export function gameSynopses(games: readonly Game[]): Record<string, string> {
  return Object.fromEntries(
    games.flatMap((game) => {
      const ref = gameRef(game);
      const text = ref === null ? "" : pickSynopsis(stored, [refKey(ref)]);
      return text === "" ? [] : [[game.id, text]];
    }),
  );
}
