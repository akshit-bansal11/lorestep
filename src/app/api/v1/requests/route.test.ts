import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/v1/requests/route";
import { HttpError } from "@/lib/http/http-error";

const { requireSessionAccount, rateLimit, assertSameOrigin, createRequest } = vi.hoisted(() => ({
  requireSessionAccount: vi.fn(),
  rateLimit: vi.fn(),
  assertSameOrigin: vi.fn(),
  createRequest: vi.fn(),
}));

vi.mock("@/lib/auth/require-session-account", () => ({ requireSessionAccount }));
vi.mock("@/lib/db/rate-limit", () => ({ rateLimit }));
vi.mock("@/lib/http/assert-same-origin", () => ({ assertSameOrigin }));
vi.mock("@/services/requests/requests-service", () => ({ createRequest }));

const VALID = { kind: "change", message: "The order is wrong here.", path: "/games/zelda" };

const post = (body: unknown) =>
  new NextRequest("https://lorestep.test/api/v1/requests", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

describe("POST /api/v1/requests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireSessionAccount.mockResolvedValue({
      userId: "user-a",
      email: "a@example.com",
      name: "A",
    });
    rateLimit.mockResolvedValue({ allowed: true, retryAfterSec: 30 });
  });

  it("saves the request under the session's id and email", async () => {
    expect((await POST(post(VALID))).status).toBe(201);
    expect(createRequest).toHaveBeenCalledWith({
      userId: "user-a",
      email: "a@example.com",
      kind: "change",
      message: VALID.message,
      pagePath: "/games/zelda",
    });
    expect(rateLimit).toHaveBeenCalledWith("requests:user-a", 5, 3600);
  });

  it("answers 401 signed out and saves nothing", async () => {
    requireSessionAccount.mockRejectedValueOnce(new HttpError(401, "unauthorized", "Sign in."));
    expect((await POST(post(VALID))).status).toBe(401);
    expect(createRequest).not.toHaveBeenCalled();
  });

  it("runs the CSRF check", async () => {
    assertSameOrigin.mockImplementationOnce(() => {
      throw new HttpError(403, "csrf_failed", "Reload the page and try again.");
    });
    expect((await POST(post(VALID))).status).toBe(403);
    expect(createRequest).not.toHaveBeenCalled();
  });

  it("answers 429 with Retry-After past the limit", async () => {
    rateLimit.mockResolvedValueOnce({ allowed: false, retryAfterSec: 1200 });
    const response = await POST(post(VALID));
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("1200");
    expect(createRequest).not.toHaveBeenCalled();
  });

  it("answers 400 for a short message, a URL as path or an extra field", async () => {
    expect((await POST(post({ ...VALID, message: "no" }))).status).toBe(400);
    expect((await POST(post({ ...VALID, path: "https://evil.test" }))).status).toBe(400);
    expect((await POST(post({ ...VALID, status: "done" }))).status).toBe(400);
    expect(createRequest).not.toHaveBeenCalled();
  });
});
