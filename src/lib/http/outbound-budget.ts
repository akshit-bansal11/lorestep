import { OUTBOUND_BUDGETS } from "@/constants/http/rate-limits";
import { rateLimit } from "@/lib/db/rate-limit";
import { HttpError } from "@/lib/http/http-error";
import type { RateLimitResult } from "@/types/http/http";

export type OutboundProvider = keyof typeof OUTBOUND_BUDGETS;

/** Take `cost` requests out of the provider's shared budget, once per batch. Fails open (BE-06). */
export async function takeBudget(
  provider: OutboundProvider,
  cost: number,
): Promise<RateLimitResult> {
  if (cost <= 0) return { allowed: true, retryAfterSec: 0 };
  const { limit, windowSec } = OUTBOUND_BUDGETS[provider];
  return rateLimit(`outbound:${provider}`, limit, windowSec, Date.now(), cost);
}

/** `takeBudget` that answers 503 with `Retry-After` once the budget is spent. */
export async function requireBudget(
  provider: OutboundProvider,
  label: string,
  cost: number,
): Promise<void> {
  const { allowed, retryAfterSec } = await takeBudget(provider, cost);
  if (!allowed) {
    throw new HttpError(503, "provider_budget", `${label} is busy. Try again shortly.`, {
      "Retry-After": String(retryAfterSec),
    });
  }
}
