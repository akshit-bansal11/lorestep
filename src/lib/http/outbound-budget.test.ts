import { beforeEach, describe, expect, it, vi } from "vitest";

import { requireBudget, requireShare } from "@/lib/http/outbound-budget";

const { rateLimit } = vi.hoisted(() => ({ rateLimit: vi.fn() }));
vi.mock("@/lib/db/rate-limit", () => ({ rateLimit }));

describe("requireBudget", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("takes the batch's cost from the provider's shared bucket", async () => {
    rateLimit.mockResolvedValue({ allowed: true, retryAfterSec: 30 });

    await requireBudget("itad", "IsThereAnyDeal", 7);

    expect(rateLimit).toHaveBeenCalledExactlyOnceWith(
      "outbound:itad",
      1000,
      300,
      expect.any(Number),
      7,
    );
  });

  it("answers 503 with Retry-After once the budget is spent", async () => {
    rateLimit.mockResolvedValue({ allowed: false, retryAfterSec: 42 });

    await expect(requireBudget("igdb", "IGDB", 2)).rejects.toMatchObject({
      status: 503,
      code: "provider_budget",
      headers: { "Retry-After": "42" },
    });
  });
});

describe("requireShare", () => {
  it("answers 429 once a caller's share is spent", async () => {
    rateLimit.mockResolvedValue({ allowed: false, retryAfterSec: 12 });

    await expect(requireShare("itad", "203.0.113.7", 61)).rejects.toMatchObject({
      status: 429,
      headers: { "Retry-After": "12" },
    });
    expect(rateLimit).toHaveBeenCalledWith(
      "share-itad:203.0.113.7",
      300,
      300,
      expect.any(Number),
      61,
    );
  });
});
