/** Cast shown in a title card. */
export const CAST_MAX = 8;

/** Posters stacked on a franchise card. */
export const COLLAGE_MAX = 4;

/** TMDB lookups in flight at once while building a page. */
export const POSTER_CONCURRENCY = 8;

/** IGDB `where id = (...)` batch size; the API caps a page at 500. */
export const IGDB_BATCH = 100;

/** Posters and details change rarely; one instance keeps them this long. */
export const TITLE_CACHE_TTL_MS = 6 * 60 * 60 * 1000;

/** The public title route is also cacheable at the CDN for a day. */
export const TITLE_CACHE_CONTROL = "public, s-maxage=86400, stale-while-revalidate=604800";
