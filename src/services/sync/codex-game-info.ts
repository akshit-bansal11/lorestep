import { CODEX_INFO_CACHE_TTL_MS } from "@/constants/sync/codex";
import { safeFetchJson } from "@/lib/http/safe-fetch";
import { providerUnavailable } from "@/lib/http/provider-unavailable";
import { createTtlCache } from "@/lib/metadata/cache";
import { namesOf, round1 } from "@/lib/providers/format";
import { getIgdbAccess, igdbHeaders } from "@/lib/providers/igdb-auth";
import { mapLimited } from "@/lib/providers/itad";
import { resolveStoreGames } from "@/services/sync/resolve-store-games";
import type {
  CodexGameInfo,
  CodexGameRatings,
  CodexGameRequirements,
  StoreKey,
} from "@/types/sync/store-game";
import { storeKey } from "@/utils/sync/store-key";

const IGDB_GAMES_URL = "https://api.igdb.com/v4/games";
const STEAM_APPDETAILS_URL = "https://store.steampowered.com/api/appdetails";
const IGDB_MAX_LIMIT = 500;
const IGDB_FIELDS = "id,summary,genres.name,themes.name,aggregated_rating,rating";

const infoCache = createTtlCache<CodexGameInfo>(CODEX_INFO_CACHE_TTL_MS);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const rating0to100 = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100
    ? round1(value)
    : undefined;

