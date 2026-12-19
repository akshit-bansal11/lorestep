/** Game storefront and library platform identifiers; mirrors `entry_links_platform_check`. */
export const GAME_PLATFORMS = [
  "steam",
  "epic",
  "gog",
  "ubisoft",
  "ea",
  "battlenet",
  "xbox",
  "amazon",
  "itch",
  "custom",
] as const;

/** Mirrors `entry_links_platform_id_check` for game platforms (`:` Epic, `.` Amazon, `.` and `!` Xbox). */
export const GAME_PLATFORM_ID_PATTERN = /^[A-Za-z0-9._:!-]+$/;

/**
 * IGDB v4 `external_game_source` IDs for game storefronts.
 * Only documented IDs are listed; other platforms are skipped rather than guessed.
 */
export const IGDB_EXTERNAL_GAME_SOURCES: Readonly<
  Partial<Record<(typeof GAME_PLATFORMS)[number], number>>
> = {
  steam: 1,
  gog: 5,
  epic: 26,
};
