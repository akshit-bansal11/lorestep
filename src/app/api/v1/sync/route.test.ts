import { after } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/v1/sync/push/route";
import { GET } from "@/app/api/v1/sync/route";
import { HttpError } from "@/lib/http/http-error";
import { enrichEntries } from "@/services/metadata/enrich-entries";

const { verifyExtensionToken, getSession, rateLimit, pullChanges, pushAll } = vi.hoisted(() => ({
  verifyExtensionToken: vi.fn(),
  getSession: vi.fn(),
  rateLimit: vi.fn(),
  pullChanges: vi.fn(),
  pushAll: vi.fn(),
}));

// The real bearer guard runs; only the JWT check, the key set and the services are stubbed.
vi.mock("@/lib/auth/verify-extension-token", () => ({ verifyExtensionToken }));
vi.mock("jose", () => ({ createRemoteJWKSet: () => () => undefined }));
vi.mock("@/lib/auth/neon-auth", () => ({ neonAuth: () => ({ getSession }) }));
vi.mock("@/lib/db/rate-limit", () => ({ rateLimit }));
vi.mock("@/services/sync/pull", () => ({ pullChanges }));
vi.mock("@/services/sync/push-all", () => ({ pushAll }));
vi.mock("@/services/metadata/enrich-entries", () => ({ enrichEntries: vi.fn() }));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: vi.fn(),
}));

const USER_ID = "3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b";
const URL_BASE = "https://lorestep.test/api/v1/sync";

const pull = (headers: Record<string, string>) => GET(new Request(URL_BASE, { headers }));
const push = (headers: Record<string, string>, marks: unknown[] = []) =>
  POST(
    new Request(`${URL_BASE}/push`, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify({ marks }),
    }),
  );

const GAME_MARK = {
  kind: "game",
  platform: "steam",
  platformId: "620",
  title: "Portal 2",
  at: 1_800_000_000_000,
};
const STREAM_MARK = {
  platform: "netflix",
  platformId: "81234",
  title: "The Boys",
  status: "in_progress",
  at: 1_800_000_000_000,
};
const AUTH = { authorization: "Bearer a.b.c" };
const pullKinds = (query: string, headers: Record<string, string> = AUTH) =>
  GET(new Request(`${URL_BASE}${query}`, { headers }));

describe("/api/v1/sync", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEON_AUTH_BASE_URL", "https://ep-test.neonauth.test/neondb/auth");
    vi.stubEnv("APP_ORIGIN", "https://lorestep.test");
    vi.stubEnv("EXTENSION_OAUTH_CLIENT_ID", "extension-client");
    rateLimit.mockResolvedValue({ allowed: true, retryAfterSec: 30 });
    verifyExtensionToken.mockResolvedValue({ userId: USER_ID, client: "extension" });
    pullChanges.mockResolvedValue({ changes: [], cursor: null });
    pushAll.mockResolvedValue({ applied: 0, skipped: 0, results: [] });
  });

  it("pulls for the token's user", async () => {
    const response = await pull({ authorization: "Bearer a.b.c" });

    expect(response.status).toBe(200);
    expect(pullChanges.mock.calls[0]?.[0]).toBe(USER_ID);
    expect(rateLimit.mock.calls[0]?.[0]).toBe(`sync-pull:${USER_ID}`);
  });

  it("still accepts a push when the enrichment budget is spent", async () => {
    rateLimit.mockImplementation((bucket: string) =>
      Promise.resolve({ allowed: !bucket.startsWith("outbound:"), retryAfterSec: 30 }),
    );
    pushAll.mockResolvedValue({ applied: 1, skipped: 0, results: [] });

    const response = await push(AUTH, [STREAM_MARK]);
    const task = vi.mocked(after).mock.calls[0]?.[0];
    if (typeof task === "function") await task();

    expect(response.status).toBe(200);
    expect(after).toHaveBeenCalledOnce();
    expect(enrichEntries).not.toHaveBeenCalled();
  });

  it("refuses a session cookie on pull and push with 401, never reading the session", async () => {
    const cookie = { cookie: "__Secure-neon-auth.session_token=abc" };

    expect((await pull(cookie)).status).toBe(401);
    expect((await push(cookie)).status).toBe(401);
    expect(getSession).not.toHaveBeenCalled();
    expect(pullChanges).not.toHaveBeenCalled();
    expect(pushAll).not.toHaveBeenCalled();
  });

  it("answers 503 when the key set is unreachable", async () => {
    verifyExtensionToken.mockRejectedValueOnce(new HttpError(503, "auth_unavailable", "Down."));

    expect((await push({ authorization: "Bearer a.b.c" })).status).toBe(503);
    expect(pushAll).not.toHaveBeenCalled();
  });

  it("answers 403 to an extension push that carries a game mark, and writes nothing", async () => {
    const response = await push(AUTH, [STREAM_MARK, GAME_MARK]);

    expect(response.status).toBe(403);
    expect(pushAll).not.toHaveBeenCalled();
  });

  it("lets Codex push game marks and extension marks alike", async () => {
    verifyExtensionToken.mockResolvedValue({ userId: USER_ID, client: "codex" });
    pushAll.mockResolvedValue({ applied: 0, skipped: 0, results: [] });

    expect((await push(AUTH, [GAME_MARK])).status).toBe(200);
    expect(pushAll.mock.calls[0]?.[0]).toBe(USER_ID);
  });

  it("answers 400 to a game kind on a streaming platform and the reverse", async () => {
    verifyExtensionToken.mockResolvedValue({ userId: USER_ID, client: "codex" });

    expect((await push(AUTH, [{ ...GAME_MARK, platform: "netflix" }])).status).toBe(400);
    expect((await push(AUTH, [{ ...STREAM_MARK, platform: "steam" }])).status).toBe(400);
    expect((await push(AUTH, [{ ...STREAM_MARK, kind: "game" }])).status).toBe(400);
    expect(pushAll).not.toHaveBeenCalled();
  });

  it("answers 403 to an extension pull for games and never adds games to its default", async () => {
    expect((await pullKinds("?kinds=movie,game")).status).toBe(403);
    expect(pullChanges).not.toHaveBeenCalled();

    expect((await pullKinds("")).status).toBe(200);
    expect(pullChanges.mock.calls[0]?.[1].kinds).toEqual(["movie", "series", "anime"]);
  });

  it("lets Codex pull games, and with no kinds leaves the filter off", async () => {
    verifyExtensionToken.mockResolvedValue({ userId: USER_ID, client: "codex" });

    expect((await pullKinds("?kinds=game")).status).toBe(200);
    expect(pullChanges.mock.calls[0]?.[1].kinds).toEqual(["game"]);
    expect((await pullKinds("")).status).toBe(200);
    expect(pullChanges.mock.calls[1]?.[1].kinds).toBeUndefined();
  });
});
