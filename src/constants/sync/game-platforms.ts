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

/** Mirrors `entry_links_platform_id_check` for game platforms (allows `:` for Epic IDs). */
export const GAME_PLATFORM_ID_PATTERN = /^[A-Za-z0-9_:-]+$/;
