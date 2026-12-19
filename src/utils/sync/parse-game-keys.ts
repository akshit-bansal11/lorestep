import { SYNC_LIMITS } from "@/constants/sync/sync";
import { HttpError } from "@/lib/http/http-error";
import type { StoreKey } from "@/types/sync/store-game";
import { parseStoreKey } from "@/utils/sync/store-key";

/**
 * The `games` query value (`steam:620,gog:1207658924`) as store keys. Zero or more than 50 raw keys
 * is a 400; a key that does not parse is dropped, exactly like an unknown one, never an error.
 */
export function parseGameKeys(raw: string | null): StoreKey[] {
  const parts = raw === null || raw === "" ? [] : raw.split(",");
  if (parts.length === 0 || parts.length > SYNC_LIMITS.gameKeysMax) {
    throw new HttpError(
      400,
      "invalid_query",
      `Send 1 to ${SYNC_LIMITS.gameKeysMax} store keys in games, like steam:620,gog:1207658924.`,
    );
  }
  return parts.flatMap((part) => {
    const key = parseStoreKey(part);
    return key === null ? [] : [key];
  });
}
