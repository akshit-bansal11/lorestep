// Import-free: scripts/match-order-ids.mjs loads this file through Node's type stripping.

export const igdbImageUrl = (url: string | undefined, size: string) =>
  url ? `${url.startsWith("//") ? "https:" : ""}${url}`.replace("t_thumb", size) : null;

/** IGDB covers arrive as protocol-relative thumbnails. */
export const coverUrl = (url?: string) => igdbImageUrl(url, "t_cover_big");
