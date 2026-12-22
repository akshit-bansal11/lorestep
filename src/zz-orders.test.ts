import { it } from "vitest";
import { SCREEN_CHIPS } from "@/constants/canon/screen-views";
import data from "@/data/screen.json";
import { screenStories } from "@/lib/titles/row-stories";
import type { ScreenFranchise } from "@/types/canon/screen";
import type { TimelineBlock } from "@/types/canon/timeline";
import { buildScreenView } from "@/utils/canon/screen-view";
import { toScreenBlocks } from "@/utils/canon/to-screen-blocks";

const WANTED = [
  "star-wars",
  "lord-of-the-rings",
  "john-wick",
  "dune",
  "monsterverse",
  "marvel",
  "dc",
];

function print(view: string, blocks: TimelineBlock[]) {
  const lines = [`ORD|## ${view}`];
  let position = 0;
  for (const block of blocks) {
    if (block.restart) position = 0;
    for (const row of block.rows) {
      if (row.kind !== "title") continue;
      position += 1;
      const bit = (field: string) => row.bits.find(([name]) => name === field)?.[1] ?? "-";
      const section = `${block.title ?? "-"}${block.collapsed ? " (closed)" : ""}`;
      lines.push(
        `ORD|${position} | ${row.title} | ${bit("year")} | ${bit("chronologicalYear")} | ${section} | ${row.id} | ${row.note}`,
      );
    }
  }
  process.stdout.write(`${lines.join("\n")}\n`);
}

it("prints the orders for review", () => {
  const franchises: ScreenFranchise[] = JSON.parse(JSON.stringify(data));
  for (const id of WANTED) {
    const franchise = franchises.find((item) => item.id === id);
    if (franchise === undefined) continue;
    const chips = SCREEN_CHIPS[id];
    if (chips === undefined)
      print(id, toScreenBlocks(franchise, { stories: screenStories(franchise) }));
    for (const chip of chips ?? []) {
      const grouped = chip.grouping?.defaultOn === true;
      print(
        `${id}: ${chip.label}`,
        buildScreenView(franchise, chip, grouped, screenStories(franchise)),
      );
      if (chip.grouping?.kind === "phase") {
        print(
          `${id}: ${chip.label}, grouped by phase`,
          buildScreenView(franchise, chip, true, screenStories(franchise)),
        );
      }
    }
  }
});
