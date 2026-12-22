import { z } from "zod";

/** `GET /api/palette` 200 body: `{ data }`, the command palette's search index. */
export const paletteResponseSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      games: z.array(z.object({ id: z.string(), title: z.string(), year: z.number() })),
    }),
  ),
});
