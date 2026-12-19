import { GAME_PLATFORM_ID_PATTERN, GAME_PLATFORMS } from "@/constants/sync/game-platforms";
import { SYNC_LIMITS } from "@/constants/sync/sync";
import type { StoreKey } from "@/types/sync/store-game";

export function storeKey(key: StoreKey): string {
  return `${key.platform}:${key.platformId}`;
}

export function parseStoreKey(raw: string): StoreKey | null {
  const sep = raw.indexOf(":");
  if (sep <= 0) return null;

  const platformRaw = raw.slice(0, sep);
  const platformId = raw.slice(sep + 1);
  if (
    platformId.length === 0 ||
    platformId.length > SYNC_LIMITS.platformId ||
    !GAME_PLATFORM_ID_PATTERN.test(platformId)
  ) {
    return null;
  }

  const platform = GAME_PLATFORMS.find((candidate) => candidate === platformRaw);
  if (!platform) return null;

  return { platform, platformId };
}
