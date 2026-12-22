import { POSTER_SLOTS } from "@/constants/titles/titles";

const TMDB = /^(https:\/\/image\.tmdb\.org\/t\/p\/)[^/]+(\/.+)$/;
const IGDB = /^(https:\/\/images\.igdb\.com\/igdb\/image\/upload\/)t_[^/]+(\/.+)$/;

/** The provider's own small rendition of a poster, or null for a host that has none. */
export function posterRendition(src: string, slot: keyof typeof POSTER_SLOTS): string | null {
  const { tmdb, igdb } = POSTER_SLOTS[slot];
  if (TMDB.test(src)) return src.replace(TMDB, `$1${tmdb}$2`);
  if (IGDB.test(src)) return src.replace(IGDB, `$1${igdb}$2`);
  return null;
}
