import type { Platform } from "@/types/library";

/** Every store, in sidebar order. */
export const PLATFORMS: readonly Platform[] = [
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
];

/** Stores the sidebar always lists; the rest appear once they have games. */
export const CORE_PLATFORMS: readonly Platform[] = ["steam", "epic", "gog"];