const decodeEntities = (text: string): string =>
  text
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&reg;/gi, "®")
    .replace(/&trade;/gi, "™")
    .replace(/&copy;/gi, "©")
    .replace(/&#x([0-9a-f]+);/gi, (match, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    })
    .replace(/&#(\d+);/g, (match, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    })
    .replace(/&amp;/gi, "&");

/** Pure: strip Steam requirements HTML to readable plain text. */
export function stripHtmlToText(html: string): string {
  const broken = html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "\n- ")
    .replace(/<\/(?:p|div|li|ul|ol|h[1-6])>/gi, "\n")
    .replace(/<[^>]*>/g, "");

  return decodeEntities(broken)
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter((line) => line.length > 0)
    .join("\n");
}

/** Pure: extract plain-text Windows `pc_requirements` from Steam `appdetails` JSON. */
export function mapSteamRequirements(
  payload: unknown,
  appId: string,
): CodexGameRequirements | undefined {
  if (!isRecord(payload)) return undefined;
  const entry = payload[appId];
  if (!isRecord(entry) || entry.success !== true) return undefined;
  const data = entry.data;
  if (!isRecord(data)) return undefined;
  const pc = data.pc_requirements;
  if (!isRecord(pc)) return undefined;

  const minimum = typeof pc.minimum === "string" ? stripHtmlToText(pc.minimum) : "";
  const recommended = typeof pc.recommended === "string" ? stripHtmlToText(pc.recommended) : "";
  if (minimum === "" && recommended === "") return undefined;

  const requirements: CodexGameRequirements = {};
  if (minimum !== "") requirements.minimum = minimum;
  if (recommended !== "") requirements.recommended = recommended;
  return requirements;
}

export interface MappedIgdbGameInfo {
  igdbId: number;
  summary: string;
  genres: string[];
  themes: string[];
  ratings: CodexGameRatings;
}

/** Pure: map one IGDB `/v4/games` row into the shared Codex info fields. */
export function mapIgdbGameInfo(row: unknown): MappedIgdbGameInfo | null {
  if (!isRecord(row)) return null;
  const igdbId = row.id;
  if (typeof igdbId !== "number" || !Number.isInteger(igdbId) || igdbId <= 0) return null;

  const ratings: CodexGameRatings = { source: "igdb" };
  const critic = rating0to100(row.aggregated_rating);
  const user = rating0to100(row.rating);
  if (critic !== undefined) ratings.critic = critic;
  if (user !== undefined) ratings.user = user;

  return {
    igdbId,
    summary: typeof row.summary === "string" ? row.summary : "",
    genres: namesOf(row.genres),
    themes: namesOf(row.themes),
    ratings,
  };
}

/** `failed`: Steam did not answer, so the missing requirements are not worth caching. */
interface SteamRequirements {
  requirements?: CodexGameRequirements;
  failed: boolean;
}

async function fetchSteamRequirements(appId: string): Promise<SteamRequirements> {
  if (!/^\d+$/.test(appId)) return { failed: false };
  try {
    const params = `appids=${encodeURIComponent(appId)}&filters=pc_requirements`;
    const res = await safeFetchJson<unknown>(`${STEAM_APPDETAILS_URL}?${params}`, undefined, 0);
    if (!res.ok) return { failed: true };
    const requirements = mapSteamRequirements(res.data, appId);
    return requirements === undefined ? { failed: false } : { requirements, failed: false };
  } catch (error) {
    console.warn(
      "codexGameInfo: Steam requirements failed",
      error instanceof Error ? error.name : typeof error,
    );
    return { failed: true };
  }
}

async function fetchIgdbGames(ids: readonly number[]): Promise<Map<number, MappedIgdbGameInfo>> {
  const byId = new Map<number, MappedIgdbGameInfo>();
  if (ids.length === 0) return byId;

  const access = await getIgdbAccess();
  if (access === null) {
    console.warn("codexGameInfo: IGDB credentials unavailable");
    return byId;
  }

  const limit = Math.min(IGDB_MAX_LIMIT, ids.length);
  const res = await safeFetchJson<unknown[]>(IGDB_GAMES_URL, {
    method: "POST",
    headers: igdbHeaders(access),
    body: `where id = (${ids.join(",")}); fields ${IGDB_FIELDS}; limit ${limit};`,
  });
  if (!res.ok || !Array.isArray(res.data)) {
    console.warn("codexGameInfo: IGDB games lookup failed", res.ok ? "invalid payload" : res.error);
    return byId;
  }

  for (const row of res.data) {
    const mapped = mapIgdbGameInfo(row);
    if (mapped !== null && !byId.has(mapped.igdbId)) byId.set(mapped.igdbId, mapped);
  }
  return byId;
}

/**
 * Fetch Codex game metadata for store keys, cached >= 24h per key in memory.
 * Steam keys additionally pull plain-text Windows `pc_requirements`; when Steam fails the item is
 * returned without them and not cached. Unknown games are omitted. IGDB missing or failing is a
 * 503 (even when some keys were cached), so Codex never stores "no info" for an outage.
 */
export async function codexGameInfo(keys: readonly StoreKey[]): Promise<CodexGameInfo[]> {
  const ordered: string[] = [];
  const seen = new Set<string>();
  const results = new Map<string, CodexGameInfo>();
  const uncached: StoreKey[] = [];

  for (const key of keys) {
    const keyStr = storeKey(key);
    if (seen.has(keyStr)) continue;
    seen.add(keyStr);
    ordered.push(keyStr);

    const cached = infoCache.get(keyStr);
    if (cached !== undefined) results.set(keyStr, cached);
    else uncached.push(key);
  }

  if (uncached.length > 0) {
    const { games: resolved, failed } = await resolveStoreGames(uncached);
    if (failed) throw providerUnavailable("IGDB");
    const uniqueIds = [...new Set([...resolved.values()].map((game) => game.igdbId))];
    const byId = await fetchIgdbGames(uniqueIds);

    const toHydrate = uncached
      .map((key) => {
        const keyStr = storeKey(key);
        const game = resolved.get(keyStr);
        const info = game === undefined ? undefined : byId.get(game.igdbId);
        return info === undefined ? null : { key, keyStr, info };
      })
      .filter((item): item is { key: StoreKey; keyStr: string; info: MappedIgdbGameInfo } => {
        return item !== null;
      });

    const steamList = await mapLimited(toHydrate, ({ key }) =>
      key.platform === "steam"
        ? fetchSteamRequirements(key.platformId)
        : Promise.resolve<SteamRequirements>({ failed: false }),
    );

    const updatedAt = new Date().toISOString();
    for (let i = 0; i < toHydrate.length; i += 1) {
      const entry = toHydrate[i];
      const steam = steamList[i];
      if (entry === undefined || steam === undefined) continue;
      const item: CodexGameInfo = {
        key: entry.keyStr,
        igdbId: entry.info.igdbId,
        summary: entry.info.summary,
        genres: entry.info.genres,
        themes: entry.info.themes,
        ratings: entry.info.ratings,
        updatedAt,
        ...(steam.requirements === undefined ? {} : { requirements: steam.requirements }),
      };
      if (!steam.failed) infoCache.set(entry.keyStr, item);
      results.set(entry.keyStr, item);
    }
  }

  return ordered
    .map((keyStr) => results.get(keyStr))
    .filter((item): item is CodexGameInfo => item !== undefined);
}
