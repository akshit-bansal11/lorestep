import { coverSources } from "@/lib/library/cover-url";
import type { Game } from "@/types/library";
import type { AssetUrl, HeroSource } from "@/types/library/art";

/** The hero art first, then each cover blurred as a stand-in. */
export function heroSources(game: Game, toUrl: AssetUrl): HeroSource[] {
  const covers = coverSources(game, toUrl).map((url) => ({ url, blurred: true }));
  return game.heroUrl ? [{ url: game.heroUrl, blurred: false }, ...covers] : covers;
}
