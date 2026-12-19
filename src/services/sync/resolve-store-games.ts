import { IGDB_EXTERNAL_GAME_SOURCES } from "@/constants/sync/game-platforms";
import { safeFetchJson } from "@/lib/http/safe-fetch";
import { igdbText } from "@/lib/metadata/igdb";
import { getIgdbAccess, igdbHeaders } from "@/lib/providers/igdb-auth";
import type { StoreGame, StoreKey } from "@/types/sync/store-game";
import { storeKey } from "@/utils/sync/store-key";

const IGDB_EXTERNAL_GAMES_URL = "https://api.igdb.com/v4/external_games";
const IGDB_MAX_LIMIT = 500;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const pairKey = (sourceId: number, uid: string): string => `${sourceId}\0${uid}`;

/** Pure: build one Apicalypse query over `external_game_source`, or null if none apply. */
export function buildExternalGamesQuery(keys: readonly StoreKey[]): string | null {
  const bySource = new Map<number, Set<string>>();
  let total = 0;

  for (const key of keys) {
    if (key.platform === "custom") continue;
    const sourceId = IGDB_EXTERNAL_GAME_SOURCES[key.platform];
    if (sourceId === undefined) continue;

    const escaped = igdbText(key.platformId);
    if (escaped === "") continue;

    let ids = bySource.get(sourceId);
    if (ids === undefined) {
      ids = new Set<string>();
      bySource.set(sourceId, ids);
    }
    if (!ids.has(escaped)) {
      ids.add(escaped);
      total += 1;
    }
  }

  if (total === 0) return null;

  const clauses: string[] = [];
  for (const [sourceId, ids] of bySource) {
    const uidList = [...ids].map((id) => `"${id}"`).join(",");
    clauses.push(`(external_game_source = ${sourceId} & uid = (${uidList}))`);
  }

  const fields = "external_game_source,uid,game.id,game.name";
  const limit = Math.min(IGDB_MAX_LIMIT, total);
  return `where ${clauses.join(" | ")}; fields ${fields}; limit ${limit};`;
}

/** Pure: map IGDB `external_games` rows back to `{ igdbId, title }` keyed by `storeKey`. */
export function mapExternalGames(
  rows: readonly unknown[],
  keys: readonly StoreKey[],
): Map<string, StoreGame> {
  const keyByPair = new Map<string, string>();
  for (const key of keys) {
    if (key.platform === "custom") continue;
    const sourceId = IGDB_EXTERNAL_GAME_SOURCES[key.platform];
    if (sourceId === undefined) continue;

    const lookup = pairKey(sourceId, key.platformId);
    if (!keyByPair.has(lookup)) keyByPair.set(lookup, storeKey(key));
  }

  const resolved = new Map<string, StoreGame>();
  for (const row of rows) {
    if (!isRecord(row)) continue;
    const sourceId = row.external_game_source;
    const uid = row.uid;
    const game = row.game;
    if (typeof sourceId !== "number" || typeof uid !== "string" || !isRecord(game)) continue;

    const igdbId = game.id;
    const title = game.name;
    if (typeof igdbId !== "number" || !Number.isInteger(igdbId) || igdbId <= 0) continue;
    if (typeof title !== "string" || title.trim() === "") continue;

    const matchedKey = keyByPair.get(pairKey(sourceId, uid));
    if (matchedKey === undefined || resolved.has(matchedKey)) continue;
    resolved.set(matchedKey, { igdbId, title });
  }

  return resolved;
}

/**
 * Resolve storefront keys to IGDB `{ igdbId, title }` in one batched `external_games` query.
 * Missing config or provider failure logs a warning and returns an empty map; never throws.
 * `"custom"` and platforms without a confirmed IGDB source ID are never looked up.
 */
export async function resolveStoreGames(
  keys: readonly StoreKey[],
): Promise<ReadonlyMap<string, StoreGame>> {
  const body = buildExternalGamesQuery(keys);
  if (body === null) return new Map();

  try {
    const access = await getIgdbAccess();
    if (access === null) {
      console.warn("resolveStoreGames: IGDB credentials unavailable");
      return new Map();
    }

    const res = await safeFetchJson<unknown[]>(IGDB_EXTERNAL_GAMES_URL, {
      method: "POST",
      headers: igdbHeaders(access),
      body,
    });
    if (!res.ok || !Array.isArray(res.data)) {
      console.warn(
        "resolveStoreGames: IGDB external_games lookup failed",
        res.ok ? "invalid payload" : res.error,
      );
      return new Map();
    }

    return mapExternalGames(res.data, keys);
  } catch (error) {
    console.warn(
      "resolveStoreGames: unexpected error",
      error instanceof Error ? error.name : typeof error,
    );
    return new Map();
  }
}
