import { z } from "zod";

import {
  ENTRY_LIMITS,
  RATING_MAX,
  RATING_MIN,
  TITLE_CLEAN_MAX,
  YEAR_MAX,
  YEAR_MIN,
} from "@/constants/log/entries";
import { CANONICAL_STATUSES } from "@/constants/log/statuses";
import { GAME_PLATFORM_ID_PATTERN, GAME_PLATFORMS } from "@/constants/sync/game-platforms";
import {
  PLATFORM_ID_PATTERN,
  SYNC_KINDS,
  SYNC_LIMITS,
  SYNC_PLATFORMS,
} from "@/constants/sync/sync";
import { httpsUrl } from "@/schemas/https-url";
import { cleanTitle } from "@/utils/log/norm-title";

const markTitle = z.string().max(TITLE_CLEAN_MAX).transform(cleanTitle).pipe(z.string().min(1));

/** Client epoch ms of the mark; the LWW clock. */
const markAt = z.int().positive();

/**
 * One extension mark (extension/core/store.js `validEntry`, mapped through `D.WIRE`). It sends `""`
 * for an unknown kind or URL; both read as absent. An unknown platform is a 400.
 */
export const syncMarkSchema = z.object({
  platform: z.enum(SYNC_PLATFORMS),
  platformId: z.string().min(1).max(SYNC_LIMITS.platformId).regex(PLATFORM_ID_PATTERN),
  title: markTitle,
  kind: z
    .union([z.enum(SYNC_KINDS), z.literal("")])
    .optional()
    .transform((kind) => (kind === "" ? undefined : kind)),
  year: z.int().min(YEAR_MIN).max(YEAR_MAX).optional(),
  url: z
    .union([httpsUrl(SYNC_LIMITS.url), z.literal("")])
    .optional()
    .transform((url) => (url === "" ? undefined : url)),
  status: z.enum(CANONICAL_STATUSES).nullable(),
  at: markAt,
});

/**
 * One Codex game mark. An absent optional field means "unchanged"; `status` and `rating` accept
 * `null` to clear. A game platform only pairs with `kind: "game"` and a streaming platform only
 * with a streaming kind, so a mismatched pair fails both schemas of the union (400).
 */
export const gameMarkSchema = z.object({
  kind: z.literal("game"),
  platform: z.enum(GAME_PLATFORMS),
  platformId: z.string().min(1).max(SYNC_LIMITS.platformId).regex(GAME_PLATFORM_ID_PATTERN),
  title: markTitle,
  status: z.enum(CANONICAL_STATUSES).nullable().optional(),
  rating: z.int().min(RATING_MIN).max(RATING_MAX).nullable().optional(),
  playMinutes: z.int().min(0).max(ENTRY_LIMITS.progressValue).optional(),
  installed: z.boolean().optional(),
  removed: z.boolean().optional(),
  at: markAt,
});

/** Body of POST /api/v1/sync/push. Marks apply in order. */
export const syncPushSchema = z.object({
  marks: z
    .array(z.union([syncMarkSchema, gameMarkSchema]))
    .min(1)
    .max(SYNC_LIMITS.pushMax),
});
