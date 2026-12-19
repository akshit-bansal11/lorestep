import type { Game } from "@/types/library";
import type { AssetUrl } from "@/types/library/art";

const DIGITS_ONLY = /^\d+$/;
const STEAM_ART = "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps";

/**
 * Cover images to try in order: the user's own cover, the store's own cover, then Steam's
 * portrait capsule, then Steam's wide header. An empty list means the tile shows its designed
 * text cover.
 */
export function coverSources(game: Game, toUrl: AssetUrl): string[] {
  const sources: string[] = [];
  if (game.customCoverPath) sources.push(toUrl(game.customCoverPath, game.customCoverRev));
  if (game.coverUrl) sources.push(game.coverUrl);
  if (game.platform === "steam" && DIGITS_ONLY.test(game.platformId)) {
    const base = `${STEAM_ART}/${game.platformId}`;
    sources.push(`${base}/library_600x900.jpg`, `${base}/header.jpg`);
  }
  return [...new Set(sources)];
}
