import { rateLimit } from "@/lib/db/rate-limit";
import { HttpError } from "@/lib/http/http-error";

/**
 * Count one hit in `bucket`; throw the 429 (API-04, with `Retry-After`) once the cap is passed.
 * A `failClosed` limit (credential and per-email auth buckets, BE-07) answers 503 while the store is
 * unreachable instead of letting the request through; every other limit fails open (BE-06).
 */
export async function enforceRateLimit(
  bucket: string,
  {
    limit,
    windowSec,
    failClosed = false,
  }: { limit: number; windowSec: number; failClosed?: boolean },
): Promise<void> {
  const { allowed, retryAfterSec, unavailable } = await rateLimit(bucket, limit, windowSec);
  if (unavailable === true && failClosed) {
    throw new HttpError(503, "unavailable", "Sign-in is briefly unavailable. Try again shortly.", {
      "Retry-After": String(retryAfterSec),
    });
  }
  if (!allowed) {
    throw new HttpError(429, "rate_limited", "Too many requests. Try again shortly.", {
      "Retry-After": String(retryAfterSec),
    });
  }
}
