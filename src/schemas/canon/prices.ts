import { z } from "zod";

/** Most games one `/api/prices` call may price. */
export const PRICES_MAX_GAMES = 60;

/** `POST /api/prices` body: catalog ids (longest today ~70 chars) and ITAD title queries. */
export const pricesBodySchema = z.object({
  games: z
    .array(z.object({ id: z.string().min(1).max(200), query: z.string().min(1).max(200) }))
    .min(1)
    .max(PRICES_MAX_GAMES),
});
