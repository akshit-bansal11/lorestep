import { z } from "zod";

/** The slice of `/api/v1/metadata` the add dialog and entry modal read. */
export const metadataResponseSchema = z.object({
  data: z.object({
    title: z.string().optional(),
    year: z.string().optional(),
    image: z.string().nullable().optional(),
    description: z.string().optional(),
    episodeCount: z.number().nullable().optional(),
    chapterCount: z.number().nullable().optional(),
    genres: z.array(z.string()).optional(),
    themes: z.array(z.string()).optional(),
    people: z
      .array(
        z.strictObject({
          name: z.string(),
          role: z.string(),
          image: z.string().nullable(),
        }),
      )
      .optional(),
  }),
  missingFields: z.array(z.string()).optional(),
});
