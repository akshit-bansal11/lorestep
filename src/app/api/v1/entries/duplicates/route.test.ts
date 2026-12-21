import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/v1/entries/duplicates/route";
import { ENTRY_LIMITS } from "@/constants/log/entries";
import { HttpError } from "@/lib/http/http-error";

const { requireUser, rateLimit, assertSameOrigin, findDuplicatesFor } = vi.hoisted(() => ({
  requireUser: vi.fn(),
  rateLimit: vi.fn(),
  assertSameOrigin: vi.fn(),
  findDuplicatesFor: vi.fn(),
}));

vi.mock("@/lib/auth/require-user", () => ({ requireUser }));
vi.mock("@/lib/db/rate-limit", () => ({ rateLimit }));
vi.mock("@/lib/http/assert-same-origin", () => ({ assertSameOrigin }));
vi.mock("@/services/log/duplicates-service", () => ({ findDuplicatesFor }));

const post = (body: string) =>
  POST(
    new NextRequest("https://lorestep.test/api/v1/entries/duplicates", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
    }),
  );

const MATCH = {
  id: "5b0c1f3e-3d0a-4c8e-9c1a-0d7f4d1b2a11",
  title: "Dune",
  kind: "movie",
  reason: "title",
};

describe("POST /api/v1/entries/duplicates", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    assertSameOrigin.mockReset();
    requireUser.mockResolvedValue({ userId: "u1", via: "session" });
    rateLimit.mockResolvedValue({ allowed: true, retryAfterSec: 30 });
    findDuplicatesFor.mockResolvedValue([MATCH]);
  });

  it("answers 401 without a session and does no work", async () => {
    requireUser.mockRejectedValue(new HttpError(401, "unauthorized", "Sign in."));

    expect((await post('{"kind":"movie","title":"Dune"}')).status).toBe(401);
    expect(findDuplicatesFor).not.toHaveBeenCalled();
    expect(rateLimit).not.toHaveBeenCalled();
  });

  it("answers 403 on a bad origin or CSRF token and does no work", async () => {
    assertSameOrigin.mockImplementation(() => {
      throw new HttpError(403, "forbidden", "Bad origin.");
    });

    expect((await post('{"kind":"movie","title":"Dune"}')).status).toBe(403);
    expect(findDuplicatesFor).not.toHaveBeenCalled();
  });

  it("answers 429 with Retry-After past the limit", async () => {
    rateLimit.mockResolvedValue({ allowed: false, retryAfterSec: 12 });

    const res = await post('{"kind":"movie","title":"Dune"}');

    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("12");
    expect(rateLimit.mock.calls[0]?.[0]).toBe("entries-dup:u1");
    expect(findDuplicatesFor).not.toHaveBeenCalled();
  });

  it("answers 400 for an unknown field, an over-long title and a bad body", async () => {
    const long = "x".repeat(ENTRY_LIMITS.title + 1);

    expect((await post('{"kind":"movie","title":"Dune","userId":"u2"}')).status).toBe(400);
    expect((await post(JSON.stringify({ kind: "movie", title: long }))).status).toBe(400);
    expect((await post("not json")).status).toBe(400);
    expect(findDuplicatesFor).not.toHaveBeenCalled();
  });

  it("returns the service's matches, scoped to the session user", async () => {
    const res = await post('{"kind":"movie","title":"Dune","ext":{"source":"tmdb","id":"438631"}}');

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ data: { matches: [MATCH] } });
    expect(findDuplicatesFor).toHaveBeenCalledWith("u1", {
      kind: "movie",
      title: "Dune",
      ext: { source: "tmdb", id: "438631" },
    });
  });
});
