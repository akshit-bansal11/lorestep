import type { Game } from "@/types/library";

const DIGITS_ONLY = /^\d+$/;
const STEAM_ART = "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps";

/**
 * Cover images to try in order: the store's own cover, then Steam's portrait capsule, then
 * Steam's wide header. An empty list means the tile shows its designed text cover.
 */
export function coverSources(game: Game): string[] {
  const sources = game.coverUrl ? [game.coverUrl] : [];
  if (game.platform === "steam" && DIGITS_ONLY.test(game.platformId)) {
    const base = `${STEAM_ART}/${game.platformId}`;
    sources.push(`${base}/library_600x900.jpg`, `${base}/header.jpg`);
  }
  return [...new Set(sources)];
}
