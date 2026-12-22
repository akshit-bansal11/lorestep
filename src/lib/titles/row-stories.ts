import { SCREEN_CHIPS } from "@/constants/canon/screen-views";
import orderStories from "@/data/order-stories.json";
import type { ScreenFranchise } from "@/types/canon/screen";
import type { RowStories } from "@/types/titles/title";
import { rowKey, rowStory } from "@/utils/canon/row-story";
import { buildScreenView } from "@/utils/canon/screen-view";
import { toScreenBlocks } from "@/utils/canon/to-screen-blocks";

// Server pages only: the whole file stays out of the browser, which gets its own rows' strings.
const stored: RowStories = orderStories;

/** The line for every row the page can show, in every chip and grouping, keyed by `rowKey`. */
export function screenStories(franchise: ScreenFranchise): Record<string, string> {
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
    if (row.kind !== "title") continue;
    const parts = [row.id, ...(row.anchors ?? [])].flatMap((id) => entries.get(id) ?? []);
    const text = rowStory(stored, franchise.id, parts, franchise.entries);
    if (text !== "") texts[rowKey(row.id, row.anchors)] = text;
  }
  return texts;
}
