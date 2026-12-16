import { z } from "zod";

/**
 * An https URL of at most `max` chars, spelled exactly `https://...`. `z.url` checks the parsed
 * protocol, so `HTTPS://x` and `https:x` pass it, yet the DB CHECK `LIKE 'https://%'` rejects them
 * (a 500, and a sync push that fails on every retry).
 */
export const httpsUrl = (max: number) =>
  z
    .url({ protocol: /^https$/ })
    .max(max)
    .refine((url) => url.startsWith("https://"), "Use an https:// URL.");
