import type { Game } from "@/types/library";

const DIGITS_ONLY = /^\d+$/;

export function coverUrl(game: Game): string | null {
  if (game.platform !== "steam") return null;
  if (!DIGITS_ONLY.test(game.platformId)) return null;
  return `https://steamcdn-a.akamaihd.net/steam/apps/${game.platformId}/library_600x900.jpg`;
}
