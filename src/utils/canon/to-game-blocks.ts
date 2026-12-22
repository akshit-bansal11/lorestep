import { EXTRA_ARCS } from "@/constants/canon/extra-arcs";
import { TIER_LABEL } from "@/constants/canon/tiers";
import type { Entry, Franchise, Game } from "@/types/canon/canon";
import type { TimelineBit, TimelineBlock, TimelineRow } from "@/types/canon/timeline";
import type { RowSynopses } from "@/types/titles/title";
import { groupArcs } from "@/utils/canon/group-arcs";

function buildGameBits(game: Game): TimelineBit[] {
  const bits: TimelineBit[] = [
    ["year", String(game.year)],
    ["platform", game.platform],
  ];
  if (game.version !== "") bits.push(["version", `Best: ${game.version}`]);
  if (game.hours !== null) bits.push(["hours", `${game.hours}h`]);
  if (game.tier !== "core") bits.push(["tier", TIER_LABEL[game.tier]]);
  if (game.starter) bits.push(["starter", "Start here"]);
  return bits;
}

function toGameRow(game: Game, synopses: RowSynopses): TimelineRow {
  return {
    id: game.id,
    kind: "title",
    title: game.title,
    bits: buildGameBits(game),
    synopsis: synopses[game.id] ?? "",
    log: {
      title: game.title,
      year: game.year,
      kind: "game",
      kindChoices: ["game"],
      gameId: game.id,
    },
  };
}

/** A second listing in another storyline. Its own id stays unique; the game is still one game. */
function extraRow(game: Game, arcId: string | undefined, synopses: RowSynopses): TimelineRow[] {
  if (arcId === undefined || EXTRA_ARCS[game.id]?.includes(arcId) !== true) return [];
  return [{ ...toGameRow(game, synopses), id: `${game.id}--${arcId}`, sourceId: game.id }];
}

/** Converts a game franchise into generic timeline blocks grouped by storyline. */
export function toGameBlocks(franchise: Franchise, synopses: RowSynopses = {}): TimelineBlock[] {
  const ordered = [...franchise.games].sort((left, right) => left.order - right.order);
  const entries: Entry[] = ordered.map((game) => ({ game, franchise }));
  const sections = groupArcs(entries, franchise);

  return sections.map((section) => ({
    id: section.arc?.id ?? "other",
    title: section.arc?.name ?? null,
    blurb: section.arc?.blurb ?? "",
    collapsed: false,
    restart: true,
    rows: [
      ...section.entries.map(({ game }) => toGameRow(game, synopses)),
      ...ordered.flatMap((game) => extraRow(game, section.arc?.id, synopses)),
    ],
  }));
}
