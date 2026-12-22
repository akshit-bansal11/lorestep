import type { Franchise } from "@/types/canon/canon";
import type { ScreenFranchise } from "@/types/canon/screen";
import type { ReelPill } from "@/types/home/franchise-reel-props";


export const REEL_GAME_COUNT = 24;

function byCountThenName(a: Franchise, b: Franchise): number {
  if (a.games.length !== b.games.length) return b.games.length - a.games.length;
  if (a.name === b.name) return 0;
  return a.name < b.name ? -1 : 1;
}

/**
 * Pills for the home reel: the 24 game franchises with the most games (ties by name) followed
 * by every screen franchise in its own order. A repeated name is dropped.
 */
export function reelNames(
  franchises: readonly Franchise[],
  screen: readonly ScreenFranchise[],
): ReelPill[] {

  const games = [...franchises]
    .sort(byCountThenName)
    .slice(0, REEL_GAME_COUNT)
    .map((franchise) => ({ name: franchise.name, href: `/games/${franchise.id}` }));
  const titles = [...screen]
    .sort((a, b) => a.order - b.order)
    .map((franchise) => ({ name: franchise.title, href: `/screen/${franchise.id}` }));
  const byName = new Map<string, ReelPill>();
  for (const pill of [...games, ...titles]) {
    if (!byName.has(pill.name)) byName.set(pill.name, pill);
  }
  return [...byName.values()];

}
