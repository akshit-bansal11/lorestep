import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/prices/route";
import { CLIENT_IP_HEADER } from "@/constants/http/http";

const { rateLimit, listPriceQueries, lookupId, fetchItadPrices } = vi.hoisted(() => ({
  rateLimit: vi.fn(),
  listPriceQueries: vi.fn(),
  lookupId: vi.fn(),
  fetchItadPrices: vi.fn(),
}));

vi.mock("@/lib/db/rate-limit", () => ({ rateLimit }));
vi.mock("@/lib/db/queries", () => ({ listPriceQueries }));
vi.mock("@/lib/providers/itad", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/providers/itad")>()),
  lookupId,
  fetchItadPrices,
}));

const price = (id: string) =>
  POST(
    new Request("https://lorestep.test/api/prices", {
      method: "POST",
      headers: { "content-type": "application/json", [CLIENT_IP_HEADER]: "203.0.113.7" },
      body: JSON.stringify({ games: [{ id, query: "anything the caller likes" }] }),
    }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("ITAD_API_KEY", "test-itad-key");
  rateLimit.mockResolvedValue({ allowed: true, retryAfterSec: 30 });
  listPriceQueries.mockImplementation((ids: string[]) =>
    Promise.resolve(ids.filter((id) => id !== "nope").map((id) => ({ id, query: `T ${id}` }))),
  );
  lookupId.mockResolvedValue("itad-1");
  fetchItadPrices.mockResolvedValue([{ id: "itad-1", deals: [{ price: { amount: 5 } }] }]);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/prices", () => {
  it("looks up the catalog title, not the caller's query, once per id", async () => {
    const first = await price("a");
    const second = await price("a");

    expect(lookupId).toHaveBeenCalledExactlyOnceWith("T a", "test-itad-key");
    await expect(second.json()).resolves.toEqual(await first.json());
  });

  it("remembers an unknown id and asks nobody about it again", async () => {
    await price("nope");
    const response = await price("nope");

    await expect(response.json()).resolves.toEqual({ data: { prices: {} } });
    expect(listPriceQueries).toHaveBeenCalledTimes(1);
    expect(lookupId).not.toHaveBeenCalled();
  });

  it("answers 503 with Retry-After once the ITAD budget is spent", async () => {
    rateLimit.mockImplementation((bucket: string) =>
      Promise.resolve({ allowed: !bucket.startsWith("outbound:"), retryAfterSec: 17 }),
    );

    const response = await price("b");

    expect(response.status).toBe(503);
    expect(response.headers.get("retry-after")).toBe("17");
    expect(lookupId).not.toHaveBeenCalled();
  });
});
