export interface RateLimitResult {
  allowed: boolean;
  /** Whole seconds until the current window closes, for `Retry-After`. */
  retryAfterSec: number;
  /** True when the store could not be reached and `allowed` is the fail-open default. */
  unavailable?: boolean;
}
