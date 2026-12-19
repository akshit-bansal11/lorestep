import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET as getInfo } from "@/app/api/v1/sync/games/info/route";
import { GET as getPrices } from "@/app/api/v1/sync/games/prices/route";
import { RATE_LIMITS } from "@/constants/http/rate-limits";

const { verifyExtensionToken, rateLimit, codexGameInfo, codexGamePrices } = vi.hoisted(() => ({
  verifyExtensionToken: vi.fn(),
  rateLimit: vi.fn(),
  codexGameInfo: vi.fn(),
  codexGamePrices: vi.fn(),
}));

vi.mock("@/lib/auth/verify-extension-token", () => ({ verifyExtensionToken }));
vi.mock("jose", () => ({ createRemoteJWKSet: () => () => undefined }));
vi.mock("@/lib/db/rate-limit", () => ({ rateLimit }));
vi.mock("@/services/sync/codex-game-info", () => ({ codexGameInfo }));
vi.mock("@/services/sync/codex-game-prices", () => ({ codexGamePrices }));

const USER_ID = "3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b";
const BASE = "https://lorestep.test/api/v1/sync/games";
const AUTH = { authorization: "Bearer a.b.c" };

const call = (
  route: (request: Request) => Promise<Response>,
  kind: "info" | "prices",
  query: string,
  headers: Record<string, string> = AUTH,
) => route(new Request(`${BASE}/${kind}${query}`, { headers }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NEON_AUTH_BASE_URL", "https://ep-test.neonauth.test/neondb/auth");
  vi.stubEnv("APP_ORIGIN", "https://lorestep.test");
  vi.stubEnv("EXTENSION_OAUTH_CLIENT_ID", "extension-client");
  rateLimit.mockResolvedValue({ allowed: true, retryAfterSec: 30 });
  verifyExtensionToken.mockResolvedValue({ userId: USER_ID, client: "codex" });
  codexGameInfo.mockResolvedValue([{ key: "steam:620" }]);
  codexGamePrices.mockResolvedValue([{ key: "steam:620" }]);
});

describe("GET /api/v1/sync/games/info", () => {
  it("answers 403 to the extension and 401 to no token, calling nothing", async () => {
    verifyExtensionToken.mockResolvedValue({ userId: USER_ID, client: "extension" });
    expect((await call(getInfo, "info", "?games=steam:620")).status).toBe(403);
    expect((await call(getInfo, "info", "?games=steam:620", {})).status).toBe(401);
    expect(codexGameInfo).not.toHaveBeenCalled();
  });

  it("returns items for the parsed keys, limited per user, never cached", async () => {
    const response = await call(getInfo, "info", "?games=steam:620,junk,epic:a:b:c");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: { items: [{ key: "steam:620" }] } });
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(codexGameInfo.mock.calls[0]?.[0]).toEqual([
      { platform: "steam", platformId: "620" },
      { platform: "epic", platformId: "a:b:c" },
    ]);
    expect(rateLimit.mock.calls[0]?.[0]).toBe(`codex-info:${USER_ID}`);
    expect(rateLimit.mock.calls[0]?.slice(1)).toEqual([
      RATE_LIMITS.codexInfo.limit,
      RATE_LIMITS.codexInfo.windowSec,
    ]);
  });

  it("answers 400 for zero keys and for 51, and empty items when none parse", async () => {
    expect((await call(getInfo, "info", "")).status).toBe(400);
    const many = Array.from({ length: 51 }, (_, i) => `steam:${i}`).join(",");
    expect((await call(getInfo, "info", `?games=${many}`)).status).toBe(400);

    const none = await call(getInfo, "info", "?games=junk");
    expect(none.status).toBe(200);
    expect(await none.json()).toEqual({ data: { items: [] } });
    expect(codexGameInfo).not.toHaveBeenCalled();
  });
});

describe("GET /api/v1/sync/games/prices", () => {
  it("answers 403 to the extension", async () => {
    verifyExtensionToken.mockResolvedValue({ userId: USER_ID, client: "extension" });
    expect((await call(getPrices, "prices", "?games=steam:620")).status).toBe(403);
    expect(codexGamePrices).not.toHaveBeenCalled();
  });

  it("prices in the header country, else US, with its own limit", async () => {
    await call(getPrices, "prices", "?games=steam:620", { ...AUTH, "x-vercel-ip-country": "IN" });
    await call(getPrices, "prices", "?games=steam:620");

    expect(codexGamePrices.mock.calls[0]?.[1]).toBe("IN");
    expect(codexGamePrices.mock.calls[1]?.[1]).toBe("US");
    expect(rateLimit.mock.calls[0]?.[0]).toBe(`codex-prices:${USER_ID}`);
    expect(rateLimit.mock.calls[0]?.slice(1)).toEqual([
      RATE_LIMITS.codexPrices.limit,
      RATE_LIMITS.codexPrices.windowSec,
    ]);
  });

  it("answers 400 for no keys", async () => {
    expect((await call(getPrices, "prices", "?games=")).status).toBe(400);
  });
});
