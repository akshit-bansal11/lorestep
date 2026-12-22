import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "@/app/api/health/route";
import { CLIENT_IP_HEADER } from "@/constants/http/http";

const { rateLimit, execute } = vi.hoisted(() => ({ rateLimit: vi.fn(), execute: vi.fn() }));

vi.mock("@/lib/db/rate-limit", () => ({ rateLimit }));
vi.mock("@/lib/db/client", () => ({ db: () => ({ execute }) }));

const health = () =>
  GET(
    new Request("https://lorestep.test/api/health", {
      headers: { [CLIENT_IP_HEADER]: "203.0.113.7" },
    }),
  );

describe("GET /api/health", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    rateLimit.mockResolvedValue({ allowed: true, retryAfterSec: 30 });
  });

  it("answers 200 when the database does", async () => {
    execute.mockResolvedValue([]);

    const response = await health();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ data: { status: "ok" } });
  });

  it("answers 503 with no details when it does not", async () => {
    execute.mockRejectedValue(new Error("password authentication failed"));

    const response = await health();

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({
      error: { code: "unavailable", message: "Unavailable." },
    });
  });
});
