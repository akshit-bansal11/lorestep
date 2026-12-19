import type { GamePlatform } from "@/types/sync/store-game";

/** The `entries.storefront` id (constants/canon/storefronts.ts) for each game platform. */
export const GAME_STOREFRONT: Readonly<Record<GamePlatform, string>> = {
  steam: "steam",
  epic: "epic",
  gog: "gog",
  ubisoft: "ubisoft",
  ea: "ea",
  battlenet: "battlenet",
  xbox: "microsoft",
  amazon: "amazon",
  itch: "itch",
  custom: "other",
};

/** `installed: true` on a mark: the game sits on the user's PC. */
export const GAME_INSTALLED_DEVICE = "pc";

/** A push that keeps hitting a unique-key race gives up after this many tries. */
export const GAME_PUSH_ATTEMPTS = 3;
