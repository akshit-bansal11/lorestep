import { z } from "zod";

import { ENTRY_LIMITS, EXT_SOURCES } from "@/constants/log/entries";
import { MEDIA_KINDS } from "@/constants/metadata/metadata";

const DUPLICATE_REASONS = ["game-id", "ext", "title", "alt-title", "similar", "adoptable"] as const;

/** Body of POST /api/v1/entries/duplicates: the candidate the user is about to add. */
export const duplicateRequestSchema = z.strictObject({
  kind: z.enum(MEDIA_KINDS),
  title: z.string().trim().min(1).max(ENTRY_LIMITS.title),
  ext: z
    .strictObject({
      source: z.enum(EXT_SOURCES),
      id: z.string().min(1).max(ENTRY_LIMITS.extId),
    })
    .nullable()
    .optional(),
  gameId: z.string().min(1).max(ENTRY_LIMITS.gameId).nullable().optional(),
});

/** What the browser trusts coming back from the duplicates route (client-side parse). */
export const duplicateResponseSchema = z.object({
  matches: z.array(
    z.object({
      id: z.uuid(),
      title: z.string(),
      kind: z.enum(MEDIA_KINDS),
      reason: z.enum(DUPLICATE_REASONS),
      archived: z.boolean().optional(),
    }),
  ),
});

export type DuplicateRequest = z.infer<typeof duplicateRequestSchema>;
export type DuplicateResponse = z.infer<typeof duplicateResponseSchema>;
