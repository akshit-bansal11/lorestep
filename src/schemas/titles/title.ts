import { z } from "zod";
import type { TitleDetails, TitleRef } from "@/types/titles/title";

const id = z.coerce.number().int().positive().max(2_000_000_000);

/** `GET /api/titles` query: `source=tmdb&kind=movie|tv&id=` or `source=igdb&id=`. */
export const titleQuerySchema = z
  .discriminatedUnion("source", [
    z.object({ source: z.literal("tmdb"), kind: z.enum(["movie", "tv"]), id }),
    z.object({ source: z.literal("igdb"), id }),
  ])
  .transform((query): TitleRef => query);

const castSchema = z.object({
  name: z.string(),
  role: z.string(),
  image: z.string().nullable(),
});

export const titleDetailsSchema: z.ZodType<TitleDetails> = z.object({
  title: z.string(),
  poster: z.string().nullable(),
  synopsis: z.string(),
  storyline: z.string().nullable(),
  year: z.string().nullable(),
  cast: z.array(castSchema),
});

/** `GET /api/titles` 200 body. */
export const titleResponseSchema = z.object({ data: titleDetailsSchema });
